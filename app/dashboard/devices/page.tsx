"use client"

import { useEffect, useMemo, useState } from "react"
import { Menu, X, Search, Plus } from "lucide-react"
import { SidebarNav } from "@/components/sidebar-nav"
import { deleteDevice, DjangoDevice, DjangoDeviceGroup, getDevices, getDeviceGroups } from "@/lib/api/api"
import { DeviceLogsModal } from "./_components/DeviceLogsModal"
import { EditDeviceModal } from "./_components/EditDeviceModal"
import { UiDevice, buildGroupMap, mapDjangoDeviceToUi } from "./_lib/device-ui"
import {CreateDeviceModal} from "@/app/dashboard/devices/_components/CreateDeviceModal";
import {DevicesTable} from "@/app/dashboard/devices/_components/DevicesTable";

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

    useEffect(() => {
        const loadDevicesAndGroups = async () => {
            try {
                const [groupsData, devicesData] = await Promise.all([getDeviceGroups(), getDevices()])

                setDeviceGroups(groupsData)

                const groupMap = buildGroupMap(groupsData)
                const mapped: UiDevice[] = (devicesData as DjangoDevice[]).map((d) => mapDjangoDeviceToUi(d, groupMap))
                setDevices(mapped)
            } catch (e) {
                console.error("Failed to load devices or device groups from backend.", e)
            }
        }

        loadDevicesAndGroups()
    }, [])

    const groupMap = useMemo(() => buildGroupMap(deviceGroups), [deviceGroups])

    const filteredDevices = useMemo(() => {
        const q = searchText.toLowerCase()
        return devices.filter(
            (d) =>
                (d.hardware_id ?? "").toLowerCase().includes(q) ||
                (d.address ?? "").toLowerCase().includes(q) ||
                (d.id ?? "").toLowerCase().includes(q),
        )
    }, [devices, searchText])

    const handleDelete = async (device: UiDevice) => {
        const label = device.hardware_id || device.id
        if (!window.confirm(`Naozaj chceš zmazať device "${label}"?`)) return

        try {
            await deleteDevice(device.id)
            setDevices((prev) => prev.filter((d) => d.id !== device.id))
        } catch (e) {
            console.error("Failed to delete device", e)
            alert("Nepodarilo sa zmazať device. Pozri konzolu pre detaily.")
        }
    }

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

                            <DevicesTable
                                devices={filteredDevices}
                                onOpenLogs={(d) => {
                                    setSelectedDevice(d)
                                    setIsLogsModalOpen(true)
                                }}
                                onEdit={(d) => {
                                    setEditingDevice(d)
                                    setIsEditModalOpen(true)
                                }}
                                onDelete={handleDelete}
                            />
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
                onCreated={(created) => {
                    const ui = mapDjangoDeviceToUi(created, groupMap)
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
                onUpdated={(updated) => {
                    const ui = mapDjangoDeviceToUi(updated, groupMap)
                    setDevices((prev) => prev.map((d) => (d.id === ui.id ? ui : d)))
                }}
            />
        </div>
    )
}
