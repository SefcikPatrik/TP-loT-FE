"use client"

import { useEffect, useMemo, useState } from "react"
import { X } from "lucide-react"
import {
    DjangoDevice,
    DjangoConditionRule,
    createConditionRule,
    updateConditionRule,
    type ConditionNode,
    type ConditionComparisonOperator,
} from "@/lib/api/api"

interface RuleModalProps {
    isOpen: boolean
    onClose: () => void
    groupId: number
    groupDevices: DjangoDevice[]
    onSuccess: (savedRule: DjangoConditionRule) => void
    rule?: DjangoConditionRule | null
    existingRules: DjangoConditionRule[]
}

type RuleFormData = {
    name: string
    action: "start" | "end"
    action_target: string
    sensor_id: string
    metric: string
    operator: ConditionComparisonOperator
    value: number
}

const defaultFormData: RuleFormData = {
    name: "",
    action: "start",
    action_target: "",
    sensor_id: "",
    metric: "temp",
    operator: ">",
    value: 0,
}

function extractLeafCondition(conditions: ConditionNode | null | undefined): {
    sensor_id: string
    metric: string
    operator: ConditionComparisonOperator
    value: number
} | null {
    if (!conditions || typeof conditions !== "object") return null

    if ("conditions" in conditions && Array.isArray(conditions.conditions) && conditions.conditions.length > 0) {
        return extractLeafCondition(conditions.conditions[0])
    }

    if ("device_id" in conditions) {
        return {
            sensor_id: conditions.device_id ?? "",
            metric: conditions.metric ?? "temp",
            operator: (conditions.operator ?? ">") as ConditionComparisonOperator,
            value:
                typeof conditions.value === "number"
                    ? conditions.value
                    : Number(conditions.value ?? 0),
        }
    }

    return null
}

export function RuleModal({
                              isOpen,
                              onClose,
                              groupId,
                              groupDevices,
                              onSuccess,
                              rule,
                              existingRules
                          }: RuleModalProps) {
    const [loading, setLoading] = useState(false)
    const [formData, setFormData] = useState<RuleFormData>(defaultFormData)

    const isEditMode = !!rule

    const sensors = useMemo(
        () => groupDevices.filter((d) => d.type === "sensor"),
        [groupDevices]
    )

    const targets = useMemo(
        () => groupDevices.filter((d) => d.type !== "sensor"),
        [groupDevices]
    )

    useEffect(() => {
        if (!isOpen) return

        if (rule) {
            const leaf = extractLeafCondition(rule.conditions)

            setFormData({
                name: rule.name ?? "",
                action: rule.action ?? "start",
                action_target: rule.action_target ?? "",
                sensor_id: leaf?.sensor_id ?? "",
                metric: leaf?.metric ?? "temp",
                operator: leaf?.operator ?? ">",
                value: leaf && Number.isFinite(leaf.value) ? leaf.value : 0,
            })
            return
        }

        setFormData(defaultFormData)
    }, [isOpen, rule])

    const handleClose = () => {
        if (loading) return
        setFormData(defaultFormData)
        onClose()
    }

    const handleSave = async () => {
        const trimmedName = formData.name.trim()

        if (!trimmedName || !formData.sensor_id || !formData.action_target) {
            alert("Please select both a sensor and a target device.")
            return
        }

        // Check duplicate rule name inside this device group
        const duplicate = existingRules.find(
            (r) =>
                r.name.toLowerCase() === trimmedName.toLowerCase() &&
                r.id !== rule?.id
        )

        if (duplicate) {
            alert("A rule with this name already exists in this device group.")
            return
        }

        setLoading(true)

        try {
            const payload = {
                name: trimmedName,
                device_group: groupId,
                action: formData.action,
                action_target: formData.action_target,
                is_enabled: isEditMode ? (rule?.is_enabled ?? true) : true,
                conditions: {
                    device_id: formData.sensor_id,
                    metric: formData.metric.trim(),
                    operator: formData.operator,
                    value: formData.value,
                },
            }

            console.log("Saving rule payload:", payload)

            const res =
                isEditMode && rule
                    ? await updateConditionRule(rule.id, payload)
                    : await createConditionRule(payload)

            onSuccess(res)
            handleClose()
        } catch (err: any) {
            console.error("Save rule error:", err)
            console.error("Save rule error info:", err?.info)

            const nonFieldErrors = err?.info?.non_field_errors

            if (
                Array.isArray(nonFieldErrors) &&
                nonFieldErrors[0]?.includes("device_group, name")
            ) {
                alert("A rule with this name already exists in this device group.")
            } else {
                alert(
                    "Error: " +
                    JSON.stringify(
                        err?.info ?? "Failed to save the rule.",
                        null,
                        2
                    )
                )
            }
        } finally {
            setLoading(false)
        }
    }

    if (!isOpen) return null

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 text-gray-900">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
                <div className="p-5 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                    <h3 className="font-bold text-lg text-gray-800">
                        {isEditMode ? "Edit Automation Rule" : "New Automation Rule"}
                    </h3>

                    <button
                        type="button"
                        onClick={handleClose}
                        className="p-1 hover:bg-gray-200 rounded-full transition-colors"
                    >
                        <X size={20} className="text-gray-500" />
                    </button>
                </div>

                <div className="p-6 space-y-5">
                    <div>
                        <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                            Automation Name
                        </label>

                        <input
                            className="w-full p-2.5 border border-gray-300 rounded-xl text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                            value={formData.name}
                            onChange={(e) =>
                                setFormData({ ...formData, name: e.target.value })
                            }
                            placeholder="e.g. Automatic Cooling"
                        />
                    </div>

                    <div className="p-4 bg-indigo-50/30 rounded-xl border border-indigo-100">
                        <label className="block text-[10px] font-bold text-indigo-400 uppercase mb-2 text-center">
                            If Sensor
                        </label>

                        <select
                            className="w-full p-2.5 bg-white border border-indigo-200 rounded-xl text-sm mb-3 outline-none"
                            value={formData.sensor_id}
                            onChange={(e) =>
                                setFormData({ ...formData, sensor_id: e.target.value })
                            }
                        >
                            <option value="">Select sensor...</option>

                            {sensors.map((s) => (
                                <option key={s.id} value={s.id}>
                                    {s.hardware_id || s.id} ({s.sensor_kind || s.type})
                                </option>
                            ))}
                        </select>

                        <div className="flex gap-2">
                            <input
                                className="flex-1 p-2 border border-gray-300 rounded-xl text-sm font-mono"
                                value={formData.metric}
                                onChange={(e) =>
                                    setFormData({ ...formData, metric: e.target.value })
                                }
                                placeholder="Metric"
                            />

                            <select
                                className="w-20 p-2 border border-gray-300 rounded-xl text-sm font-bold bg-white"
                                value={formData.operator}
                                onChange={(e) =>
                                    setFormData({
                                        ...formData,
                                        operator: e.target.value as ConditionComparisonOperator,
                                    })
                                }
                            >
                                <option value=">">&gt;</option>
                                <option value="<">&lt;</option>
                                <option value="==">==</option>
                                <option value="!=">!=</option>
                                <option value=">=">&gt;=</option>
                                <option value="<=">&lt;=</option>
                            </select>

                            <input
                                type="number"
                                className="w-24 p-2 border border-gray-300 rounded-xl text-sm font-bold"
                                value={formData.value}
                                onChange={(e) =>
                                    setFormData({
                                        ...formData,
                                        value: Number(e.target.value),
                                    })
                                }
                            />
                        </div>
                    </div>

                    <div className="pt-2">
                        <label className="block text-[10px] font-bold text-gray-400 uppercase mb-2 text-center">
                            Then perform action
                        </label>

                        <div className="flex gap-2">
                            <select
                                className="flex-1 p-2.5 border border-gray-300 rounded-xl text-sm font-bold text-indigo-700 bg-white"
                                value={formData.action}
                                onChange={(e) =>
                                    setFormData({
                                        ...formData,
                                        action: e.target.value as "start" | "end",
                                    })
                                }
                            >
                                <option value="start">TURN ON</option>
                                <option value="end">TURN OFF</option>
                            </select>

                            <select
                                className="flex-[1.5] p-2.5 border border-gray-300 rounded-xl text-sm bg-white outline-none focus:ring-2 focus:ring-indigo-500"
                                value={formData.action_target}
                                onChange={(e) =>
                                    setFormData({
                                        ...formData,
                                        action_target: e.target.value,
                                    })
                                }
                            >
                                <option value="">Select target device...</option>

                                {targets.map((t) => (
                                    <option key={t.id} value={t.hardware_id || t.id}>
                                        {t.hardware_id || t.id} ({t.type})
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>
                </div>

                <div className="p-6 bg-gray-50 flex gap-3">
                    <button
                        type="button"
                        disabled={loading}
                        onClick={handleClose}
                        className="flex-1 py-2.5 text-sm font-semibold text-gray-600"
                    >
                        Cancel
                    </button>

                    <button
                        type="button"
                        disabled={loading}
                        onClick={handleSave}
                        className="flex-1 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 disabled:opacity-50"
                    >
                        {loading
                            ? "Saving..."
                            : isEditMode
                                ? "Save Changes"
                                : "Create Rule"}
                    </button>
                </div>
            </div>
        </div>
    )
}