"use client"

import Link from "next/link"

interface SidebarNavProps {
  isOpen: boolean
  activeTab: SidebarTab
}

type SidebarTab = "groups" | "devices" | "automation" | "logs" | "profile"

const navigationItems: Array<{ id: SidebarTab; label: string; icon: string; href: string }> = [
  { id: "groups", label: "Device Groups", icon: "👥", href: "/dashboard" },
  { id: "devices", label: "Devices", icon: "🔌", href: "/dashboard/devices" },
  { id: "automation", label: "Automation", icon: "⚙️", href: "/dashboard/automation" },
  { id: "logs", label: "Logs", icon: "📝", href: "/dashboard/logs" },
  { id: "profile", label: "Profile", icon: "👤", href: "/dashboard/profile" },
]

export function SidebarNav({ isOpen, activeTab }: SidebarNavProps) {
  return (
    <div
      className={`${
        isOpen ? "w-64" : "w-0"
      } flex transition-all duration-300 bg-gradient-to-b from-gray-900 to-gray-800 text-white overflow-hidden flex-col`}
    >
      <div className="p-6 border-b border-gray-700">
        <div className="text-2xl font-bold flex items-center gap-2">
          <span className="text-green-500">💧</span>
          <span>VivaHydra</span>
        </div>
        <div className="text-sm text-gray-400 mt-1">Smart Irrigation</div>
      </div>

      <nav className="flex-1 p-4 space-y-2">
        {navigationItems.map((item) => (
          <Link
            key={item.id}
            href={item.href}
            className={`px-4 py-3 rounded-lg cursor-pointer transition-colors flex items-center gap-3 ${
              item.id === activeTab ? "bg-green-600 text-white" : "text-gray-300 hover:bg-gray-700"
            }`}
          >
            <span>{item.icon}</span>
            <span>{item.label}</span>
          </Link>
        ))}
      </nav>
    </div>
  )
}
