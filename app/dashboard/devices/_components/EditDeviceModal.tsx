"use client"

import { useEffect, useState } from "react"
import { X } from "lucide-react"
import { DjangoDevice, DjangoDeviceGroup, DjangoDeviceType, updateDevice } from "@/lib/api/api"
import { UiDevice } from "../_lib/device-ui"
import { validateAndNormalizeDeviceForm } from "../_lib/device-form"

export function EditDeviceModal({
                                    isOpen,
                                    onClose,
                                    device,
                                    onUpdated,
                                    deviceGroups,
                                }: {
    isOpen: boolean
    onClose: () => void
    device: UiDevice | null
    onUpdated: (device: DjangoDevice) => void
    deviceGroups: DjangoDeviceGroup[]
}) {
    const [hardwareId, setHardwareId] = useState("")
    const [address, setAddress] = useState("")
    const [type, setType] = useState<DjangoDeviceType>("valve")
    const [selectedGroupIds, setSelectedGroupIds] = useState<number[]>([])
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [sensorKind, setSensorKind] = useState("")


    useEffect(() => {
        if (device) {
            setHardwareId(device.hardware_id ?? "")
            setAddress(device.address ?? "")
            setType(device.type as any)
            const groups = (device as any).groups as number[] | undefined
            setSelectedGroupIds(groups && groups.length ? groups : [])
            setError(null)
            setSensorKind(device.sensor_kind ?? "")
        }
    }, [device, isOpen])

    if (!isOpen || !device) return null

    const handleClose = () => {
        if (!loading) onClose()
    }

    const toggleGroup = (groupId: number) => {
        setSelectedGroupIds((prev) => (prev.includes(groupId) ? prev.filter((id) => id !== groupId) : [...prev, groupId]))
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setError(null)

        const validation = validateAndNormalizeDeviceForm({
            hardwareId,
            address,
            type,
            sensorKind,
            selectedGroupIds,
            requireId: false,
        })

        if (!validation.ok) {
            setError(validation.error)
            return
        }

        try {
            setLoading(true)

            const payload = {
                hardware_id: validation.data.hardware_id,
                address: validation.data.address,
                type: validation.data.type,
                sensor_kind: validation.data.sensor_kind,
                groups: validation.data.groups,
            }

            const updated = await updateDevice(device.id, payload)
            onUpdated(updated)
            onClose()
        } catch (e) {
            console.error("Failed to update device", e)
            setError("Nepodarilo sa upraviť device.")
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="fixed inset-0 bg-black/20 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-lg max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-lg">
                <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
                    <h2 className="text-lg font-semibold text-gray-900">Edit Device</h2>
                    <button onClick={handleClose} className="text-gray-400 hover:text-gray-600">
                        <X size={20} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-4">
                    {error && (
                        <div className="rounded-md bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">{error}</div>
                    )}

                    <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Device ID</label>
                        <input
                            type="text"
                            value={device.id}
                            disabled
                            className="w-full border border-gray-200 bg-gray-50 rounded-lg px-3 py-2 text-sm text-gray-500 cursor-not-allowed"
                        />
                        <p className="mt-1 text-[11px] text-gray-500">Primárny kľúč nie je možné meniť.</p>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Hardware ID</label>
                        <input
                            type="text"
                            value={hardwareId}
                            onChange={(e) => setHardwareId(e.target.value)}
                            maxLength={128}
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">IP Address</label>
                        <input
                            type="text"
                            value={address}
                            onChange={(e) => setAddress(e.target.value)}
                            maxLength={255}
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Type</label>
                        <select
                            value={type}
                            onChange={(e) => setType(e.target.value as any)}
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 bg-white"
                        >
                            <option value="valve">Valve</option>
                            <option value="bulb">Bulb</option>
                            <option value="door">Door</option>
                            <option value="sensor">Sensor</option>
                            <option value="other">Other</option>
                        </select>
                    </div>

                    {type === "sensor" && (
                        <div>
                            <label className="block text-xs font-semibold text-gray-700 mb-1">
                                Sensor Kind <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="text"
                                value={sensorKind}
                                onChange={(e) => setSensorKind(e.target.value)}
                                maxLength={64}
                                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                                placeholder="e.g. temperature, humidity, moisture"
                            />
                        </div>
                    )}

                    <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Groups</label>
                        <div className="mt-1 border border-gray-200 rounded-lg p-2 max-h-40 overflow-y-auto">
                            {deviceGroups.length === 0 ? (
                                <p className="text-xs text-gray-400">Žiadne skupiny ešte neexistujú.</p>
                            ) : (
                                deviceGroups.map((g) => (
                                    <label key={g.id} className="flex items-center gap-2 text-xs text-gray-700 py-0.5">
                                        <input
                                            type="checkbox"
                                            checked={selectedGroupIds.includes(g.id)}
                                            onChange={() => toggleGroup(g.id)}
                                            className="rounded border-gray-300 text-green-600 focus:ring-green-500"
                                        />
                                        <span>{g.name}</span>
                                        <span className="text-[11px] text-gray-400">#{g.id}</span>
                                    </label>
                                ))
                            )}
                        </div>
                        <p className="mt-1 text-[11px] text-gray-500">Vyber jednu alebo viac skupín.</p>
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                        <button
                            type="button"
                            onClick={handleClose}
                            className="px-4 py-2 text-sm rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50"
                            disabled={loading}
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="px-4 py-2 text-sm rounded-lg bg-green-600 text-white font-medium hover:bg-green-700 transition-colors disabled:opacity-70"
                            disabled={loading}
                        >
                            {loading ? "Saving..." : "Save Changes"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    )
}
