"use client"

import { useEffect, useMemo, useState } from "react"
import { Menu, X, Search, RefreshCw } from "lucide-react"
import { SidebarNav } from "@/components/sidebar-nav"
import {
    DjangoDevice,
    DjangoDeviceGroup,
    DjangoConditionRule,
    getDevices,
    getDeviceGroups,
    getSystemLogs,
    getConditionRules,
    deleteConditionRule,
} from "@/lib/api/api"
import {AutomationPanel} from "@/components/animation-panel";
import {RuleModal} from "@/components/rule-modal";

type DeviceGroupOverall = "ok" | "warning" | "error"

type DeviceGroupStatus = {
    overall?: DeviceGroupOverall
    last_updated?: string
    pressure?: number
    flow_rate?: number
    temperature?: number
    uptime_hours?: number
    [key: string]: unknown
}

type DeviceTypeFilter = "all" | "valve" | "bulb" | "door" | "sensor" | "other"
type StatusFilter = "all" | DeviceGroupOverall

type UiDeviceGroup = DjangoDeviceGroup & {
    devices: DjangoDevice[]
    computed_overall: DeviceGroupOverall
    computed_last_updated: string | null
    onlineCount: number
    offlineCount: number
    metrics: DeviceGroupStatus | null
}

type LogEntry = {
    id?: number
    timestamp: string
    message: string
    priority: number
    device?: string | null
    group?: number | null
    group_name?: string | null
    hardware_id?: string | null
    meta?: any
}

function getDeviceOnline(device: any): boolean {
    return device?.status?.online === true
}

function getDeviceLastSeen(device: any): string | null {
    const v = device?.status?.last_seen
    return v ? String(v) : null
}

function computeGroupOverall(group: DjangoDeviceGroup, devices: DjangoDevice[]): DeviceGroupOverall {
    const st = (group as any)?.status as DeviceGroupStatus | null | undefined
    if (st?.overall === "ok" || st?.overall === "warning" || st?.overall === "error") return st.overall

    if (!devices.length) return "ok"

    const offlineCount = devices.filter((d: any) => !getDeviceOnline(d)).length
    if (offlineCount === devices.length) return "error"
    if (offlineCount > 0) return "warning"
    return "ok"
}

function computeGroupLastUpdated(group: DjangoDeviceGroup, devices: DjangoDevice[]): string | null {
    const st = (group as any)?.status as DeviceGroupStatus | null | undefined
    if (st?.last_updated) return String(st.last_updated)

    const lastSeenDates = devices
        .map((d: any) => getDeviceLastSeen(d))
        .filter(Boolean)
        .map((iso) => new Date(iso as string).getTime())
        .filter((t) => !Number.isNaN(t))

    if (lastSeenDates.length) {
        const max = Math.max(...lastSeenDates)
        return new Date(max).toISOString()
    }

    return null
}

function getStatusColor(status: DeviceGroupOverall) {
    switch (status) {
        case "ok":
            return "bg-green-100 text-green-800"
        case "warning":
            return "bg-amber-100 text-amber-800"
        case "error":
            return "bg-red-100 text-red-800"
        default:
            return "bg-gray-100 text-gray-800"
    }
}

function priorityToLevel(p: number) {
    if (p >= 50) return "CRITICAL"
    if (p >= 40) return "ERROR"
    if (p >= 30) return "WARNING"
    if (p >= 20) return "INFO"
    return "DEBUG"
}

function levelDot(level: string) {
    switch (level) {
        case "CRITICAL":
            return "bg-red-500"
        case "ERROR":
            return "bg-red-500"
        case "WARNING":
            return "bg-amber-500"
        case "INFO":
            return "bg-blue-500"
        default:
            return "bg-gray-500"
    }
}

function formatEffectiveConfig(device: any): string {
    const cfg = device?.effective_config
    if (!cfg || typeof cfg !== "object") return "—"
    const entries = Object.entries(cfg).slice(0, 4)
    if (!entries.length) return "—"
    return entries.map(([k, v]) => `${k}: ${String(v)}`).join(" • ")
}

function formatMetricValue(v: any) {
    if (v === undefined || v === null || v === "") return "—"
    if (typeof v === "number") return Number.isFinite(v) ? String(v) : "—"
    return String(v)
}

export default function DeviceGroupsPage() {
    const [sidebarOpen, setSidebarOpen] = useState(true)
    const [searchText, setSearchText] = useState("")
    const [deviceTypeFilter, setDeviceTypeFilter] = useState<DeviceTypeFilter>("all")
    const [statusFilter, setStatusFilter] = useState<StatusFilter>("all")

    const [deviceGroups, setDeviceGroups] = useState<UiDeviceGroup[]>([])
    const [devices, setDevices] = useState<DjangoDevice[]>([])

    const [selectedGroupId, setSelectedGroupId] = useState<number | null>(null)
    const [selectedGroup, setSelectedGroup] = useState<UiDeviceGroup | null>(null)

    const [loading, setLoading] = useState(true)
    const [refreshing, setRefreshing] = useState(false)

    const [groupLogs, setGroupLogs] = useState<LogEntry[]>([])
    const [groupLogsLoading, setGroupLogsLoading] = useState(false)
    const [groupLogsError, setGroupLogsError] = useState<string | null>(null)
    const [ruleModalOpen, setRuleModalOpen] = useState(false)
    const [groupRules, setGroupRules] = useState<DjangoConditionRule[]>([])
    const [groupRulesLoading, setGroupRulesLoading] = useState(false)
    const [jsonModalOpen, setJsonModalOpen] = useState(false)
    const [editingRule, setEditingRule] = useState<DjangoConditionRule | null>(null)

    const handleEditRule = (rule: DjangoConditionRule) => {
        setEditingRule(rule)
        setRuleModalOpen(true)
    }

    const handleDeleteRule = async (rule: DjangoConditionRule) => {
        const confirmed = window.confirm(`Delete rule "${rule.name}"?`)
        if (!confirmed) return

        try {
            await deleteConditionRule(rule.id)
            setGroupRules((prev) => prev.filter((r) => r.id !== rule.id))
        } catch (err) {
            console.error(err)
            alert("Failed to delete the rule.")
        }
    }

    const [recentIssues, setRecentIssues] = useState<{ warning: number; error: number; critical: number }>({
        warning: 0,
        error: 0,
        critical: 0,
    })

    const handleCreateRule = () => {
        setEditingRule(null)
        setRuleModalOpen(true)
    }

    const loadLogsSummary = async () => {
        try {
            const res = await getSystemLogs({ limit: 200, ordering: "-timestamp" } as any)
            const logs = (res?.logs ?? []) as any[]
            const issues = { warning: 0, error: 0, critical: 0 }

            for (const l of logs) {
                const p = Number(l?.priority ?? 20)
                if (p >= 50) issues.critical++
                else if (p >= 40) issues.error++
                else if (p >= 30) issues.warning++
            }

            setRecentIssues(issues)
        } catch {
            setRecentIssues({ warning: 0, error: 0, critical: 0 })
        }
    }

    const loadData = async (mode: "initial" | "refresh" = "initial") => {
        try {
            mode === "initial" ? setLoading(true) : setRefreshing(true)

            const [groupsData, devicesData] = await Promise.all([getDeviceGroups(), getDevices()])
            setDevices(devicesData as DjangoDevice[])

            const groupsWithDevices: UiDeviceGroup[] = (groupsData as DjangoDeviceGroup[]).map((g) => {
                const groupDevices = (devicesData as DjangoDevice[]).filter((d) => {
                    const groupIds = (d as any).groups as number[] | undefined
                    return Array.isArray(groupIds) && groupIds.includes(g.id)
                })

                const onlineCount = groupDevices.filter((d: any) => getDeviceOnline(d)).length
                const offlineCount = groupDevices.length - onlineCount

                const computed_overall = computeGroupOverall(g, groupDevices)
                const computed_last_updated = computeGroupLastUpdated(g, groupDevices)

                const metrics = ((g as any)?.status as DeviceGroupStatus | null | undefined) ?? null

                return {
                    ...(g as any),
                    devices: groupDevices,
                    onlineCount,
                    offlineCount,
                    computed_overall,
                    computed_last_updated,
                    metrics,
                }
            })

            setDeviceGroups(groupsWithDevices)

            const keep =
                selectedGroupId != null ? groupsWithDevices.find((x) => x.id === selectedGroupId) : null

            const next = keep ?? groupsWithDevices[0] ?? null
            setSelectedGroupId(next ? next.id : null)
            setSelectedGroup(next)

            void loadLogsSummary()
        } catch (e) {
            console.error("Failed to load device groups or devices from backend.", e)
        } finally {
            setLoading(false)
            setRefreshing(false)
        }
    }

    useEffect(() => {
        void loadData("initial")
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    useEffect(() => {
        let cancelled = false

        const loadGroupDetails = async () => {
            if (!selectedGroupId) {
                setGroupLogs([])
                setGroupRules([])
                setGroupLogsError(null)
                return
            }

            setGroupLogsLoading(true)
            setGroupRulesLoading(true)
            setGroupLogsError(null)

            try {
                const [logsRes, rulesRes] = await Promise.all([
                    getSystemLogs({ group: selectedGroupId, limit: 50 }),
                    getConditionRules({ device_group: selectedGroupId }),
                ])

                if (cancelled) return

                setGroupLogs((logsRes?.logs ?? []) as LogEntry[])
                setGroupRules(rulesRes as DjangoConditionRule[])
            } catch (e) {
                console.error("Failed to load group details", e)

                if (!cancelled) {
                    setGroupLogs([])
                    setGroupRules([])
                    setGroupLogsError("Failed to load group details.")
                }
            } finally {
                if (!cancelled) {
                    setGroupLogsLoading(false)
                    setGroupRulesLoading(false)
                }
            }
        }

        void loadGroupDetails()

        return () => {
            cancelled = true
        }
    }, [selectedGroupId])

    const filteredGroups = useMemo(() => {
        return deviceGroups.filter((group) => {
            const matchesSearch = group.name.toLowerCase().includes(searchText.toLowerCase())

            const matchesDeviceType =
                deviceTypeFilter === "all" ? true : group.devices.some((d) => d.type === deviceTypeFilter)

            const matchesStatus =
                statusFilter === "all" ? true : group.computed_overall === statusFilter

            return matchesSearch && matchesDeviceType && matchesStatus
        })
    }, [deviceGroups, searchText, deviceTypeFilter, statusFilter])

    const totalDevices = devices.length
    const onlineDevices = devices.filter((d: any) => getDeviceOnline(d)).length
    const offlineDevices = totalDevices - onlineDevices
    const deviceGroupsCount = deviceGroups.length

    const handleSelectGroup = (group: UiDeviceGroup) => {
        setSelectedGroupId(group.id)
        setSelectedGroup(group)
    }

    const handleRuleSaved = (savedRule: DjangoConditionRule) => {
        setGroupRules((prev) => {
            const exists = prev.some((r) => r.id === savedRule.id)

            if (exists) {
                return prev.map((r) => (r.id === savedRule.id ? savedRule : r))
            }

            return [savedRule, ...prev]
        })

        setRuleModalOpen(false)
        setEditingRule(null)
    }

    const handleRefresh = () => void loadData("refresh")

    if (loading) {
        return (
            <div className="flex h-screen bg-gray-50">
                <SidebarNav isOpen={sidebarOpen} activeTab="groups" />
                <div className="flex-1 flex items-center justify-center text-sm text-gray-600">Loading dashboard…</div>
            </div>
        )
    }

    return (
        <div className="flex h-screen bg-gray-50">
            <SidebarNav isOpen={sidebarOpen} activeTab="groups" />

            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header */}
                <div className="bg-white border-b border-gray-200 px-4 md:px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <button onClick={() => setSidebarOpen(!sidebarOpen)} className="text-gray-600 hover:text-gray-900">
                            {sidebarOpen ? <X size={24} /> : <Menu size={24} />}
                        </button>
                        <div>
                            <h1 className="text-xl md:text-2xl font-bold text-gray-900">VivaHydra Dashboard</h1>
                            <p className="text-xs md:text-sm text-gray-500">Smart Irrigation System</p>
                        </div>
                    </div>

                    <button
                        onClick={handleRefresh}
                        className="px-3 py-2 rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 flex items-center gap-2 disabled:opacity-60"
                        disabled={refreshing}
                        title="Refresh dashboard"
                    >
                        <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
                        <span className="text-sm">{refreshing ? "Refreshing…" : "Refresh"}</span>
                    </button>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-auto">
                    <div className="p-4 md:p-6 space-y-6">
                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                            <div className="bg-white rounded-lg p-4 md:p-6 border border-gray-200 shadow-sm">
                                <div className="text-xs md:text-sm font-medium text-gray-600">Total devices</div>
                                <div className="text-3xl md:text-4xl font-bold text-green-600 mt-2">{totalDevices}</div>
                            </div>

                            <div className="bg-white rounded-lg p-4 md:p-6 border border-gray-200 shadow-sm">
                                <div className="text-xs md:text-sm font-medium text-gray-600">Online / Offline</div>
                                <div className="mt-2 flex items-end gap-3">
                                    <div className="text-3xl md:text-4xl font-bold text-blue-600">{onlineDevices}</div>
                                    <div className="text-sm text-gray-500 pb-1">online</div>
                                    <div className="text-3xl md:text-4xl font-bold text-gray-700 ml-3">{offlineDevices}</div>
                                    <div className="text-sm text-gray-500 pb-1">offline</div>
                                </div>
                            </div>

                            <div className="bg-white rounded-lg p-4 md:p-6 border border-gray-200 shadow-sm">
                                <div className="text-xs md:text-sm font-medium text-gray-600">Device groups</div>
                                <div className="text-3xl md:text-4xl font-bold text-indigo-600 mt-2">{deviceGroupsCount}</div>
                            </div>

                            <div className="bg-white rounded-lg p-4 md:p-6 border border-gray-200 shadow-sm">
                                <div className="text-xs md:text-sm font-medium text-gray-600">Recent issues (last 200 logs)</div>
                                <div className="mt-3 flex gap-3 flex-wrap">
                  <span className="px-2 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
                    WARNING: {recentIssues.warning}
                  </span>
                                    <span className="px-2 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-800">
                    ERROR: {recentIssues.error}
                  </span>
                                    <span className="px-2 py-1 rounded-full text-xs font-semibold bg-red-500 text-red-200">
                    CRITICAL: {recentIssues.critical}
                  </span>
                                </div>
                            </div>
                        </div>

                        {/* Two column layout */}
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            {/* Left - selected group */}
                            <div className="lg:col-span-2">
                                {selectedGroup ? (
                                    <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden flex flex-col h-full">
                                        <div className="p-4 md:p-6 border-b border-gray-200 bg-gray-50">
                                            <div className="flex items-start justify-between mb-2 gap-2">
                                                <h3 className="text-lg font-bold text-gray-900 flex-1 break-words">
                                                    {selectedGroup.name}
                                                </h3>
                                                <button
                                                    onClick={handleRefresh}
                                                    className="p-2 hover:bg-gray-200 rounded-lg transition-colors flex-shrink-0"
                                                    title="Refresh"
                                                >
                                                    <RefreshCw size={18} className={`text-gray-600 ${refreshing ? "animate-spin" : ""}`} />
                                                </button>
                                            </div>

                                            <div className="flex flex-wrap items-center gap-2 mb-3">
                        <span
                            className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${getStatusColor(
                                selectedGroup.computed_overall,
                            )}`}
                        >
                          {selectedGroup.computed_overall.toUpperCase()}
                        </span>

                                                <span className="text-xs text-gray-600">
                          Devices: <b>{selectedGroup.devices.length}</b>
                                                    {" • "}
                                                    Online: <b>{selectedGroup.onlineCount}</b>
                                                    {" • "}
                                                    Offline: <b>{selectedGroup.offlineCount}</b>
                        </span>

                                                {selectedGroup.computed_last_updated && (
                                                    <span className="text-xs text-gray-500">
                            last updated: {new Date(selectedGroup.computed_last_updated).toLocaleString()}
                          </span>
                                                )}
                                            </div>

                                            <p className="text-xs md:text-sm text-gray-600">
                                                Live status, metrics and recent events for the selected device group.
                                            </p>
                                        </div>

                                        <div className="p-4 md:p-6 flex-1 overflow-auto space-y-6">
                                            <div>
                                                <div className="flex items-center justify-between mb-3 gap-3">
                                                    <h4 className="font-semibold text-gray-900 text-sm md:text-base">Automation rules</h4>

                                                    <button
                                                        onClick={handleCreateRule}
                                                        className="px-3 py-2 rounded-lg bg-indigo-600 text-white text-xs md:text-sm font-semibold hover:bg-indigo-700"
                                                    >
                                                        Add rule
                                                    </button>
                                                </div>

                                                <AutomationPanel
                                                    rules={groupRules}
                                                    groupDevices={selectedGroup.devices}
                                                    loading={groupRulesLoading}
                                                    onEdit={handleEditRule}
                                                    onDelete={handleDeleteRule}
                                                    onRuleUpdated={handleRuleSaved}
                                                />
                                            </div>

                                            <div>
                                                <h4 className="font-semibold text-gray-900 mb-3 text-sm md:text-base">Key metrics</h4>

                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                    <div className="border border-gray-200 rounded-lg p-3">
                                                        <div className="text-xs text-gray-500">Pressure</div>
                                                        <div className="text-sm font-semibold text-gray-900 mt-1">
                                                            {formatMetricValue(selectedGroup.metrics?.pressure)} {selectedGroup.metrics?.pressure != null ? "bar" : ""}
                                                        </div>
                                                    </div>
                                                    <div className="border border-gray-200 rounded-lg p-3">
                                                        <div className="text-xs text-gray-500">Flow rate</div>
                                                        <div className="text-sm font-semibold text-gray-900 mt-1">
                                                            {formatMetricValue(selectedGroup.metrics?.flow_rate)} {selectedGroup.metrics?.flow_rate != null ? "L/min" : ""}
                                                        </div>
                                                    </div>
                                                    <div className="border border-gray-200 rounded-lg p-3">
                                                        <div className="text-xs text-gray-500">Temperature</div>
                                                        <div className="text-sm font-semibold text-gray-900 mt-1">
                                                            {formatMetricValue(selectedGroup.metrics?.temperature)} {selectedGroup.metrics?.temperature != null ? "°C" : ""}
                                                        </div>
                                                    </div>
                                                    <div className="border border-gray-200 rounded-lg p-3">
                                                        <div className="text-xs text-gray-500">Uptime</div>
                                                        <div className="text-sm font-semibold text-gray-900 mt-1">
                                                            {formatMetricValue(selectedGroup.metrics?.uptime_hours)}{" "}
                                                            {selectedGroup.metrics?.uptime_hours != null ? "h" : ""}
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Devices in this group */}
                                            <div>
                                                <h4 className="font-semibold text-gray-900 mb-3 text-sm md:text-base">
                                                    Devices in this group
                                                </h4>

                                                {selectedGroup.devices.length === 0 ? (
                                                    <p className="text-xs text-gray-500">This group has no devices yet.</p>
                                                ) : (
                                                    <div className="space-y-2">
                                                        {selectedGroup.devices.map((device: any) => {
                                                            const online = getDeviceOnline(device)
                                                            const lastSeen = getDeviceLastSeen(device)
                                                            return (
                                                                <div key={device.id} className="border border-gray-200 rounded-lg p-3 text-xs md:text-sm">
                                                                    <div className="flex justify-between items-start mb-1 gap-2">
                                                                        <div className="min-w-0">
                                                                            <div className="font-medium text-gray-900 truncate">
                                                                                {device.hardware_id ?? device.id}
                                                                            </div>
                                                                            <div className="text-gray-500 text-[11px] truncate">{device.id}</div>
                                                                        </div>

                                                                        <div className="flex items-center gap-2 flex-shrink-0">
                                                                            <span className="text-gray-500 capitalize">{device.type}</span>
                                                                            <span
                                                                                className={`inline-block px-2 py-1 rounded-full text-[11px] font-semibold ${
                                                                                    online ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"
                                                                                }`}
                                                                            >
                                        {online ? "ONLINE" : "OFFLINE"}
                                      </span>
                                                                        </div>
                                                                    </div>

                                                                    <div className="text-gray-600 break-all">{device.address ?? "No address"}</div>

                                                                    <div className="text-gray-500 text-[11px] mt-1">
                                                                        {lastSeen ? `last seen: ${new Date(lastSeen).toLocaleString()}` : "last seen: —"}
                                                                        {device.updated_at ? ` • updated: ${new Date(device.updated_at).toLocaleString()}` : ""}
                                                                    </div>

                                                                    <div className="text-gray-500 text-[11px] mt-1">
                                                                        <span className="font-medium text-gray-700">config:</span>{" "}
                                                                        {formatEffectiveConfig(device)}
                                                                    </div>
                                                                </div>
                                                            )
                                                        })}
                                                    </div>
                                                )}
                                            </div>

                                            <div>
                                                <h4 className="font-semibold text-gray-900 mb-3 text-sm md:text-base">Recent events</h4>

                                                {groupLogsLoading ? (
                                                    <p className="text-xs text-gray-500">Loading logs…</p>
                                                ) : groupLogsError ? (
                                                    <p className="text-xs text-red-600">{groupLogsError}</p>
                                                ) : groupLogs.length === 0 ? (
                                                    <p className="text-xs text-gray-500">No logs for this group.</p>
                                                ) : (
                                                    <div className="space-y-2">
                                                        {groupLogs.map((l, idx) => {
                                                            const level = priorityToLevel(Number(l.priority ?? 20))
                                                            return (
                                                                <div key={`${l.timestamp}-${idx}`} className="border border-gray-200 rounded-lg p-3">
                                                                    <div className="flex items-start gap-3">
                                                                        <div className={`w-2.5 h-2.5 rounded-full mt-1.5 flex-shrink-0 ${levelDot(level)}`} />
                                                                        <div className="min-w-0 flex-1">
                                                                            <div className="flex items-center justify-between gap-2">
                                                                                <div className="text-sm font-medium text-gray-900 break-words">{l.message}</div>
                                                                                <span className="text-[11px] px-2 py-1 rounded-full bg-gray-100 text-gray-800 font-semibold flex-shrink-0">
                                          {level}
                                        </span>
                                                                            </div>
                                                                            <div className="text-[11px] text-gray-500 mt-1">
                                                                                {new Date(l.timestamp).toLocaleString()}
                                                                                {l.hardware_id ? ` • ${l.hardware_id}` : ""}
                                                                                {l.group_name ? ` • ${l.group_name}` : ""}
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            )
                                                        })}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-6 text-sm text-gray-600">
                                        No device group selected.
                                    </div>
                                )}
                            </div>

                            {/* Right - groups list */}
                            <div className="lg:col-span-1 bg-white rounded-lg border border-gray-200 shadow-sm flex flex-col">
                                <div className="p-4 md:p-6 border-b border-gray-200">
                                    <h2 className="text-lg font-bold text-gray-900 mb-4">Device Groups</h2>

                                    <div className="flex gap-3 flex-col">
                                        <div className="flex-1 relative">
                                            <Search size={18} className="absolute left-3 top-3 text-gray-400" />
                                            <input
                                                type="text"
                                                placeholder="Search group…"
                                                value={searchText}
                                                onChange={(e) => setSearchText(e.target.value)}
                                                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-xs md:text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                                            />
                                        </div>

                                        <select
                                            value={statusFilter}
                                            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                                            className="px-3 py-2 border border-gray-300 rounded-lg text-xs md:text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                                        >
                                            <option value="all">All status</option>
                                            <option value="ok">OK</option>
                                            <option value="warning">Warning</option>
                                            <option value="error">Error</option>
                                        </select>

                                        <select
                                            value={deviceTypeFilter}
                                            onChange={(e) => setDeviceTypeFilter(e.target.value as DeviceTypeFilter)}
                                            className="px-3 py-2 border border-gray-300 rounded-lg text-xs md:text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                                        >
                                            <option value="all">All types</option>
                                            <option value="valve">Valves</option>
                                            <option value="bulb">Bulbs</option>
                                            <option value="door">Doors</option>
                                            <option value="sensor">Sensors</option>
                                            <option value="other">Other</option>
                                        </select>

                                        <button
                                            onClick={() => {
                                                setSearchText("")
                                                setDeviceTypeFilter("all")
                                                setStatusFilter("all")
                                            }}
                                            className="px-3 py-2 rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 text-xs md:text-sm"
                                        >
                                            Reset filters
                                        </button>
                                    </div>
                                </div>

                                <div className="flex-1 overflow-x-auto">
                                    <table className="w-full text-xs md:text-sm">
                                        <thead className="bg-gray-50 border-b border-gray-200 sticky top-0">
                                        <tr>
                                            <th className="px-4 md:px-6 py-3 text-left font-semibold text-gray-700">Group</th>
                                            <th className="px-4 md:px-6 py-3 text-left font-semibold text-gray-700 hidden sm:table-cell">
                                                Devices
                                            </th>
                                            <th className="px-4 md:px-6 py-3 text-left font-semibold text-gray-700">Status</th>
                                        </tr>
                                        </thead>
                                        <tbody>
                                        {filteredGroups.map((group) => (
                                            <tr
                                                key={group.id}
                                                onClick={() => handleSelectGroup(group)}
                                                className={`border-b border-gray-200 cursor-pointer transition-colors ${
                                                    selectedGroupId === group.id ? "bg-green-50" : "hover:bg-gray-50"
                                                }`}
                                            >
                                                <td className="px-4 md:px-6 py-4 font-medium text-gray-900 break-words">
                                                    {group.name}
                                                    <div className="text-[11px] text-gray-500 mt-1">
                                                        online {group.onlineCount} / {group.devices.length}
                                                    </div>
                                                </td>

                                                <td className="px-4 md:px-6 py-4 text-gray-600 hidden sm:table-cell">
                                                    {group.devices.length}
                                                </td>

                                                <td className="px-4 md:px-6 py-4">
                            <span
                                className={`inline-block px-2 md:px-3 py-1 rounded-full text-xs font-semibold ${getStatusColor(
                                    group.computed_overall,
                                )}`}
                            >
                              {group.computed_overall.toUpperCase()}
                            </span>
                                                </td>
                                            </tr>
                                        ))}

                                        {filteredGroups.length === 0 && (
                                            <tr>
                                                <td colSpan={3} className="px-4 md:px-6 py-6 text-center text-gray-500">
                                                    No device groups found
                                                </td>
                                            </tr>
                                        )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>

                    </div>
                </div>
            </div>

            <RuleModal
                isOpen={ruleModalOpen && !!selectedGroup}
                onClose={() => {
                    setRuleModalOpen(false)
                    setEditingRule(null)
                }}
                groupId={selectedGroup?.id ?? 0}
                groupDevices={selectedGroup?.devices ?? []}
                existingRules={groupRules}
                rule={editingRule}
                onSuccess={handleRuleSaved}
            />

            {/* JSON Modal */}
            {jsonModalOpen && selectedGroup && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[80vh] overflow-auto">
                        <div className="p-4 md:p-6 border-b border-gray-200 flex items-center justify-between sticky top-0 bg-white">
                            <h3 className="text-base md:text-lg font-bold text-gray-900 break-words">{selectedGroup.name}</h3>
                            <button onClick={() => setJsonModalOpen(false)} className="text-gray-500 hover:text-gray-700 flex-shrink-0">
                                <X size={20} />
                            </button>
                        </div>
                        <div className="p-4 md:p-6">
              <pre className="bg-gray-50 p-4 rounded-lg overflow-x-auto text-xs md:text-sm font-mono text-gray-800 break-words">
                {JSON.stringify(selectedGroup, null, 2)}
              </pre>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
