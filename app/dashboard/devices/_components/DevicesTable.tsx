"use client"

import { Edit2, FileText, Trash2 } from "lucide-react"
import { UiDevice, getDeviceStatus } from "../_lib/device-ui"

export function DevicesTable({
                                 devices,
                                 onOpenLogs,
                                 onEdit,
                                 onDelete,
                             }: {
    devices: UiDevice[]
    onOpenLogs: (device: UiDevice) => void
    onEdit: (device: UiDevice) => void
    onDelete: (device: UiDevice) => void
}) {
    return (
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
                {devices.map((device) => {
                    const s = getDeviceStatus((device as any).status)
                    return (
                        <tr key={device.id} className="border-b border-gray-200 hover:bg-gray-50 transition-colors">
                            <td className="px-6 py-4 font-medium text-gray-900">{device.hardware_id ?? "—"}</td>
                            <td className="px-6 py-4 text-gray-600 font-mono text-xs">{device.address ?? "—"}</td>
                            <td className="px-6 py-4 text-gray-600 capitalize">{device.type}</td>
                            <td className="px-6 py-4 text-gray-600">{device.group}</td>

                            <td className="px-6 py-4">
                                <div className="flex flex-col gap-1">
                    <span className={`inline-block w-fit px-3 py-1 rounded-full text-xs font-semibold ${s.cls}`}>
                      {s.label}
                    </span>
                                    {s.lastSeen && (
                                        <span className="text-[11px] text-gray-400">last seen: {new Date(s.lastSeen).toLocaleString()}</span>
                                    )}
                                </div>
                            </td>

                            <td className="px-6 py-4 text-gray-600">
                                {device.created_at ? new Date(device.created_at).toLocaleString() : "—"}
                            </td>

                            <td className="px-6 py-4 flex gap-2">
                                <button
                                    onClick={() => onOpenLogs(device)}
                                    className="p-2 hover:bg-purple-100 rounded-lg transition-colors text-purple-600"
                                    title="View device logs"
                                >
                                    <FileText size={16} />
                                </button>

                                <button
                                    onClick={() => onEdit(device)}
                                    className="p-2 hover:bg-gray-200 rounded-lg transition-colors text-gray-600"
                                    title="Edit device"
                                >
                                    <Edit2 size={16} />
                                </button>

                                <button
                                    onClick={() => onDelete(device)}
                                    className="p-2 hover:bg-red-100 rounded-lg transition-colors text-red-600"
                                    title="Delete device"
                                >
                                    <Trash2 size={16} />
                                </button>
                            </td>
                        </tr>
                    )
                })}

                {devices.length === 0 && (
                    <tr>
                        <td colSpan={7} className="px-6 py-8 text-center text-gray-500">
                            No devices found
                        </td>
                    </tr>
                )}
                </tbody>
            </table>
        </div>
    )
}
