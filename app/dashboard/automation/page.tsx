"use client"

import { useState } from "react"
import { Menu, X, Plus, Edit2, Trash2, Copy } from "lucide-react"
import { SidebarNav } from "@/components/sidebar-nav"

const mockAutomations = [
  {
    id: 1,
    name: "Morning Irrigation",
    schedule: "Every day at 06:00",
    status: "active",
    devices: 3,
    lastRun: "2025-01-09 06:15",
  },
  { id: 2, name: "Emergency Shutdown", trigger: "Pressure > 50 bar", status: "active", devices: 5, lastRun: "Never" },
  {
    id: 3,
    name: "Greenhouse Cooling",
    schedule: "Weekdays 14:00-16:00",
    status: "paused",
    devices: 2,
    lastRun: "2025-01-08 14:30",
  },
  {
    id: 4,
    name: "Maintenance Alert",
    trigger: "Temperature threshold",
    status: "active",
    devices: 1,
    lastRun: "2025-01-09 08:00",
  },
]

export default function AutomationPage() {
  const [sidebarOpen, setSidebarOpen] = useState(true)

  return (
    <div className="flex h-screen bg-gray-50">
      <SidebarNav isOpen={sidebarOpen} activeTab="automation" />

      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button onClick={() => setSidebarOpen(!sidebarOpen)} className="text-gray-600 hover:text-gray-900">
              {sidebarOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Automation</h1>
              <p className="text-sm text-gray-500">Manage automated irrigation schedules and triggers</p>
            </div>
          </div>
          <button className="px-4 py-2 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 transition-colors flex items-center gap-2">
            <Plus size={18} />
            New Rule
          </button>
        </div>

        <div className="flex-1 overflow-auto">
          <div className="p-6">
            <div className="grid grid-cols-1 gap-4">
              {mockAutomations.map((automation) => (
                <div
                  key={automation.id}
                  className="bg-white rounded-lg border border-gray-200 p-6 shadow-sm hover:shadow-md transition-shadow"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h3 className="text-lg font-bold text-gray-900">{automation.name}</h3>
                      <p className="text-sm text-gray-500 mt-1">
                        {"schedule" in automation
                          ? `Schedule: ${automation.schedule}`
                          : `Trigger: ${automation.trigger}`}
                      </p>
                    </div>
                    <span
                      className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${automation.status === "active" ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}
                    >
                      {automation.status.toUpperCase()}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-sm text-gray-600">
                    <div className="flex gap-6">
                      <div>
                        <span className="text-gray-500">Devices:</span>
                        <span className="ml-2 font-medium">{automation.devices}</span>
                      </div>
                      <div>
                        <span className="text-gray-500">Last run:</span>
                        <span className="ml-2 font-medium">{automation.lastRun}</span>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button className="p-2 hover:bg-gray-100 rounded-lg transition-colors text-gray-600">
                        <Copy size={16} />
                      </button>
                      <button className="p-2 hover:bg-gray-100 rounded-lg transition-colors text-gray-600">
                        <Edit2 size={16} />
                      </button>
                      <button className="p-2 hover:bg-red-100 rounded-lg transition-colors text-red-600">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
