"use client"

import { useEffect, useState } from "react"
import { X } from "lucide-react"
import { getDeviceLogs } from "@/lib/api/api"
import { getLevelColor, priorityToLevel, UiDevice } from "../_lib/device-ui"

export function DeviceLogsModal({
                                    device,
                                    isOpen,
                                    onClose,
                                }: {
    device: UiDevice
    isOpen: boolean
    onClose: () => void
}) {
    const [logs, setLogs] = useState<any[]>([])
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        if (!isOpen) return

        const load = async () => {
            setLoading(true)
            setError(null)
            try {
                const res = await getDeviceLogs(device, 200)
                setLogs(res)
            } catch (e) {
                console.error("Failed to load device logs", e)
                setError("Nepodarilo sa načítať logy.")
            } finally {
                setLoading(false)
            }
        }

        load()
    }, [isOpen, device.id, device.hardware_id])

    if (!isOpen) return null

    return (
        <div className="fixed inset-0 bg-black/20 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-lg max-w-2xl w-full max-h-96 overflow-y-auto shadow-lg">
                <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
                    <div>
                        <h2 className="text-lg font-semibold text-gray-900">Device Logs</h2>
                        <p className="text-sm text-gray-500">{device.hardware_id ?? device.id}</p>
                    </div>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
                        <X size={20} />
                    </button>
                </div>

                <div className="p-6 space-y-3">
                    {loading ? (
                        <p className="text-center text-gray-500 py-8">Loading…</p>
                    ) : error ? (
                        <p className="text-center text-red-600 py-8">{error}</p>
                    ) : logs.length > 0 ? (
                        logs.map((log: any) => {
                            const level = priorityToLevel(Number(log.priority ?? 20))
                            return (
                                <div key={log.id} className="flex gap-4 pb-3 border-b border-gray-100 last:border-0">
                                    <div className="flex-shrink-0">
                    <span className={`inline-block px-2 py-1 rounded text-xs font-semibold ${getLevelColor(level)}`}>
                      {String(level).toUpperCase()}
                    </span>
                                    </div>
                                    <div className="flex-1">
                                        <p className="text-sm text-gray-900">{log.message}</p>
                                        <p className="text-xs text-gray-500 mt-1">
                                            {new Date(log.timestamp).toLocaleString()}
                                            {log.group_name ? ` • ${log.group_name}` : ""}
                                            {log.hardware_id ? ` • ${log.hardware_id}` : ""}
                                        </p>
                                    </div>
                                </div>
                            )
                        })
                    ) : (
                        <p className="text-center text-gray-500 py-8">No logs available for this device</p>
                    )}
                </div>
            </div>
        </div>
    )
}
