"use client"

import { useState } from "react"
import { Menu, X, Save } from "lucide-react"
import { SidebarNav } from "@/components/sidebar-nav"

export default function SettingsPage() {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [settings, setSettings] = useState({
    systemName: "Main Hydra System",
    location: "Farm Zone A",
    timezone: "UTC+1",
    pressureUnit: "bar",
    flowUnit: "l/min",
    temperatureUnit: "C",
    autoBackup: true,
    alertsEnabled: true,
    emailNotifications: true,
  })

  const [saved, setSaved] = useState(false)

  const handleSave = () => {
    setSaved(true)
    setTimeout(() => setSaved(false), 3000)
  }

  return (
    <div className="flex h-screen bg-gray-50">
      <SidebarNav isOpen={sidebarOpen} activeTab="settings" />

      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button onClick={() => setSidebarOpen(!sidebarOpen)} className="text-gray-600 hover:text-gray-900">
              {sidebarOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
              <p className="text-sm text-gray-500">Configure system preferences and options</p>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-auto">
          <div className="p-6 max-w-4xl">
            <div className="bg-white rounded-lg border border-gray-200 shadow-sm">
              <div className="p-6 space-y-8">
                {/* System Settings */}
                <div>
                  <h2 className="text-lg font-bold text-gray-900 mb-4">System Settings</h2>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">System Name</label>
                      <input
                        type="text"
                        value={settings.systemName}
                        onChange={(e) => setSettings({ ...settings, systemName: e.target.value })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Location</label>
                      <input
                        type="text"
                        value={settings.location}
                        onChange={(e) => setSettings({ ...settings, location: e.target.value })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Timezone</label>
                      <select
                        value={settings.timezone}
                        onChange={(e) => setSettings({ ...settings, timezone: e.target.value })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                      >
                        <option>UTC+0</option>
                        <option>UTC+1</option>
                        <option>UTC+2</option>
                        <option>UTC-1</option>
                      </select>
                    </div>
                  </div>
                </div>

                <hr className="border-gray-200" />

                {/* Unit Preferences */}
                <div>
                  <h2 className="text-lg font-bold text-gray-900 mb-4">Unit Preferences</h2>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Pressure</label>
                      <select
                        value={settings.pressureUnit}
                        onChange={(e) => setSettings({ ...settings, pressureUnit: e.target.value })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                      >
                        <option>bar</option>
                        <option>psi</option>
                        <option>Pa</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Flow Rate</label>
                      <select
                        value={settings.flowUnit}
                        onChange={(e) => setSettings({ ...settings, flowUnit: e.target.value })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                      >
                        <option>l/min</option>
                        <option>gal/min</option>
                        <option>m³/h</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Temperature</label>
                      <select
                        value={settings.temperatureUnit}
                        onChange={(e) => setSettings({ ...settings, temperatureUnit: e.target.value })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                      >
                        <option>C</option>
                        <option>F</option>
                      </select>
                    </div>
                  </div>
                </div>

                <hr className="border-gray-200" />

                {/* Features */}
                <div>
                  <h2 className="text-lg font-bold text-gray-900 mb-4">Features & Notifications</h2>
                  <div className="space-y-3">
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.autoBackup}
                        onChange={(e) => setSettings({ ...settings, autoBackup: e.target.checked })}
                        className="w-4 h-4 accent-green-600"
                      />
                      <span className="text-gray-700">Enable automatic backups</span>
                    </label>
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.alertsEnabled}
                        onChange={(e) => setSettings({ ...settings, alertsEnabled: e.target.checked })}
                        className="w-4 h-4 accent-green-600"
                      />
                      <span className="text-gray-700">Enable system alerts</span>
                    </label>
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.emailNotifications}
                        onChange={(e) => setSettings({ ...settings, emailNotifications: e.target.checked })}
                        className="w-4 h-4 accent-green-600"
                      />
                      <span className="text-gray-700">Send email notifications</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="p-6 border-t border-gray-200 bg-gray-50 flex justify-between items-center">
                {saved && <p className="text-sm text-green-600 font-medium">Settings saved successfully!</p>}
                <button
                  onClick={handleSave}
                  className="px-6 py-2 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 transition-colors flex items-center gap-2 ml-auto"
                >
                  <Save size={18} />
                  Save Changes
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
