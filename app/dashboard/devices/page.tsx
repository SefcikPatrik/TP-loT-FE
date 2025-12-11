"use client"

import { useState } from "react"
import { Menu, X, Search, Plus, Edit2, Trash2, ChevronDown, FileText } from "lucide-react"
import { SidebarNav } from "@/components/sidebar-nav"

const mockDevices = [
  {
    id: "1",
    hardware_id: "HW-001",
    address: "192.168.1.10",
    type: "pump",
    status: "ok",
    group: "Main Irrigation Zone",
    created_at: "2024-01-15",
    firmware_version: "v2.3.1",
    last_seen: "2025-01-09T14:35:00Z",
    uptime_hours: 8760,
    power_consumption: "45W",
    model: "AquaPump Pro 3000",
    serial_number: "SN-20240115-001",
  },
  {
    id: "2",
    hardware_id: "HW-002",
    address: "192.168.1.11",
    type: "valve",
    status: "ok",
    group: "Main Irrigation Zone",
    created_at: "2024-01-15",
    firmware_version: "v1.8.2",
    last_seen: "2025-01-09T14:33:00Z",
    uptime_hours: 8720,
    power_consumption: "8W",
    model: "VentureValve 2000",
    serial_number: "SN-20240115-002",
  },
  {
    id: "3",
    hardware_id: "HW-003",
    address: "192.168.1.12",
    type: "sensor",
    status: "warning",
    group: "Secondary Sprinklers",
    created_at: "2024-01-20",
    firmware_version: "v1.5.0",
    last_seen: "2025-01-09T14:28:00Z",
    uptime_hours: 8100,
    power_consumption: "2W",
    model: "PrecisionSensor X1",
    serial_number: "SN-20240120-003",
  },
  {
    id: "4",
    hardware_id: "HW-004",
    address: "192.168.1.13",
    type: "servo",
    status: "ok",
    group: "Greenhouse Control",
    created_at: "2024-01-22",
    firmware_version: "v2.0.5",
    last_seen: "2025-01-09T14:34:00Z",
    uptime_hours: 7920,
    power_consumption: "12W",
    model: "ServoControl 500",
    serial_number: "SN-20240122-004",
  },
  {
    id: "5",
    hardware_id: "HW-005",
    address: "192.168.1.14",
    type: "light",
    status: "error",
    group: "Greenhouse Control",
    created_at: "2024-02-01",
    firmware_version: "v1.2.1",
    last_seen: "2025-01-09T13:00:00Z",
    uptime_hours: 7200,
    power_consumption: "120W",
    model: "GrowLight LED Pro",
    serial_number: "SN-20240201-005",
  },
]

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

const getStatusColor = (status: string) => {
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

function DeviceDetailsModal({ device, isOpen, onClose }: { device: any; isOpen: boolean; onClose: () => void }) {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black/20 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg max-w-md w-full max-h-96 overflow-y-auto shadow-lg">
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">Device Details</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={20} />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <p className="text-xs text-gray-500 uppercase tracking-wide">Hardware ID</p>
            <p className="text-sm font-mono text-gray-900">{device.hardware_id}</p>
          </div>

          <div>
            <p className="text-xs text-gray-500 uppercase tracking-wide">Model</p>
            <p className="text-sm text-gray-900">{device.model}</p>
          </div>

          <div>
            <p className="text-xs text-gray-500 uppercase tracking-wide">Serial Number</p>
            <p className="text-sm font-mono text-gray-900">{device.serial_number}</p>
          </div>

          <div>
            <p className="text-xs text-gray-500 uppercase tracking-wide">IP Address</p>
            <p className="text-sm font-mono text-gray-900">{device.address}</p>
          </div>

          <div>
            <p className="text-xs text-gray-500 uppercase tracking-wide">Firmware Version</p>
            <p className="text-sm text-gray-900">{device.firmware_version}</p>
          </div>

          <div>
            <p className="text-xs text-gray-500 uppercase tracking-wide">Type</p>
            <p className="text-sm text-gray-900 capitalize">{device.type}</p>
          </div>

          <div>
            <p className="text-xs text-gray-500 uppercase tracking-wide">Group</p>
            <p className="text-sm text-gray-900">{device.group}</p>
          </div>

          <div>
            <p className="text-xs text-gray-500 uppercase tracking-wide">Status</p>
            <span
              className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${getStatusColor(device.status)}`}
            >
              {device.status.toUpperCase()}
            </span>
          </div>

          <div>
            <p className="text-xs text-gray-500 uppercase tracking-wide">Uptime</p>
            <p className="text-sm text-gray-900">{device.uptime_hours} hours</p>
          </div>

          <div>
            <p className="text-xs text-gray-500 uppercase tracking-wide">Power Consumption</p>
            <p className="text-sm text-gray-900">{device.power_consumption}</p>
          </div>

          <div>
            <p className="text-xs text-gray-500 uppercase tracking-wide">Last Seen</p>
            <p className="text-sm text-gray-900">{new Date(device.last_seen).toLocaleString()}</p>
          </div>

          <div>
            <p className="text-xs text-gray-500 uppercase tracking-wide">Created</p>
            <p className="text-sm text-gray-900">{device.created_at}</p>
          </div>
        </div>
      </div>
    </div>
  )
}

function DeviceLogsModal({
  device,
  isOpen,
  onClose,
}: {
  device: any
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

export default function DevicesPage() {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [searchText, setSearchText] = useState("")
  const [selectedDevice, setSelectedDevice] = useState<any>(null)
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false)
  const [isLogsModalOpen, setIsLogsModalOpen] = useState(false)

  const filteredDevices = mockDevices.filter(
    (device) =>
      device.hardware_id.toLowerCase().includes(searchText.toLowerCase()) || device.address.includes(searchText),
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
          <button className="px-4 py-2 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 transition-colors flex items-center gap-2">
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
                      <th className="px-6 py-3 text-left font-semibold text-gray-700">Status</th>
                      <th className="px-6 py-3 text-left font-semibold text-gray-700">Created</th>
                      <th className="px-6 py-3 text-left font-semibold text-gray-700">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredDevices.map((device) => (
                      <tr key={device.id} className="border-b border-gray-200 hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-4 font-medium text-gray-900">{device.hardware_id}</td>
                        <td className="px-6 py-4 text-gray-600 font-mono text-xs">{device.address}</td>
                        <td className="px-6 py-4 text-gray-600 capitalize">{device.type}</td>
                        <td className="px-6 py-4 text-gray-600">{device.group}</td>
                        <td className="px-6 py-4">
                          <span
                            className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${getStatusColor(device.status)}`}
                          >
                            {device.status.toUpperCase()}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-gray-600">{device.created_at}</td>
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
                              setSelectedDevice(device)
                              setIsDetailsModalOpen(true)
                            }}
                            className="p-2 hover:bg-blue-100 rounded-lg transition-colors text-blue-600"
                            title="View details"
                          >
                            <ChevronDown size={16} />
                          </button>
                          <button className="p-2 hover:bg-gray-200 rounded-lg transition-colors text-gray-600">
                            <Edit2 size={16} />
                          </button>
                          <button className="p-2 hover:bg-red-100 rounded-lg transition-colors text-red-600">
                            <Trash2 size={16} />
                          </button>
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

      {selectedDevice && (
        <>
          <DeviceDetailsModal
            device={selectedDevice}
            isOpen={isDetailsModalOpen}
            onClose={() => {
              setIsDetailsModalOpen(false)
              setSelectedDevice(null)
            }}
          />
          <DeviceLogsModal
            device={selectedDevice}
            isOpen={isLogsModalOpen}
            onClose={() => {
              setIsLogsModalOpen(false)
              setSelectedDevice(null)
            }}
          />
        </>
      )}
    </div>
  )
}
