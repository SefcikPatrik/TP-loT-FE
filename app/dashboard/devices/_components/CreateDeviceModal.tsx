"use client"

import { useState } from "react"
import { X } from "lucide-react"
import { createDevice, DjangoDevice, DjangoDeviceGroup, DjangoDeviceType } from "@/lib/api/api"
import { validateAndNormalizeDeviceForm } from "../_lib/device-form"

export function CreateDeviceModal({
                                      isOpen,
                                      onClose,
                                      onCreated,
                                      deviceGroups,
                                  }: {
    isOpen: boolean
    onClose: () => void
    onCreated: (device: DjangoDevice) => void
    deviceGroups: DjangoDeviceGroup[]
}) {
    const [id, setId] = useState("")
    const [hardwareId, setHardwareId] = useState("")
    const [address, setAddress] = useState("")
    const [type, setType] = useState<DjangoDeviceType>("valve")
    const [selectedGroupIds, setSelectedGroupIds] = useState<number[]>([])
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [sensorKind, setSensorKind] = useState("")

    const resetForm = () => {
        setId("")
        setHardwareId("")
        setAddress("")
        setType("valve")
        setSelectedGroupIds([])
        setError(null)
        setSensorKind("")
    }

    const handleClose = () => {
        if (!loading) {
            resetForm()
            onClose()
        }
    }

    const toggleGroup = (groupId: number) => {
        setSelectedGroupIds((prev) => (prev.includes(groupId) ? prev.filter((id) => id !== groupId) : [...prev, groupId]))
    }

    if (!isOpen) return null

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setError(null)

        const validation = validateAndNormalizeDeviceForm({
            id,
            hardwareId,
            address,
            type,
            sensorKind,
            selectedGroupIds,
            requireId: true,
        })

        if (!validation.ok) {
            setError(validation.error)
            return
        }

        try {
            setLoading(true)

            const payload = {
                id: validation.data.id!,
                hardware_id: validation.data.hardware_id,
                address: validation.data.address,
                type: validation.data.type,
                sensor_kind: validation.data.sensor_kind,
                groups: validation.data.groups.length > 0 ? validation.data.groups : undefined,
            }

            const created = await createDevice(payload)
            onCreated(created)
            resetForm()
            onClose()
        } catch (e) {
            console.error("Failed to create device", e)
            setError("Nepodarilo sa vytvoriť device.")
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="fixed inset-0 bg-black/20 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-lg max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-lg">
                <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
                    <h2 className="text-lg font-semibold text-gray-900">Add Device</h2>
                    <button onClick={handleClose} className="text-gray-400 hover:text-gray-600">
                        <X size={20} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-4">
                    {error && (
                        <div className="rounded-md bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">{error}</div>
                    )}

                    <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">
                            Device ID <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            value={id}
                            onChange={(e) => setId(e.target.value)}
                            maxLength={64}
                            required
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                            placeholder="napr. valve-003"
                        />
                        <p className="mt-1 text-[11px] text-gray-500">
                            Toto je primárny kľúč v databáze (napr. <code>valve-001</code>).
                        </p>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Hardware ID</label>
                        <input
                            type="text"
                            value={hardwareId}
                            onChange={(e) => setHardwareId(e.target.value)}
                            maxLength={128}
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                            placeholder="napr. HW-VALVE-003"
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
                            placeholder="napr. 192.168.0.12"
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
                            {loading ? "Saving..." : "Save Device"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    )
}
