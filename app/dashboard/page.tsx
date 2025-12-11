"use client"

import { useState, useMemo } from "react"
import { Menu, X, Search, RefreshCw, ChevronDown } from "lucide-react"
import { SidebarNav } from "@/components/sidebar-nav"

// Typ pre status skupiny zariadení
type DeviceGroupStatus = {
  overall: "ok" | "warning" | "error"
  last_updated: string
  pressure?: number
  flow_rate?: number
  temperature?: number
  uptime_hours?: number
  [key: string]: unknown
}

type Preset = {
  id: string
  name: string
  season: string
  pressure: number
  flow_rate: number
  temperature: number
}

// Mock data types
type Device = {
  id: string
  hardware_id: string
  address: string
  type: "valve" | "pump" | "sensor" | "servo" | "light"
  created_at: string
  updated_at: string
}

type DeviceGroup = {
  id: number
  name: string
  status: DeviceGroupStatus
  devices: Device[]
  currentPreset?: string
}

const mockPresets: Preset[] = [
  {
    id: "spring",
    name: "Spring",
    season: "Spring (Mar-May)",
    pressure: 40,
    flow_rate: 10,
    temperature: 20,
  },
  {
    id: "summer",
    name: "Summer",
    season: "Summer (Jun-Aug)",
    pressure: 50,
    flow_rate: 15,
    temperature: 28,
  },
  {
    id: "fall",
    name: "Fall",
    season: "Fall (Sep-Nov)",
    pressure: 42,
    flow_rate: 11,
    temperature: 18,
  },
  {
    id: "winter",
    name: "Winter",
    season: "Winter (Dec-Feb)",
    pressure: 35,
    flow_rate: 8,
    temperature: 12,
  },
]

// Mock data
const mockDevices: Device[] = [
  {
    id: "1",
    hardware_id: "HW-001",
    address: "192.168.1.10",
    type: "pump",
    created_at: "2024-01-15",
    updated_at: "2025-01-09T14:30:00Z",
  },
  {
    id: "2",
    hardware_id: "HW-002",
    address: "192.168.1.11",
    type: "valve",
    created_at: "2024-01-15",
    updated_at: "2025-01-09T13:45:00Z",
  },
  {
    id: "3",
    hardware_id: "HW-003",
    address: "192.168.1.12",
    type: "sensor",
    created_at: "2024-01-20",
    updated_at: "2025-01-09T14:00:00Z",
  },
  {
    id: "4",
    hardware_id: "HW-004",
    address: "192.168.1.13",
    type: "servo",
    created_at: "2024-01-22",
    updated_at: "2025-01-08T10:20:00Z",
  },
  {
    id: "5",
    hardware_id: "HW-005",
    address: "192.168.1.14",
    type: "light",
    created_at: "2024-02-01",
    updated_at: "2025-01-07T09:15:00Z",
  },
]

const mockDeviceGroups: DeviceGroup[] = [
  {
    id: 1,
    name: "Main Irrigation Zone",
    status: {
      overall: "ok",
      last_updated: "2025-01-09T14:30:00Z",
      pressure: 45.2,
      flow_rate: 12.5,
      temperature: 22.3,
      uptime_hours: 720,
    },
    devices: mockDevices.slice(0, 3),
    currentPreset: "spring",
  },
  {
    id: 2,
    name: "Secondary Sprinklers",
    status: {
      overall: "warning",
      last_updated: "2025-01-09T13:45:00Z",
      pressure: 38.5,
      flow_rate: 8.2,
      temperature: 24.1,
      uptime_hours: 680,
    },
    devices: mockDevices.slice(2, 4),
    currentPreset: "summer",
  },
  {
    id: 3,
    name: "Greenhouse Control",
    status: {
      overall: "error",
      last_updated: "2025-01-08T10:20:00Z",
      pressure: 0,
      flow_rate: 0,
      temperature: 18.5,
      uptime_hours: 120,
    },
    devices: [mockDevices[4]],
    currentPreset: "fall",
  },
]

const navigationItems = [
  { id: "overview", label: "Overview", icon: "📊" },
  { id: "groups", label: "Device Groups", icon: "👥", href: "/dashboard" },
  { id: "devices", label: "Devices", icon: "🔌", href: "/dashboard/devices" },
  { id: "automation", label: "Automation", icon: "⚙️" },
  { id: "logs", label: "Logs", icon: "📝", href: "/dashboard/logs" },
  { id: "settings", label: "Settings", icon: "⚡", href: "/dashboard/settings" },
  { id: "profile", label: "Profile", icon: "👤", href: "/dashboard/profile" },
]

// Mock events data
const mockEvents = [
  { timestamp: "2025-01-09T14:28:00Z", level: "info", message: "Pressure reading: 45.2 bar" },
  { timestamp: "2025-01-09T14:20:00Z", level: "warning", message: "Flow rate below expected threshold" },
  { timestamp: "2025-01-09T14:10:00Z", level: "info", message: "Pump cycle completed successfully" },
  { timestamp: "2025-01-09T13:55:00Z", level: "error", message: "Temperature sensor malfunction detected" },
  { timestamp: "2025-01-09T13:40:00Z", level: "info", message: "Group resumed after maintenance" },
]

export default function DashboardPage() {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [selectedGroupId, setSelectedGroupId] = useState<number | null>(mockDeviceGroups[0].id)
  const [searchText, setSearchText] = useState("")
  const [statusFilter, setStatusFilter] = useState<"all" | "ok" | "warning" | "error">("all")
  const [deviceTypeFilter, setDeviceTypeFilter] = useState<"all" | "valve" | "pump" | "sensor" | "servo" | "light">(
    "all",
  )
  const [jsonModalOpen, setJsonModalOpen] = useState(false)
  const [selectedGroup, setSelectedGroup] = useState<DeviceGroup | null>(mockDeviceGroups[0])
  const [groupPresets, setGroupPresets] = useState<Record<number, string>>(
    mockDeviceGroups.reduce((acc, group) => ({ ...acc, [group.id]: group.currentPreset || "spring" }), {}),
  )

  const filteredGroups = useMemo(() => {
    return mockDeviceGroups.filter((group) => {
      const matchesSearch = group.name.toLowerCase().includes(searchText.toLowerCase())
      const matchesStatus = statusFilter === "all" || group.status.overall === statusFilter

      let matchesDeviceType = true
      if (deviceTypeFilter !== "all") {
        matchesDeviceType = group.devices.some((device) => device.type === deviceTypeFilter)
      }

      return matchesSearch && matchesStatus && matchesDeviceType
    })
  }, [searchText, statusFilter, deviceTypeFilter])

  const totalDevices = mockDevices.length
  const deviceGroupsCount = mockDeviceGroups.length
  const devicesInError = mockDeviceGroups.filter((g) => g.status.overall === "error").length

  const getStatusColor = (status: DeviceGroupStatus["overall"] | string) => {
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

  const getStatusBgColor = (status: DeviceGroupStatus["overall"] | string) => {
    switch (status) {
      case "ok":
        return "bg-green-50 border-green-200"
      case "warning":
        return "bg-amber-50 border-amber-200"
      case "error":
        return "bg-red-50 border-red-200"
      default:
        return "bg-gray-50 border-gray-200"
    }
  }

  const formatMetric = (value: unknown) => {
    if (typeof value === "number") {
      return value.toFixed(1)
    }
    return value
  }

  const handleSelectGroup = (group: DeviceGroup) => {
    setSelectedGroupId(group.id)
    setSelectedGroup(group)
  }

  const handlePresetChange = (groupId: number, presetId: string) => {
    setGroupPresets((prev) => ({ ...prev, [groupId]: presetId }))
    const preset = mockPresets.find((p) => p.id === presetId)
    console.log(`[v0] Applied preset "${preset?.name}" to group ${groupId}`)
  }

  const handleRefresh = () => {
    console.log("[v0] Refreshing group data...")
    // Will be connected to API later
  }

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <SidebarNav isOpen={sidebarOpen} activeTab="groups" />

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top header */}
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
          <div className="text-right hidden sm:block">
            <div className="font-semibold text-gray-900">John Smith</div>
            <div className="text-sm text-gray-500">john@vivahyd.com</div>
          </div>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-auto">
          <div className="p-4 md:p-6 space-y-6">
            {/* Summary cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white rounded-lg p-4 md:p-6 border border-gray-200 shadow-sm">
                <div className="text-xs md:text-sm font-medium text-gray-600">Total devices</div>
                <div className="text-3xl md:text-4xl font-bold text-green-600 mt-2">{totalDevices}</div>
              </div>
              <div className="bg-white rounded-lg p-4 md:p-6 border border-gray-200 shadow-sm">
                <div className="text-xs md:text-sm font-medium text-gray-600">Device groups</div>
                <div className="text-3xl md:text-4xl font-bold text-blue-600 mt-2">{deviceGroupsCount}</div>
              </div>
              <div className="bg-white rounded-lg p-4 md:p-6 border border-gray-200 shadow-sm">
                <div className="text-xs md:text-sm font-medium text-gray-600">Devices in error</div>
                <div className="text-3xl md:text-4xl font-bold text-red-600 mt-2">{devicesInError}</div>
              </div>
            </div>

            {/* Two column layout */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left column - Group details */}
              <div className="lg:col-span-2">
                {selectedGroup && (
                  <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden flex flex-col h-full">
                    <div
                      className={`p-4 md:p-6 border-b border-gray-200 ${getStatusBgColor(
                        selectedGroup.status.overall,
                      )}`}
                    >
                      <div className="flex items-start justify-between mb-2 gap-2">
                        <h3 className="text-lg font-bold text-gray-900 flex-1 break-words">{selectedGroup.name}</h3>
                        <button
                          onClick={handleRefresh}
                          className="p-2 hover:bg-gray-200 rounded-lg transition-colors flex-shrink-0"
                          title="Refresh"
                        >
                          <RefreshCw size={18} className="text-gray-600" />
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 mb-3">
                        <span
                          className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${getStatusColor(
                            selectedGroup.status.overall,
                          )}`}
                        >
                          {selectedGroup.status.overall.toUpperCase()}
                        </span>
                        <div className="relative">
                          <select
                            value={groupPresets[selectedGroup.id] || "spring"}
                            onChange={(e) => handlePresetChange(selectedGroup.id, e.target.value)}
                            className="appearance-none px-3 py-1 pr-8 rounded-full text-xs font-semibold border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-green-500 cursor-pointer"
                          >
                            {mockPresets.map((preset) => (
                              <option key={preset.id} value={preset.id}>
                                {preset.season}
                              </option>
                            ))}
                          </select>
                          <ChevronDown
                            size={14}
                            className="absolute right-2 top-1.5 text-gray-600 pointer-events-none"
                          />
                        </div>
                      </div>
                      <p className="text-xs md:text-sm text-gray-600">
                        This device group manages irrigation across the main sector with real-time monitoring and
                        automated controls.
                      </p>
                    </div>

                    <div className="p-4 md:p-6 flex-1 overflow-auto space-y-6">
                      {/* Key metrics */}
                      <div>
                        <h4 className="font-semibold text-gray-900 mb-3 text-sm md:text-base">Key Metrics</h4>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="bg-blue-50 rounded-lg p-3 border border-blue-200">
                            <div className="text-xs text-gray-600 font-medium">Pressure</div>
                            <div className="text-lg font-bold text-blue-700 mt-1">
                              {formatMetric(selectedGroup.status.pressure)}{" "}
                              <span className="text-xs font-normal">bar</span>
                            </div>
                          </div>
                          <div className="bg-green-50 rounded-lg p-3 border border-green-200">
                            <div className="text-xs text-gray-600 font-medium">Flow Rate</div>
                            <div className="text-lg font-bold text-green-700 mt-1">
                              {formatMetric(selectedGroup.status.flow_rate)}{" "}
                              <span className="text-xs font-normal">l/min</span>
                            </div>
                          </div>
                          <div className="bg-orange-50 rounded-lg p-3 border border-orange-200">
                            <div className="text-xs text-gray-600 font-medium">Temperature</div>
                            <div className="text-lg font-bold text-orange-700 mt-1">
                              {formatMetric(selectedGroup.status.temperature)}{" "}
                              <span className="text-xs font-normal">°C</span>
                            </div>
                          </div>
                          <div className="bg-purple-50 rounded-lg p-3 border border-purple-200">
                            <div className="text-xs text-gray-600 font-medium">Uptime</div>
                            <div className="text-lg font-bold text-purple-700 mt-1">
                              {formatMetric(selectedGroup.status.uptime_hours)}{" "}
                              <span className="text-xs font-normal">h</span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Devices table */}
                      <div>
                        <h4 className="font-semibold text-gray-900 mb-3 text-sm md:text-base">Devices in this group</h4>
                        <div className="space-y-2">
                          {selectedGroup.devices.map((device) => (
                            <div key={device.id} className="border border-gray-200 rounded-lg p-3 text-xs md:text-sm">
                              <div className="flex justify-between mb-1 gap-2">
                                <span className="font-medium text-gray-900">{device.hardware_id}</span>
                                <span className="text-gray-500">{device.type}</span>
                              </div>
                              <div className="text-gray-600 break-all">{device.address}</div>
                              <div className="text-gray-500 text-xs mt-1">
                                {new Date(device.updated_at).toLocaleString()}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Status JSON */}
                      <div>
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="font-semibold text-gray-900 text-sm md:text-base">Status JSON</h4>
                          <button
                            onClick={() => setJsonModalOpen(true)}
                            className="text-xs md:text-sm px-3 py-1 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-100"
                          >
                            Open raw JSON
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          {Object.entries(selectedGroup.status)
                            .filter(([key]) => key !== "overall" && key !== "last_updated")
                            .map(([key, value]) => (
                              <div key={key} className="bg-gray-50 rounded-lg p-2 text-xs border border-gray-200">
                                <div className="font-medium text-gray-700">{key}</div>
                                <div className="text-gray-600 break-all">
                                  {typeof value === "object" ? "[object]" : String(value)}
                                </div>
                              </div>
                            ))}
                        </div>
                      </div>

                      {/* Recent events */}
                      <div>
                        <h4 className="font-semibold text-gray-900 mb-3 text-sm md:text-base">Recent events</h4>
                        <div className="space-y-2 max-h-40 overflow-y-auto">
                          {mockEvents.map((event, idx) => (
                            <div key={idx} className="border border-gray-200 rounded-lg p-2 text-xs">
                              <div className="flex items-start gap-2">
                                <div
                                  className={`w-2 h-2 rounded-full mt-1 flex-shrink-0 ${
                                    event.level === "error"
                                      ? "bg-red-500"
                                      : event.level === "warning"
                                        ? "bg-amber-500"
                                        : "bg-blue-500"
                                  }`}
                                ></div>
                                <div className="flex-1 min-w-0">
                                  <div className="text-gray-700 font-medium break-words">{event.message}</div>
                                  <div className="text-gray-500 text-xs">
                                    {new Date(event.timestamp).toLocaleTimeString()}
                                  </div>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Right column - Device groups table */}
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
                      onChange={(e) => setStatusFilter(e.target.value as "all" | "ok" | "warning" | "error")}
                      className="px-3 py-2 border border-gray-300 rounded-lg text-xs md:text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                    >
                      <option value="all">All Status</option>
                      <option value="ok">OK</option>
                      <option value="warning">Warning</option>
                      <option value="error">Error</option>
                    </select>
                    <select
                      value={deviceTypeFilter}
                      onChange={(e) =>
                        setDeviceTypeFilter(e.target.value as "all" | "valve" | "pump" | "sensor" | "servo" | "light")
                      }
                      className="px-3 py-2 border border-gray-300 rounded-lg text-xs md:text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                    >
                      <option value="all">All types</option>
                      <option value="valve">Valves</option>
                      <option value="pump">Pumps</option>
                      <option value="sensor">Sensors</option>
                      <option value="servo">Servos</option>
                      <option value="light">Lights</option>
                    </select>
                  </div>
                </div>

                <div className="flex-1 overflow-x-auto">
                  <table className="w-full text-xs md:text-sm">
                    <thead className="bg-gray-50 border-b border-gray-200 sticky top-0">
                      <tr>
                        <th className="px-4 md:px-6 py-3 text-left font-semibold text-gray-700">Group name</th>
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
                          <td className="px-4 md:px-6 py-4 font-medium text-gray-900 break-words">{group.name}</td>
                          <td className="px-4 md:px-6 py-4 text-gray-600 hidden sm:table-cell">
                            {group.devices.length}
                          </td>
                          <td className="px-4 md:px-6 py-4">
                            <span
                              className={`inline-block px-2 md:px-3 py-1 rounded-full text-xs font-semibold ${getStatusColor(
                                group.status.overall,
                              )}`}
                            >
                              {group.status.overall.charAt(0).toUpperCase() + group.status.overall.slice(1)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* JSON Modal */}
      {jsonModalOpen && selectedGroup && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[80vh] overflow-auto">
            <div className="p-4 md:p-6 border-b border-gray-200 flex items-center justify-between sticky top-0 bg-white">
              <h3 className="text-base md:text-lg font-bold text-gray-900 break-words">{selectedGroup.name}</h3>
              <button
                onClick={() => setJsonModalOpen(false)}
                className="text-gray-500 hover:text-gray-700 flex-shrink-0"
              >
                <X size={20} />
              </button>
            </div>
            <div className="p-4 md:p-6">
              <pre className="bg-gray-50 p-4 rounded-lg overflow-x-auto text-xs md:text-sm font-mono text-gray-800 break-words">
                {JSON.stringify(selectedGroup.status, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
