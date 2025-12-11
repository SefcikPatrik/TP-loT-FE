"use client"

import { useState, useMemo, useEffect } from "react"
import { Menu, X, Search, RefreshCw } from "lucide-react"
import { SidebarNav } from "@/components/sidebar-nav"
import { DjangoDevice, DjangoDeviceGroup, getDevices, getDeviceGroups } from "@/lib/api/api"

type DeviceGroupStatus = {
    overall: "ok" | "warning" | "error"
    last_updated: string
    pressure?: number
    flow_rate?: number
    temperature?: number
    uptime_hours?: number
    [key: string]: unknown
}

type DeviceTypeFilter = "all" | "valve" | "bulb" | "door" | "sensor" | "other"

type UiDeviceGroup = DjangoDeviceGroup & {
    devices: DjangoDevice[]
    // status?: DeviceGroupStatus
    // currentPreset?: string
}

export default function DeviceGroupsPage() {
    const [sidebarOpen, setSidebarOpen] = useState(true)
    const [searchText, setSearchText] = useState("")
    const [deviceTypeFilter, setDeviceTypeFilter] = useState<DeviceTypeFilter>("all")

    const [jsonModalOpen, setJsonModalOpen] = useState(false)

    const [deviceGroups, setDeviceGroups] = useState<UiDeviceGroup[]>([])
    const [devices, setDevices] = useState<DjangoDevice[]>([])

    const [selectedGroupId, setSelectedGroupId] = useState<number | null>(null)
    const [selectedGroup, setSelectedGroup] = useState<UiDeviceGroup | null>(null)

    // const [statusFilter, setStatusFilter] = useState<"all" | "ok" | "warning" | "error">("all")

    const loadData = async () => {
        try {
            const [groupsData, devicesData] = await Promise.all([getDeviceGroups(), getDevices()])

            setDevices(devicesData)

            const groupsWithDevices: UiDeviceGroup[] = groupsData.map((g: DjangoDeviceGroup) => {
                const groupDevices = devicesData.filter((d) => {
                    const groupIds = (d as any).groups as number[] | undefined
                    return Array.isArray(groupIds) && groupIds.includes(g.id)
                })

                return {
                    ...g,
                    devices: groupDevices,
                    // status: undefined,
                    // currentPreset: undefined,
                }
            })

            setDeviceGroups(groupsWithDevices)

            if (groupsWithDevices.length > 0) {
                setSelectedGroupId(groupsWithDevices[0].id)
                setSelectedGroup(groupsWithDevices[0])
            } else {
                setSelectedGroupId(null)
                setSelectedGroup(null)
            }
        } catch (e) {
            console.error("Failed to load device groups or devices from backend.", e)
        }
    }

    useEffect(() => {
        void loadData()
    }, [])

    const filteredGroups = useMemo(() => {
        return deviceGroups.filter((group) => {
            const matchesSearch = group.name.toLowerCase().includes(searchText.toLowerCase())

            let matchesDeviceType = true
            if (deviceTypeFilter !== "all") {
                matchesDeviceType = group.devices.some((device) => device.type === deviceTypeFilter)
            }

            // const matchesStatus =
            //   statusFilter === "all" || group.status?.overall === statusFilter

            return matchesSearch && matchesDeviceType
        })
    }, [deviceGroups, searchText, deviceTypeFilter])

    const totalDevices = devices.length
    const deviceGroupsCount = deviceGroups.length
    // devicesInError – až keď bude status v backende
    // const devicesInError = deviceGroups.filter((g) => g.status?.overall === "error").length

    // const getStatusColor = (status: DeviceGroupStatus["overall"] | string) => {
    //   switch (status) {
    //     case "ok":
    //       return "bg-green-100 text-green-800"
    //     case "warning":
    //       return "bg-amber-100 text-amber-800"
    //     case "error":
    //       return "bg-red-100 text-red-800"
    //     default:
    //       return "bg-gray-100 text-gray-800"
    //   }
    // }

    const handleSelectGroup = (group: UiDeviceGroup) => {
        setSelectedGroupId(group.id)
        setSelectedGroup(group)
    }

    const handleRefresh = () => {
        void loadData()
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
                            {/* Tretia karta*/}
                            {/*
              <div className="bg-white rounded-lg p-4 md:p-6 border border-gray-200 shadow-sm">
                <div className="text-xs md:text-sm font-medium text-gray-600">Devices in error</div>
                <div className="text-3xl md:text-4xl font-bold text-red-600 mt-2">{devicesInError}</div>
              </div>
              */}
                        </div>

                        {/* Two column layout */}
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            {/* Left column - Group details */}
                            <div className="lg:col-span-2">
                                {selectedGroup && (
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
                                                    <RefreshCw size={18} className="text-gray-600" />
                                                </button>
                                            </div>

                                            {/* Status badge + preset select – zatiaľ nemáme status ani presety v BE */}
                                            {/*
                      <div className="flex flex-wrap items-center gap-2 mb-3">
                        <span
                          className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${getStatusColor(
                            selectedGroup.status?.overall ?? "ok",
                          )}`}
                        >
                          {(selectedGroup.status?.overall ?? "ok").toUpperCase()}
                        </span>
                        ...
                      </div>
                      */}

                                            <p className="text-xs md:text-sm text-gray-600">
                                                This device group manages irrigation across the main sector with real-time monitoring and
                                                automated controls.
                                            </p>
                                        </div>

                                        <div className="p-4 md:p-6 flex-1 overflow-auto space-y-6">
                                            {/* Key metrics – zatiaľ nemáme z backendu */}
                                            {/*
                      <div>
                        <h4 className="font-semibold text-gray-900 mb-3 text-sm md:text-base">Key Metrics</h4>
                        ...
                      </div>
                      */}

                                            {/* Devices in this group */}
                                            <div>
                                                <h4 className="font-semibold text-gray-900 mb-3 text-sm md:text-base">
                                                    Devices in this group
                                                </h4>
                                                {selectedGroup.devices.length === 0 ? (
                                                    <p className="text-xs text-gray-500">This group has no devices yet.</p>
                                                ) : (
                                                    <div className="space-y-2">
                                                        {selectedGroup.devices.map((device) => (
                                                            <div
                                                                key={device.id}
                                                                className="border border-gray-200 rounded-lg p-3 text-xs md:text-sm"
                                                            >
                                                                <div className="flex justify-between mb-1 gap-2">
                                  <span className="font-medium text-gray-900">
                                    {device.hardware_id ?? device.id}
                                  </span>
                                                                    <span className="text-gray-500">{device.type}</span>
                                                                </div>
                                                                <div className="text-gray-600 break-all">
                                                                    {device.address ?? "No address"}
                                                                </div>
                                                                <div className="text-gray-500 text-xs mt-1">
                                                                    {device.updated_at
                                                                        ? new Date(device.updated_at).toLocaleString()
                                                                        : "—"}
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>

                                            {/* Group JSON (raw data) */}
                                            <div>
                                                <div className="flex items-center justify-between mb-3">
                                                    <h4 className="font-semibold text-gray-900 text-sm md:text-base">Group JSON</h4>
                                                    <button
                                                        onClick={() => setJsonModalOpen(true)}
                                                        className="text-xs md:text-sm px-3 py-1 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-100"
                                                    >
                                                        Open raw JSON
                                                    </button>
                                                </div>
                                                <p className="text-xs text-gray-500">
                                                    View raw data for this group – ID, name and the list of devices assigned to it.
                                                </p>
                                            </div>

                                            {/* Recent events – zatiaľ mock, tak vypínam */}
                                            {/*
                      <div>
                        <h4 className="font-semibold text-gray-900 mb-3 text-sm md:text-base">Recent events</h4>
                        ...
                      </div>
                      */}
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

                                        {/* Status filter – zatiaľ bez dát z BE */}
                                        {/*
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
                    */}

                                        <select
                                            value={deviceTypeFilter}
                                            onChange={(e) =>
                                                setDeviceTypeFilter(
                                                    e.target.value as DeviceTypeFilter,
                                                )
                                            }
                                            className="px-3 py-2 border border-gray-300 rounded-lg text-xs md:text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                                        >
                                            <option value="all">All types</option>
                                            <option value="valve">Valves</option>
                                            <option value="bulb">Bulbs</option>
                                            <option value="door">Doors</option>
                                            <option value="sensor">Sensors</option>
                                            <option value="other">Other</option>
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
                                            {/* Status stĺpec – vypnutý, kým nemáme status v BE */}
                                            {/* <th className="px-4 md:px-6 py-3 text-left font-semibold text-gray-700">Status</th> */}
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
                                                {/*
                          <td className="px-4 md:px-6 py-4">
                            <span
                              className={`inline-block px-2 md:px-3 py-1 rounded-full text-xs font-semibold ${getStatusColor(
                                group.status?.overall ?? "ok",
                              )}`}
                            >
                              {group.status
                                ? group.status.overall.charAt(0).toUpperCase() + group.status.overall.slice(1)
                                : "OK"}
                            </span>
                          </td>
                          */}
                                            </tr>
                                        ))}
                                        {filteredGroups.length === 0 && (
                                            <tr>
                                                <td
                                                    colSpan={2}
                                                    className="px-4 md:px-6 py-6 text-center text-gray-500"
                                                >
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

            {/* JSON Modal – zobrazí raw data vybratej skupiny (id, name, devices) */}
            {jsonModalOpen && selectedGroup && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[80vh] overflow-auto">
                        <div className="p-4 md:p-6 border-b border-gray-200 flex items-center justify-between sticky top-0 bg-white">
                            <h3 className="text-base md:text-lg font-bold text-gray-900 break-words">
                                {selectedGroup.name}
                            </h3>
                            <button
                                onClick={() => setJsonModalOpen(false)}
                                className="text-gray-500 hover:text-gray-700 flex-shrink-0"
                            >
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

