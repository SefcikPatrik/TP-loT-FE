"use client"

import { useState, useEffect } from "react"
import { Menu, X, Search, Plus, Edit2, Trash2, FileText } from "lucide-react"
import { SidebarNav } from "@/components/sidebar-nav"
import {
    createDevice,
    deleteDevice,
    DjangoDevice,
    DjangoDeviceGroup,
    getDevices,
    getDeviceGroups,
    updateDevice,
} from "@/lib/api/api"

const mockDeviceLogs = {
    "1": [
        { id: "l1", timestamp: "2025-01-09T14:35:22Z", level: "info", message: "Device started successfully" },
        { id: "l2", timestamp: "2025-01-09T14:30:15Z", level: "info", message: "Pressure reading: 2.5 bar" },
        { id: "l3", timestamp: "2025-01-09T14:20:00Z", level: "warning", message: "High temperature detected: 45°C" },
        { id: "l4", timestamp: "2025-01-09T14:10:45Z", level: "info", message: "Flow rate nominal" },
    ],
    "2": [
        { id: "l5", timestamp: "2025-01-09T14:33:10Z", level: "info", message: "Valve opened" },
        { id: "l6", timestamp: "2025-01-09T14:25:30Z", level: "info", message: "Valve closed" },
        { id: "l7", timestamp: "2025-01-09T14:15:00Z", level: "info", message: "Cycle completed" },
    ],
    "3": [
        { id: "l8", timestamp: "2025-01-09T14:28:50Z", level: "warning", message: "Sensor calibration needed" },
        { id: "l9", timestamp: "2025-01-09T14:18:30Z", level: "info", message: "Humidity reading: 65%" },
        { id: "l10", timestamp: "2025-01-09T14:05:00Z", level: "info", message: "Temperature reading: 22°C" },
    ],
    "4": [
        { id: "l11", timestamp: "2025-01-09T14:34:20Z", level: "info", message: "Servo position: 45°" },
        { id: "l12", timestamp: "2025-01-09T14:24:10Z", level: "info", message: "Servo movement completed" },
    ],
    "5": [
        { id: "l13", timestamp: "2025-01-09T13:00:00Z", level: "error", message: "Device connection lost" },
        { id: "l14", timestamp: "2025-01-09T12:55:30Z", level: "info", message: "Light intensity: 1200 lux" },
        { id: "l15", timestamp: "2025-01-09T12:45:00Z", level: "warning", message: "Power fluctuation detected" },
    ],
}

const getLevelColor = (level: string) => {
    switch (level) {
        case "info":
            return "bg-blue-100 text-blue-800"
        case "warning":
            return "bg-amber-100 text-amber-800"
        case "error":
            return "bg-red-100 text-red-800"
        default:
            return "bg-gray-100 text-gray-800"
    }
}

type UiDevice = DjangoDevice & {
    group: string
    created_at: string
    updated_at?: string
    // status?: string
    // firmware_version?: string
    // last_seen?: string
    // uptime_hours?: number
    // power_consumption?: string
    // model?: string
    // serial_number?: string
}

function mapDjangoDeviceToUi(d: DjangoDevice, groupMap: Record<number, string>): UiDevice {
    const groupIds = (d as any).groups as number[] | undefined

    const groupNames =
        Array.isArray(groupIds) && groupIds.length > 0
            ? groupIds.map((id) => groupMap[id] ?? `#${id}`).join(", ")
            : "—"

    return {
        ...d,
        group: groupNames,
        created_at: d.created_at ?? "",
        updated_at: d.updated_at,
    }
}

function DeviceLogsModal({
                             device,
                             isOpen,
                             onClose,
                         }: {
    device: UiDevice
    isOpen: boolean
    onClose: () => void
}) {
    if (!isOpen) return null

    const logs = mockDeviceLogs[device.id as keyof typeof mockDeviceLogs] || []

    return (
        <div className="fixed inset-0 bg-black/20 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-lg max-w-2xl w-full max-h-96 overflow-y-auto shadow-lg">
                <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
                    <div>
                        <h2 className="text-lg font-semibold text-gray-900">Device Logs</h2>
                        <p className="text-sm text-gray-500">{device.hardware_id}</p>
                    </div>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
                        <X size={20} />
                    </button>
                </div>

                <div className="p-6 space-y-3">
                    {logs.length > 0 ? (
                        logs.map((log: any) => (
                            <div key={log.id} className="flex gap-4 pb-3 border-b border-gray-100 last:border-0">
                                <div className="flex-shrink-0">
                  <span className={`inline-block px-2 py-1 rounded text-xs font-semibold ${getLevelColor(log.level)}`}>
                    {log.level.toUpperCase()}
                  </span>
                                </div>
                                <div className="flex-1">
                                    <p className="text-sm text-gray-900">{log.message}</p>
                                    <p className="text-xs text-gray-500 mt-1">{new Date(log.timestamp).toLocaleString()}</p>
                                </div>
                            </div>
                        ))
                    ) : (
                        <p className="text-center text-gray-500 py-8">No logs available for this device</p>
                    )}
                </div>
            </div>
        </div>
    )
}

function CreateDeviceModal({
                               isOpen,
                               onClose,
                               onCreated,
                               deviceGroups,
                           }: {
    isOpen: boolean
    onClose: () => void
    onCreated: (device: DjangoDevice) => void
    deviceGroups: DjangoDeviceGroup[]
}) {
    const [id, setId] = useState("")
    const [hardwareId, setHardwareId] = useState("")
    const [address, setAddress] = useState("")
    const [type, setType] = useState<"valve" | "bulb" | "door" | "sensor" | "other">("valve")
    const [selectedGroupIds, setSelectedGroupIds] = useState<number[]>([])
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)

    const resetForm = () => {
        setId("")
        setHardwareId("")
        setAddress("")
        setType("valve")
        setSelectedGroupIds([])
        setError(null)
    }

    const handleClose = () => {
        if (!loading) {
            resetForm()
            onClose()
        }
    }

    const toggleGroup = (groupId: number) => {
        setSelectedGroupIds((prev) =>
            prev.includes(groupId) ? prev.filter((id) => id !== groupId) : [...prev, groupId],
        )
    }

    if (!isOpen) return null

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setError(null)

        if (!id.trim()) {
            setError("ID je povinné.")
            return
        }

        try {
            setLoading(true)

            const payload = {
                id: id.trim(),
                hardware_id: hardwareId.trim() || null,
                address: address.trim() || null,
                type,
                groups: selectedGroupIds.length > 0 ? selectedGroupIds : undefined,
            }

            const created = await createDevice(payload)
            onCreated(created)
            resetForm()
            onClose()
        } catch (e) {
            console.error("Failed to create device", e)
            setError("Nepodarilo sa vytvoriť device.")
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="fixed inset-0 bg-black/20 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-lg max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-lg">
                <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
                    <h2 className="text-lg font-semibold text-gray-900">Add Device</h2>
                    <button onClick={handleClose} className="text-gray-400 hover:text-gray-600">
                        <X size={20} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-4">
                    {error && (
                        <div className="rounded-md bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                            {error}
                        </div>
                    )}

                    <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">
                            Device ID <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            value={id}
                            onChange={(e) => setId(e.target.value)}
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                            placeholder="napr. valve-003"
                        />
                        <p className="mt-1 text-[11px] text-gray-500">
                            Toto je primárny kľúč v databáze (napr. <code>valve-001</code>).
                        </p>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Hardware ID</label>
                        <input
                            type="text"
                            value={hardwareId}
                            onChange={(e) => setHardwareId(e.target.value)}
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                            placeholder="napr. HW-VALVE-003"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">IP Address</label>
                        <input
                            type="text"
                            value={address}
                            onChange={(e) => setAddress(e.target.value)}
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                            placeholder="napr. 192.168.0.12"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Type</label>
                        <select
                            value={type}
                            onChange={(e) => setType(e.target.value as any)}
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 bg-white"
                        >
                            <option value="valve">Valve</option>
                            <option value="bulb">Bulb</option>
                            <option value="door">Door</option>
                            <option value="sensor">Sensor</option>
                            <option value="other">Other</option>
                        </select>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Groups</label>
                        <div className="mt-1 border border-gray-200 rounded-lg p-2 max-h-40 overflow-y-auto">
                            {deviceGroups.length === 0 ? (
                                <p className="text-xs text-gray-400">Žiadne skupiny ešte neexistujú.</p>
                            ) : (
                                deviceGroups.map((g) => (
                                    <label key={g.id} className="flex items-center gap-2 text-xs text-gray-700 py-0.5">
                                        <input
                                            type="checkbox"
                                            checked={selectedGroupIds.includes(g.id)}
                                            onChange={() => toggleGroup(g.id)}
                                            className="rounded border-gray-300 text-green-600 focus:ring-green-500"
                                        />
                                        <span>{g.name}</span>
                                        <span className="text-[11px] text-gray-400">#{g.id}</span>
                                    </label>
                                ))
                            )}
                        </div>
                        <p className="mt-1 text-[11px] text-gray-500">Vyber jednu alebo viac skupín.</p>
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                        <button
                            type="button"
                            onClick={handleClose}
                            className="px-4 py-2 text-sm rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50"
                            disabled={loading}
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="px-4 py-2 text-sm rounded-lg bg-green-600 text-white font-medium hover:bg-green-700 transition-colors disabled:opacity-70"
                            disabled={loading}
                        >
                            {loading ? "Saving..." : "Save Device"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    )
}

function EditDeviceModal({
                             isOpen,
                             onClose,
                             device,
                             onUpdated,
                             deviceGroups,
                         }: {
    isOpen: boolean
    onClose: () => void
    device: UiDevice | null
    onUpdated: (device: DjangoDevice) => void
    deviceGroups: DjangoDeviceGroup[]
}) {
    const [hardwareId, setHardwareId] = useState("")
    const [address, setAddress] = useState("")
    const [type, setType] = useState<"valve" | "bulb" | "door" | "sensor" | "other">("valve")
    const [selectedGroupIds, setSelectedGroupIds] = useState<number[]>([])
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        if (device) {
            setHardwareId(device.hardware_id ?? "")
            setAddress(device.address ?? "")
            setType(device.type as any)
            const groups = (device as any).groups as number[] | undefined
            setSelectedGroupIds(groups && groups.length ? groups : [])
            setError(null)
        }
    }, [device, isOpen])

    if (!isOpen || !device) return null

    const handleClose = () => {
        if (!loading) {
            onClose()
        }
    }

    const toggleGroup = (groupId: number) => {
        setSelectedGroupIds((prev) =>
            prev.includes(groupId) ? prev.filter((id) => id !== groupId) : [...prev, groupId],
        )
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setError(null)

        try {
            setLoading(true)

            const payload = {
                hardware_id: hardwareId.trim() || null,
                address: address.trim() || null,
                type,
                groups: selectedGroupIds,
            }

            const updated = await updateDevice(device.id, payload)
            onUpdated(updated)
            onClose()
        } catch (e) {
            console.error("Failed to update device", e)
            setError("Nepodarilo sa upraviť device.")
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="fixed inset-0 bg-black/20 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-lg max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-lg">
                <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
                    <h2 className="text-lg font-semibold text-gray-900">Edit Device</h2>
                    <button onClick={handleClose} className="text-gray-400 hover:text-gray-600">
                        <X size={20} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-4">
                    {error && (
                        <div className="rounded-md bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                            {error}
                        </div>
                    )}

                    <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Device ID</label>
                        <input
                            type="text"
                            value={device.id}
                            disabled
                            className="w-full border border-gray-200 bg-gray-50 rounded-lg px-3 py-2 text-sm text-gray-500 cursor-not-allowed"
                        />
                        <p className="mt-1 text-[11px] text-gray-500">Primárny kľúč nie je možné meniť.</p>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Hardware ID</label>
                        <input
                            type="text"
                            value={hardwareId}
                            onChange={(e) => setHardwareId(e.target.value)}
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">IP Address</label>
                        <input
                            type="text"
                            value={address}
                            onChange={(e) => setAddress(e.target.value)}
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Type</label>
                        <select
                            value={type}
                            onChange={(e) => setType(e.target.value as any)}
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 bg-white"
                        >
                            <option value="valve">Valve</option>
                            <option value="bulb">Bulb</option>
                            <option value="door">Door</option>
                            <option value="sensor">Sensor</option>
                            <option value="other">Other</option>
                        </select>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Groups</label>
                        <div className="mt-1 border border-gray-200 rounded-lg p-2 max-h-40 overflow-y-auto">
                            {deviceGroups.length === 0 ? (
                                <p className="text-xs text-gray-400">Žiadne skupiny ešte neexistujú.</p>
                            ) : (
                                deviceGroups.map((g) => (
                                    <label key={g.id} className="flex items-center gap-2 text-xs text-gray-700 py-0.5">
                                        <input
                                            type="checkbox"
                                            checked={selectedGroupIds.includes(g.id)}
                                            onChange={() => toggleGroup(g.id)}
                                            className="rounded border-gray-300 text-green-600 focus:ring-green-500"
                                        />
                                        <span>{g.name}</span>
                                        <span className="text-[11px] text-gray-400">#{g.id}</span>
                                    </label>
                                ))
                            )}
                        </div>
                        <p className="mt-1 text-[11px] text-gray-500">Vyber jednu alebo viac skupín.</p>
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                        <button
                            type="button"
                            onClick={handleClose}
                            className="px-4 py-2 text-sm rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50"
                            disabled={loading}
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="px-4 py-2 text-sm rounded-lg bg-green-600 text-white font-medium hover:bg-green-700 transition-colors disabled:opacity-70"
                            disabled={loading}
                        >
                            {loading ? "Saving..." : "Save Changes"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    )
}

export default function DevicesPage() {
    const [sidebarOpen, setSidebarOpen] = useState(true)
    const [searchText, setSearchText] = useState("")
    const [selectedDevice, setSelectedDevice] = useState<UiDevice | null>(null)
    const [isLogsModalOpen, setIsLogsModalOpen] = useState(false)
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
    const [isEditModalOpen, setIsEditModalOpen] = useState(false)
    const [editingDevice, setEditingDevice] = useState<UiDevice | null>(null)

    const [devices, setDevices] = useState<UiDevice[]>([])
    const [deviceGroups, setDeviceGroups] = useState<DjangoDeviceGroup[]>([])

    const handleDelete = async (device: UiDevice) => {
        const label = device.hardware_id || device.id

        if (!window.confirm(`Naozaj chceš zmazať device "${label}"?`)) {
            return
        }

        try {
            await deleteDevice(device.id)
            setDevices((prev) => prev.filter((d) => d.id !== device.id))
        } catch (e) {
            console.error("Failed to delete device", e)
            alert("Nepodarilo sa zmazať device. Pozri konzolu pre detaily.")
        }
    }

    useEffect(() => {
        const loadDevicesAndGroups = async () => {
            try {
                const [groupsData, devicesData] = await Promise.all([getDeviceGroups(), getDevices()])

                setDeviceGroups(groupsData)

                const groupMap: Record<number, string> = {}
                groupsData.forEach((g) => {
                    groupMap[g.id] = g.name
                })

                const mapped: UiDevice[] = devicesData.map((d: DjangoDevice) => mapDjangoDeviceToUi(d, groupMap))

                setDevices(mapped)
            } catch (e) {
                console.error("Failed to load devices or device groups from backend.", e)
            }
        }

        loadDevicesAndGroups()
    }, [])

    const buildGroupMap = (): Record<number, string> => {
        const map: Record<number, string> = {}
        deviceGroups.forEach((g) => {
            map[g.id] = g.name
        })
        return map
    }

    const filteredDevices = devices.filter(
        (device) =>
            (device.hardware_id ?? "").toLowerCase().includes(searchText.toLowerCase()) ||
            (device.address ?? "").includes(searchText),
    )

    return (
        <div className="flex h-screen bg-gray-50">
            <SidebarNav isOpen={sidebarOpen} activeTab="devices" />

            <div className="flex-1 flex flex-col overflow-hidden">
                <div className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <button onClick={() => setSidebarOpen(!sidebarOpen)} className="text-gray-600 hover:text-gray-900">
                            {sidebarOpen ? <X size={24} /> : <Menu size={24} />}
                        </button>
                        <div>
                            <h1 className="text-2xl font-bold text-gray-900">Devices</h1>
                            <p className="text-sm text-gray-500">Manage all connected devices</p>
                        </div>
                    </div>
                    <button
                        className="px-4 py-2 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 transition-colors flex items-center gap-2"
                        onClick={() => setIsCreateModalOpen(true)}
                    >
                        <Plus size={18} />
                        Add Device
                    </button>
                </div>

                <div className="flex-1 overflow-auto">
                    <div className="p-6">
                        <div className="bg-white rounded-lg border border-gray-200 shadow-sm">
                            <div className="p-6 border-b border-gray-200">
                                <div className="flex gap-3">
                                    <div className="flex-1 relative">
                                        <Search size={18} className="absolute left-3 top-3 text-gray-400" />
                                        <input
                                            type="text"
                                            placeholder="Search devices…"
                                            value={searchText}
                                            onChange={(e) => setSearchText(e.target.value)}
                                            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-gray-50 border-b border-gray-200">
                                    <tr>
                                        <th className="px-6 py-3 text-left font-semibold text-gray-700">Hardware ID</th>
                                        <th className="px-6 py-3 text-left font-semibold text-gray-700">IP Address</th>
                                        <th className="px-6 py-3 text-left font-semibold text-gray-700">Type</th>
                                        <th className="px-6 py-3 text-left font-semibold text-gray-700">Group</th>
                                        {/* <th className="px-6 py-3 text-left font-semibold text-gray-700">Status</th> */}
                                        <th className="px-6 py-3 text-left font-semibold text-gray-700">Created</th>
                                        <th className="px-6 py-3 text-left font-semibold text-gray-700">Actions</th>
                                    </tr>
                                    </thead>
                                    <tbody>
                                    {filteredDevices.map((device) => (
                                        <tr
                                            key={device.id}
                                            className="border-b border-gray-200 hover:bg-gray-50 transition-colors"
                                        >
                                            <td className="px-6 py-4 font-medium text-gray-900">{device.hardware_id}</td>
                                            <td className="px-6 py-4 text-gray-600 font-mono text-xs">{device.address}</td>
                                            <td className="px-6 py-4 text-gray-600 capitalize">{device.type}</td>
                                            <td className="px-6 py-4 text-gray-600">{device.group}</td>
                                            {/*
                        <td className="px-6 py-4">
                          <span
                            className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${getStatusColor(
                              device.status ?? "ok",
                            )}`}
                          >
                            {(device.status ?? "ok").toUpperCase()}
                          </span>
                        </td>
                        */}
                                            <td className="px-6 py-4 text-gray-600">
                                                {device.created_at ? new Date(device.created_at).toLocaleString() : "—"}
                                            </td>
                                            <td className="px-6 py-4 flex gap-2">
                                                <button
                                                    onClick={() => {
                                                        setSelectedDevice(device)
                                                        setIsLogsModalOpen(true)
                                                    }}
                                                    className="p-2 hover:bg-purple-100 rounded-lg transition-colors text-purple-600"
                                                    title="View device logs"
                                                >
                                                    <FileText size={16} />
                                                </button>

                                                <button
                                                    onClick={() => {
                                                        setEditingDevice(device)
                                                        setIsEditModalOpen(true)
                                                    }}
                                                    className="p-2 hover:bg-gray-200 rounded-lg transition-colors text-gray-600"
                                                    title="Edit device"
                                                >
                                                    <Edit2 size={16} />
                                                </button>
                                                <button
                                                    onClick={() => handleDelete(device)}
                                                    className="p-2 hover:bg-red-100 rounded-lg transition-colors text-red-600"
                                                    title="Delete device"
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                    {filteredDevices.length === 0 && (
                                        <tr>
                                            <td
                                                colSpan={6}
                                                className="px-6 py-8 text-center text-gray-500"
                                            >
                                                No devices found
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

            {selectedDevice && (
                <DeviceLogsModal
                    device={selectedDevice}
                    isOpen={isLogsModalOpen}
                    onClose={() => {
                        setIsLogsModalOpen(false)
                        setSelectedDevice(null)
                    }}
                />
            )}

            <CreateDeviceModal
                isOpen={isCreateModalOpen}
                onClose={() => setIsCreateModalOpen(false)}
                deviceGroups={deviceGroups}
                onCreated={(deviceFromBackend) => {
                    const groupMap = buildGroupMap()
                    const ui = mapDjangoDeviceToUi(deviceFromBackend, groupMap)
                    setDevices((prev) => [...prev, ui])
                }}
            />

            <EditDeviceModal
                isOpen={isEditModalOpen}
                device={editingDevice}
                deviceGroups={deviceGroups}
                onClose={() => {
                    setIsEditModalOpen(false)
                    setEditingDevice(null)
                }}
                onUpdated={(updatedFromBackend) => {
                    const groupMap = buildGroupMap()
                    const ui = mapDjangoDeviceToUi(updatedFromBackend, groupMap)
                    setDevices((prev) => prev.map((d) => (d.id === ui.id ? ui : d)))
                }}
            />
        </div>
    )
}
