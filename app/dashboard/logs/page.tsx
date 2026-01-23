"use client"

import { useEffect, useMemo, useState } from "react"
import { Menu, X, Search, Download, RotateCcw, ChevronLeft, ChevronRight } from "lucide-react"
import { SidebarNav } from "@/components/sidebar-nav"
import { ApiError, getDevices, getDeviceGroups, getSystemLogs, DjangoDevice, DjangoDeviceGroup } from "@/lib/api/api"

type UiLevel = "debug" | "info" | "warning" | "error" | "critical"

const LEVEL_TO_PRIORITY: Record<UiLevel, number> = {
    debug: 10,
    info: 20,
    warning: 30,
    error: 40,
    critical: 50,
}

const PRIORITY_TO_LEVEL: Record<number, UiLevel> = {
    10: "debug",
    20: "info",
    30: "warning",
    40: "error",
    50: "critical",
}

const getLevelColor = (level: string) => {
    switch (level) {
        case "error":
            return "bg-red-100 text-red-500"
        case "warning":
            return "bg-amber-100 text-amber-800"
        case "info":
            return "bg-blue-100 text-blue-800"
        case "debug":
            return "bg-gray-100 text-gray-800"
        case "critical":
            return "bg-red-500 text-red-200"
        default:
            return "bg-gray-100 text-gray-800"
    }
}

const getLevelDot = (level: string) => {
    switch (level) {
        case "error":
            return "bg-red-400"
        case "warning":
            return "bg-amber-500"
        case "info":
            return "bg-blue-500"
        case "debug":
            return "bg-gray-500"
        case "critical":
            return "bg-red-500"
        default:
            return "bg-gray-500"
    }
}

function downloadCsv(filename: string, rows: Record<string, any>[]) {
    if (!rows.length) return

    const escape = (v: any) => {
        const s = String(v ?? "")
        if (s.includes('"') || s.includes(",") || s.includes("\n")) return `"${s.replaceAll('"', '""')}"`
        return s
    }

    const headers = Object.keys(rows[0])
    const csv = [headers.join(","), ...rows.map((r) => headers.map((h) => escape(r[h])).join(","))].join("\n")

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
}

function formatMeta(meta: any): string {
    if (!meta || typeof meta !== "object") return "—"

    const parts: string[] = []
    const push = (key: string, label?: string) => {
        const v = meta[key]
        if (v === undefined || v === null || v === "") return
        parts.push(`${label ?? key}: ${String(v)}`)
    }

    push("ip")
    push("attempt")
    push("code")
    push("reason")
    push("path")
    push("method")
    push("status")
    push("duration_ms", "duration")
    push("latency_ms", "latency")

    if (!parts.length) {
        const keys = Object.keys(meta).slice(0, 3)
        for (const k of keys) push(k)
    }

    return parts.length ? parts.join(" • ") : "—"
}

type DeviceOption = { id: string; label: string; hardware_id?: string | null; type?: string }
type GroupOption = { id: number; label: string }

type RawLog = {
    id: number
    timestamp: string
    priority: number
    message: string
    meta?: any
    device?: string | null
    group?: number | null
    group_name?: string | null
    hardware_id?: string | null
}

type UiLog = {
    id: number
    timestamp: string
    level: UiLevel
    message: string
    deviceId: string | ""
    groupId: number | null
    groupName: string
    hardwareId: string
    metaText: string
}

function normalizeResponse(anyRes: any): { results: any[]; count: number } {
    if (anyRes && Array.isArray(anyRes.results)) return { results: anyRes.results, count: Number(anyRes.count ?? anyRes.results.length) }
    if (anyRes && Array.isArray(anyRes.logs)) return { results: anyRes.logs, count: Number(anyRes.total ?? anyRes.logs.length) }
    if (anyRes && anyRes.data && Array.isArray(anyRes.data.logs))
        return { results: anyRes.data.logs, count: Number(anyRes.data.total ?? anyRes.data.logs.length) }
    if (Array.isArray(anyRes)) return { results: anyRes, count: anyRes.length }
    return { results: [], count: 0 }
}

export default function LogsPage() {
    const [sidebarOpen, setSidebarOpen] = useState(true)

    const [searchText, setSearchText] = useState("")
    const [deviceFilterId, setDeviceFilterId] = useState<"all" | string>("all")
    const [groupFilterId, setGroupFilterId] = useState<"all" | number>("all")
    const [hardwareFilter, setHardwareFilter] = useState<"all" | string>("all")
    const [levelFilter, setLevelFilter] = useState<"all" | UiLevel>("all")
    const [limit, setLimit] = useState<number>(50)
    const [page, setPage] = useState<number>(1)
    const [ordering, setOrdering] = useState<string>("-timestamp")
    const [deviceOptions, setDeviceOptions] = useState<DeviceOption[]>([])
    const [groupOptions, setGroupOptions] = useState<GroupOption[]>([])

    const [logs, setLogs] = useState<UiLog[]>([])
    const [total, setTotal] = useState<number>(0)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")

    useEffect(() => {
        let cancelled = false

        async function loadOptions() {
            try {
                const [devicesRaw, groupsRaw] = await Promise.all([getDevices(), getDeviceGroups()])
                if (cancelled) return

                const devices = (devicesRaw as DjangoDevice[]) ?? []
                const groups = (groupsRaw as DjangoDeviceGroup[]) ?? []

                const dOpts: DeviceOption[] = devices.map((d) => {
                    const name = d.hardware_id?.trim() ? d.hardware_id : d.id
                    const label = `${name} (${d.type})`
                    return { id: d.id, label, hardware_id: d.hardware_id ?? null, type: d.type }
                })
                dOpts.sort((a, b) => a.label.localeCompare(b.label))

                const gOpts: GroupOption[] = groups.map((g) => ({ id: g.id, label: g.name }))
                gOpts.sort((a, b) => a.label.localeCompare(b.label))

                setDeviceOptions(dOpts)
                setGroupOptions(gOpts)
            } catch {
                if (!cancelled) {
                    setDeviceOptions([])
                    setGroupOptions([])
                }
            }
        }

        loadOptions()
        return () => {
            cancelled = true
        }
    }, [])

    useEffect(() => {
        let cancelled = false

        async function load() {
            setLoading(true)
            setError("")

            const offset = (page - 1) * limit

            const query: any = {
                limit,
                offset,
                ordering,
                device: deviceFilterId === "all" ? undefined : deviceFilterId,
                group: groupFilterId === "all" ? undefined : groupFilterId,
                hardware_id: hardwareFilter === "all" ? undefined : hardwareFilter,
                priority: levelFilter === "all" ? undefined : LEVEL_TO_PRIORITY[levelFilter],
            }

            try {
                const res: any = await getSystemLogs(query)
                if (cancelled) return

                const { results, count } = normalizeResponse(res)

                const mapped: UiLog[] = (results as RawLog[]).map((l: any) => {
                    const priority = Number(l.priority)
                    const level = PRIORITY_TO_LEVEL[priority] ?? "info"

                    return {
                        id: Number(l.id ?? 0),
                        timestamp: String(l.timestamp ?? ""),
                        level,
                        message: String(l.message ?? ""),
                        deviceId: l.device ? String(l.device) : "",
                        groupId: l.group ?? null,
                        groupName: String(l.group_name ?? ""),
                        hardwareId: String(l.hardware_id ?? ""),
                        metaText: formatMeta(l.meta ?? l.details ?? {}),
                    }
                })

                mapped.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())

                setLogs(mapped)
                setTotal(count)
            } catch (e: any) {
                if (e instanceof ApiError) setError(`Failed to load logs (HTTP ${e.status}).`)
                else setError("Failed to load logs.")
                setLogs([])
                setTotal(0)
            } finally {
                if (!cancelled) setLoading(false)
            }
        }

        load()
        return () => {
            cancelled = true
        }
    }, [deviceFilterId, groupFilterId, hardwareFilter, levelFilter, limit, page, ordering])

    const deviceLabelMap = useMemo(() => new Map(deviceOptions.map((d) => [d.id, d.label])), [deviceOptions])
    const groupLabelMap = useMemo(() => new Map(groupOptions.map((g) => [g.id, g.label])), [groupOptions])

    const filteredLogs = useMemo(() => {
        const q = searchText.trim().toLowerCase()
        if (!q) return logs

        return logs.filter((l) => {
            const deviceLabel = l.deviceId ? (deviceLabelMap.get(l.deviceId) ?? l.deviceId) : ""
            const groupLabel = l.groupId !== null ? (groupLabelMap.get(l.groupId) ?? String(l.groupId)) : l.groupName

            return (
                l.message.toLowerCase().includes(q) ||
                l.level.toLowerCase().includes(q) ||
                l.groupName.toLowerCase().includes(q) ||
                l.hardwareId.toLowerCase().includes(q) ||
                deviceLabel.toLowerCase().includes(q) ||
                groupLabel.toLowerCase().includes(q) ||
                l.metaText.toLowerCase().includes(q)
            )
        })
    }, [logs, searchText, deviceLabelMap, groupLabelMap])

    const handleExport = () => {
        if (!filteredLogs.length) return
        downloadCsv(
            "logs.csv",
            filteredLogs.map((l) => ({
                timestamp: l.timestamp,
                level: l.level,
                priority: LEVEL_TO_PRIORITY[l.level],
                device: l.deviceId || "—",
                group: l.groupId ?? "—",
                group_name: l.groupName || "—",
                hardware_id: l.hardwareId || "—",
                message: l.message,
                meta: l.metaText,
            })),
        )
    }

    const resetFilters = () => {
        setSearchText("")
        setDeviceFilterId("all")
        setGroupFilterId("all")
        setHardwareFilter("all")
        setLevelFilter("all")
        setLimit(1000)
        setOrdering("-timestamp")
        setPage(1)
    }

    return (
        <div className="flex h-screen bg-gray-50">
            <SidebarNav isOpen={sidebarOpen} activeTab="logs" />

            <div className="flex-1 flex flex-col overflow-hidden">
                <div className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <button onClick={() => setSidebarOpen(!sidebarOpen)} className="text-gray-600 hover:text-gray-900">
                            {sidebarOpen ? <X size={24} /> : <Menu size={24} />}
                        </button>
                        <div>
                            <h1 className="text-2xl font-bold text-gray-900">Logs</h1>
                            <p className="text-sm text-gray-500">System and device event logs {total ? `• total: ${total}` : ""}</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            onClick={handleExport}
                            disabled={filteredLogs.length === 0}
                            className="px-4 py-2 bg-gray-600 text-white rounded-lg font-medium hover:bg-gray-700 transition-colors flex items-center gap-2 disabled:opacity-50"
                        >
                            <Download size={18} />
                            Export
                        </button>
                    </div>
                </div>

                <div className="flex-1 overflow-auto">
                    <div className="p-6">
                        <div className="bg-white rounded-lg border border-gray-200 shadow-sm">
                            {/* FILTERS */}
                            <div className="p-6 border-b border-gray-200">
                                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                                    <div className="relative sm:col-span-2 xl:col-span-3">
                                        <Search size={18} className="absolute left-3 top-3 text-gray-400" />
                                        <input
                                            type="text"
                                            placeholder="Search logs…"
                                            value={searchText}
                                            onChange={(e) => setSearchText(e.target.value)}
                                            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                                        />
                                    </div>

                                    <select
                                        value={deviceFilterId}
                                        onChange={(e) => {
                                            setDeviceFilterId(e.target.value === "all" ? "all" : e.target.value)
                                            setPage(1)
                                        }}
                                        className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                                    >
                                        <option value="all">All Devices</option>
                                        {deviceOptions.map((d) => (
                                            <option key={d.id} value={d.id}>
                                                {d.label}
                                            </option>
                                        ))}
                                    </select>

                                    <select
                                        value={String(groupFilterId)}
                                        onChange={(e) => {
                                            const v = e.target.value
                                            setGroupFilterId(v === "all" ? "all" : Number(v))
                                            setPage(1)
                                        }}
                                        className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                                    >
                                        <option value="all">All Groups</option>
                                        {groupOptions.map((g) => (
                                            <option key={g.id} value={String(g.id)}>
                                                {g.label}
                                            </option>
                                        ))}
                                    </select>

                                    <select
                                        value={levelFilter}
                                        onChange={(e) => {
                                            setLevelFilter(e.target.value as any)
                                            setPage(1)
                                        }}
                                        className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                                    >
                                        <option value="all">All Levels</option>
                                        <option value="debug">Debug</option>
                                        <option value="info">Info</option>
                                        <option value="warning">Warning</option>
                                        <option value="error">Error</option>
                                        <option value="critical">Critical</option>
                                    </select>

                                    <select
                                        value={String(limit)}
                                        onChange={(e) => {
                                            setLimit(Number(e.target.value))
                                            setPage(1)
                                        }}
                                        className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                                        title="limit"
                                    >
                                        <option value="50">50</option>
                                        <option value="100">100</option>
                                        <option value="250">250</option>
                                        <option value="500">500</option>
                                        <option value="1000">1000</option>
                                    </select>

                                    <select
                                        value={ordering}
                                        onChange={(e) => {
                                            setOrdering(e.target.value)
                                            setPage(1)
                                        }}
                                        className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                                        title="ordering"
                                    >
                                        <option value="-timestamp">Newest first</option>
                                        <option value="timestamp">Oldest first</option>
                                        <option value="-priority">Highest priority</option>
                                        <option value="priority">Lowest priority</option>
                                    </select>
                                </div>

                                {/* Buttons under filters */}
                                <div className="mt-4 flex flex-col sm:flex-row gap-2 sm:items-center sm:justify-between">
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={resetFilters}
                                            className="px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50 transition-colors flex items-center gap-2"
                                            title="Reset filters"
                                        >
                                            <RotateCcw size={18} />
                                            Reset filters
                                        </button>
                                    </div>
                                </div>

                                {/* Pagination controls */}
                                <div className="mt-3 flex items-center justify-end gap-2">
                                    <button
                                        className="px-3 py-1.5 text-sm rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                                        disabled={page <= 1 || loading}
                                        title="Prev"
                                    >
                                        <ChevronLeft size={16} />
                                    </button>
                                    <button
                                        className="px-3 py-1.5 text-sm rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                                        onClick={() => setPage((p) => Math.min(Math.max(1, Math.ceil((total || 1) / (limit || 1))), p + 1))}
                                        disabled={page >= Math.max(1, Math.ceil((total || 1) / (limit || 1))) || loading}
                                        title="Next"
                                    >
                                        <ChevronRight size={16} />
                                    </button>
                                </div>
                            </div>

                            {/* LIST */}
                            {loading ? (
                                <div className="p-6 text-sm text-gray-600">Loading logs…</div>
                            ) : error ? (
                                <div className="p-6 text-sm text-red-600">{error}</div>
                            ) : (
                                <div className="space-y-0 divide-y divide-gray-200">
                                    {filteredLogs.map((log) => {
                                        const deviceLabel = log.deviceId ? (deviceLabelMap.get(log.deviceId) ?? log.deviceId) : "—"
                                        const groupLabel =
                                            log.groupId !== null ? (groupLabelMap.get(log.groupId) ?? String(log.groupId)) : log.groupName || "—"

                                        return (
                                            <div key={log.id} className="p-4 hover:bg-gray-50 transition-colors">
                                                <div className="flex gap-4">
                                                    <div className={`w-3 h-3 rounded-full mt-1 flex-shrink-0 ${getLevelDot(log.level)}`} />
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex items-center justify-between gap-2 mb-1">
                                                            <p className="font-medium text-gray-900">{log.message}</p>
                                                            <span className={`inline-block px-2 py-1 rounded text-xs font-semibold flex-shrink-0 ${getLevelColor(log.level)}`}>
                                {log.level.toUpperCase()}
                              </span>
                                                        </div>

                                                        <p className="text-sm text-gray-600">
                                                            <span className="font-medium">{deviceLabel}</span>
                                                            {" • "}
                                                            <span className="font-medium">{groupLabel}</span>
                                                            {log.hardwareId ? (
                                                                <>
                                                                    {" • "}
                                                                    <span className="font-mono text-xs text-gray-600">{log.hardwareId}</span>
                                                                </>
                                                            ) : null}
                                                        </p>

                                                        <p className="text-xs text-gray-500 mt-1">{log.metaText}</p>

                                                        <p className="text-xs text-gray-400 mt-1">
                                                            {log.timestamp ? new Date(log.timestamp).toLocaleString() : "—"}
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        )
                                    })}

                                    {filteredLogs.length === 0 && <div className="p-6 text-sm text-gray-600">No logs found.</div>}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}
