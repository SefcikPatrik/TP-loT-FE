"use client"

import { useState } from "react"
import { Menu, X, Search, Download } from "lucide-react"
import { SidebarNav } from "@/components/sidebar-nav"

const mockLogs = [
  {
    id: 1,
    timestamp: "2025-01-09T14:28:00Z",
    level: "info",
    device_id: "1",
    device_name: "HW-001 (Pump)",
    source: "Main Irrigation Zone",
    message: "Pressure reading: 45.2 bar",
  },
  {
    id: 2,
    timestamp: "2025-01-09T14:20:00Z",
    level: "warning",
    device_id: "3",
    device_name: "HW-003 (Sensor)",
    source: "Secondary Sprinklers",
    message: "Flow rate below expected threshold",
  },
  {
    id: 3,
    timestamp: "2025-01-09T14:10:00Z",
    level: "info",
    device_id: "1",
    device_name: "HW-001 (Pump)",
    source: "Main Irrigation Zone",
    message: "Pump cycle completed successfully",
  },
  {
    id: 4,
    timestamp: "2025-01-09T13:55:00Z",
    level: "error",
    device_id: "5",
    device_name: "HW-005 (Light)",
    source: "Greenhouse Control",
    message: "Temperature sensor malfunction detected",
  },
  {
    id: 5,
    timestamp: "2025-01-09T13:40:00Z",
    level: "info",
    device_id: "2",
    device_name: "HW-002 (Valve)",
    source: "Secondary Sprinklers",
    message: "Group resumed after maintenance",
  },
  {
    id: 6,
    timestamp: "2025-01-09T13:20:00Z",
    level: "warning",
    device_id: "1",
    device_name: "HW-001 (Pump)",
    source: "Main Irrigation Zone",
    message: "High temperature detected in zone",
  },
  {
    id: 7,
    timestamp: "2025-01-09T13:05:00Z",
    level: "info",
    device_id: "4",
    device_name: "HW-004 (Servo)",
    source: "Greenhouse Control",
    message: "Position adjusted to 45 degrees",
  },
  {
    id: 8,
    timestamp: "2025-01-09T12:50:00Z",
    level: "warning",
    device_id: "3",
    device_name: "HW-003 (Sensor)",
    source: "Secondary Sprinklers",
    message: "Sensor calibration needed",
  },
]

const getLevelColor = (level: string) => {
  switch (level) {
    case "error":
      return "bg-red-100 text-red-800"
    case "warning":
      return "bg-amber-100 text-amber-800"
    case "info":
      return "bg-blue-100 text-blue-800"
    default:
      return "bg-gray-100 text-gray-800"
  }
}

const getLevelDot = (level: string) => {
  switch (level) {
    case "error":
      return "bg-red-500"
    case "warning":
      return "bg-amber-500"
    case "info":
      return "bg-blue-500"
    default:
      return "bg-gray-500"
  }
}

export default function LogsPage() {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [searchText, setSearchText] = useState("")
  const [levelFilter, setLevelFilter] = useState("all")
  const [deviceFilter, setDeviceFilter] = useState("all")

  const filteredLogs = mockLogs.filter(
    (log) =>
      (levelFilter === "all" || log.level === levelFilter) &&
      (deviceFilter === "all" || log.device_id === deviceFilter) &&
      (log.message.toLowerCase().includes(searchText.toLowerCase()) ||
        log.source.toLowerCase().includes(searchText.toLowerCase()) ||
        log.device_name.toLowerCase().includes(searchText.toLowerCase())),
  )

  const uniqueDevices = Array.from(new Map(mockLogs.map((log) => [log.device_id, log])).values())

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
              <p className="text-sm text-gray-500">System and device event logs</p>
            </div>
          </div>
          <button className="px-4 py-2 bg-gray-600 text-white rounded-lg font-medium hover:bg-gray-700 transition-colors flex items-center gap-2">
            <Download size={18} />
            Export
          </button>
        </div>

        <div className="flex-1 overflow-auto">
          <div className="p-6">
            <div className="bg-white rounded-lg border border-gray-200 shadow-sm">
              <div className="p-6 border-b border-gray-200">
                <div className="flex gap-3 flex-col sm:flex-row">
                  <div className="flex-1 relative">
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
                    value={deviceFilter}
                    onChange={(e) => setDeviceFilter(e.target.value)}
                    className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                  >
                    <option value="all">All Devices</option>
                    {uniqueDevices.map((log) => (
                      <option key={log.device_id} value={log.device_id}>
                        {log.device_name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={levelFilter}
                    onChange={(e) => setLevelFilter(e.target.value)}
                    className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                  >
                    <option value="all">All Levels</option>
                    <option value="info">Info</option>
                    <option value="warning">Warning</option>
                    <option value="error">Error</option>
                  </select>
                </div>
              </div>

              <div className="space-y-0 divide-y divide-gray-200">
                {filteredLogs.map((log) => (
                  <div key={log.id} className="p-4 hover:bg-gray-50 transition-colors">
                    <div className="flex gap-4">
                      <div className={`w-3 h-3 rounded-full mt-1 flex-shrink-0 ${getLevelDot(log.level)}`}></div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <p className="font-medium text-gray-900">{log.message}</p>
                          <span
                            className={`inline-block px-2 py-1 rounded text-xs font-semibold flex-shrink-0 ${getLevelColor(log.level)}`}
                          >
                            {log.level.toUpperCase()}
                          </span>
                        </div>
                        <p className="text-sm text-gray-600">
                          <span className="font-medium">{log.device_name}</span> • {log.source}
                        </p>
                        <p className="text-xs text-gray-400 mt-1">{new Date(log.timestamp).toLocaleString()}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
