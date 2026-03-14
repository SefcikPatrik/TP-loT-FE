"use client"

import { useEffect, useMemo, useState } from "react"
import { Plus, Trash2, X } from "lucide-react"
import {
    DjangoDevice,
    DjangoConditionRule,
    createConditionRule,
    updateConditionRule,
    type ConditionNode,
    type SensorConditionNode,
    type TimeConditionNode,
    type ConditionComparisonOperator,
    type TimeConditionOperator,
    type ConditionLogicalOperator,
} from "@/lib/api/api"

interface RuleModalProps {
    isOpen: boolean
    onClose: () => void
    groupId: number
    groupDevices: DjangoDevice[]
    existingRules: DjangoConditionRule[]
    onSuccess: (savedRule: DjangoConditionRule) => void
    rule?: DjangoConditionRule | null
}

type SensorRuleConditionForm = {
    type: "sensor"
    sensor_id: string
    metric: string
    operator: ConditionComparisonOperator
    value: number | ""
}

type TimeRuleConditionForm = {
    type: "time"
    operator: TimeConditionOperator
    value: string
    start: string
    end: string
}

type RuleConditionForm = SensorRuleConditionForm | TimeRuleConditionForm

type RuleFormData = {
    name: string
    action: "start" | "end"
    logicalOperator: ConditionLogicalOperator
    conditions: RuleConditionForm[]
}

const defaultSensorCondition = (): SensorRuleConditionForm => ({
    type: "sensor",
    sensor_id: "",
    metric: "",
    operator: ">",
    value: "",
})

const defaultTimeCondition = (): TimeRuleConditionForm => ({
    type: "time",
    operator: ">=",
    value: "06:00",
    start: "06:00",
    end: "09:00",
})

const defaultFormData: RuleFormData = {
    name: "",
    action: "start",
    logicalOperator: "and",
    conditions: [defaultSensorCondition()],
}

function flattenConditions(node: ConditionNode | null | undefined): RuleConditionForm[] {
    if (!node || typeof node !== "object") return []

    if ("conditions" in node && Array.isArray(node.conditions)) {
        return node.conditions.flatMap((child) => flattenConditions(child))
    }

    if ("type" in node && node.type === "time") {
        return [
            {
                type: "time",
                operator: node.operator,
                value: node.value ?? "",
                start: node.start ?? "",
                end: node.end ?? "",
            },
        ]
    }

    if ("device_id" in node) {
        return [
            {
                type: "sensor",
                sensor_id: node.device_id ?? "",
                metric: node.metric ?? "",
                operator: node.operator,
                value:
                    typeof node.value === "number"
                        ? node.value
                        : node.value === undefined || node.value === null || node.value === ""
                            ? ""
                            : Number(node.value),
            },
        ]
    }

    return []
}

function extractLogicalOperator(
    node: ConditionNode | null | undefined,
): ConditionLogicalOperator {
    if (
        node &&
        typeof node === "object" &&
        "conditions" in node &&
        Array.isArray(node.conditions)
    ) {
        return node.operator ?? "and"
    }

    return "and"
}

function getApiErrorMessage(err: any): string {
    const info = err?.info

    if (!info) return "Failed to save the rule."
    if (typeof info === "string") return info
    if (typeof info?.detail === "string") return info.detail

    if (Array.isArray(info?.non_field_errors) && info.non_field_errors.length > 0) {
        const first = info.non_field_errors[0]
        if (
            typeof first === "string" &&
            first.includes("device_group, name") &&
            first.includes("unique set")
        ) {
            return "A rule with this name already exists in this device group."
        }
        return info.non_field_errors.join(", ")
    }

    if (typeof info?.conditions === "string") return info.conditions
    if (Array.isArray(info?.conditions)) return info.conditions.join(", ")

    const firstEntry = Object.entries(info)[0]
    if (firstEntry) {
        const [field, value] = firstEntry
        if (Array.isArray(value)) return `${field}: ${value.join(", ")}`
        if (typeof value === "string") return `${field}: ${value}`
    }

    return "Failed to save the rule."
}

export function RuleModal({
                              isOpen,
                              onClose,
                              groupId,
                              groupDevices,
                              existingRules,
                              onSuccess,
                              rule,
                          }: RuleModalProps) {
    const [loading, setLoading] = useState(false)
    const [formData, setFormData] = useState<RuleFormData>(defaultFormData)

    const isEditMode = !!rule

    const sensors = useMemo(
        () => groupDevices.filter((d) => d.type === "sensor"),
        [groupDevices],
    )

    const sensorsById = useMemo(() => {
        return new Map(sensors.map((sensor) => [sensor.id, sensor]))
    }, [sensors])

    useEffect(() => {
        if (!isOpen) return

        if (rule) {
            const extractedConditions = flattenConditions(rule.conditions)
            const logicalOperator = extractLogicalOperator(rule.conditions)

            setFormData({
                name: rule.name ?? "",
                action: rule.action ?? "start",
                logicalOperator,
                conditions:
                    extractedConditions.length > 0
                        ? extractedConditions
                        : [defaultSensorCondition()],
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

    const updateCondition = (index: number, nextCondition: RuleConditionForm) => {
        setFormData((prev) => ({
            ...prev,
            conditions: prev.conditions.map((condition, i) =>
                i === index ? nextCondition : condition,
            ),
        }))
    }

    const updateSensorCondition = (
        index: number,
        patch: Partial<SensorRuleConditionForm>,
    ) => {
        setFormData((prev) => ({
            ...prev,
            conditions: prev.conditions.map((condition, i) => {
                if (i !== index || condition.type !== "sensor") return condition
                return { ...condition, ...patch }
            }),
        }))
    }

    const updateTimeCondition = (
        index: number,
        patch: Partial<TimeRuleConditionForm>,
    ) => {
        setFormData((prev) => ({
            ...prev,
            conditions: prev.conditions.map((condition, i) => {
                if (i !== index || condition.type !== "time") return condition
                return { ...condition, ...patch }
            }),
        }))
    }

    const addCondition = () => {
        setFormData((prev) => ({
            ...prev,
            conditions: [...prev.conditions, defaultSensorCondition()],
        }))
    }

    const removeCondition = (index: number) => {
        setFormData((prev) => {
            if (prev.conditions.length === 1) {
                return {
                    ...prev,
                    conditions: [defaultSensorCondition()],
                }
            }

            return {
                ...prev,
                conditions: prev.conditions.filter((_, i) => i !== index),
            }
        })
    }

    const handleSensorChange = (index: number, sensorId: string) => {
        const sensor = sensorsById.get(sensorId)
        const nextMetric = sensor?.sensor_kind?.trim() || ""

        updateSensorCondition(index, {
            sensor_id: sensorId,
            metric: nextMetric,
        })
    }

    const handleSave = async () => {
        const trimmedName = formData.name.trim()

        if (!trimmedName) {
            alert("Please fill in the rule name.")
            return
        }

        const hasInvalidCondition = formData.conditions.some((condition) => {
            if (condition.type === "sensor") {
                return (
                    !condition.sensor_id ||
                    !condition.metric.trim() ||
                    condition.value === ""
                )
            }

            if (condition.operator === "between" || condition.operator === "not_between") {
                return !condition.start || !condition.end
            }

            return !condition.value
        })

        if (hasInvalidCondition) {
            alert("Please complete all conditions.")
            return
        }

        const duplicate = existingRules.find(
            (r) =>
                r.name.toLowerCase() === trimmedName.toLowerCase() &&
                r.id !== rule?.id,
        )

        if (duplicate) {
            alert("A rule with this name already exists in this device group.")
            return
        }

        setLoading(true)

        try {
            const builtConditions: ConditionNode[] = formData.conditions.map((condition) => {
                if (condition.type === "sensor") {
                    const sensorCondition: SensorConditionNode = {
                        type: "sensor",
                        device_id: condition.sensor_id,
                        metric: condition.metric.trim(),
                        operator: condition.operator,
                        value: Number(condition.value),
                    }
                    return sensorCondition
                }

                if (condition.operator === "between" || condition.operator === "not_between") {
                    const timeCondition: TimeConditionNode = {
                        type: "time",
                        operator: condition.operator,
                        start: condition.start,
                        end: condition.end,
                    }
                    return timeCondition
                }

                const timeCondition: TimeConditionNode = {
                    type: "time",
                    operator: condition.operator,
                    value: condition.value,
                }
                return timeCondition
            })

            const conditionsPayload: ConditionNode =
                builtConditions.length === 1
                    ? builtConditions[0]
                    : {
                        operator: formData.logicalOperator,
                        conditions: builtConditions,
                    }

            const payload = {
                name: trimmedName,
                device_group: groupId,
                action: formData.action,
                action_target: String(groupId),
                is_enabled: isEditMode ? (rule?.is_enabled ?? true) : true,
                conditions: conditionsPayload,
            }

            const res =
                isEditMode && rule
                    ? await updateConditionRule(rule.id, payload)
                    : await createConditionRule(payload)

            onSuccess(res)
            handleClose()
        } catch (err: any) {
            console.error("Save rule error:", err)
            console.error("Save rule error info:", err?.info)
            alert(`Error: ${getApiErrorMessage(err)}`)
        } finally {
            setLoading(false)
        }
    }

    if (!isOpen) return null

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 text-gray-900">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden max-h-[90vh] flex flex-col">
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

                <div className="p-6 space-y-5 overflow-y-auto">
                    <div>
                        <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                            Automation Name
                        </label>

                        <input
                            className="w-full p-2.5 border border-gray-300 rounded-xl text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                            value={formData.name}
                            onChange={(e) =>
                                setFormData((prev) => ({ ...prev, name: e.target.value }))
                            }
                            placeholder="e.g. Automatic Cooling"
                        />
                    </div>

                    <div className="p-4 bg-indigo-50/30 rounded-xl border border-indigo-100 space-y-4">
                        <div className="flex items-center justify-between gap-3">
                            <label className="block text-[10px] font-bold text-indigo-400 uppercase text-center">
                                If Conditions
                            </label>

                            {formData.conditions.length > 1 && (
                                <select
                                    className="p-2 border border-indigo-200 rounded-xl text-xs font-bold bg-white"
                                    value={formData.logicalOperator}
                                    onChange={(e) =>
                                        setFormData((prev) => ({
                                            ...prev,
                                            logicalOperator: e.target.value as ConditionLogicalOperator,
                                        }))
                                    }
                                >
                                    <option value="and">AND</option>
                                    <option value="or">OR</option>
                                </select>
                            )}
                        </div>

                        <div className="space-y-3">
                            {formData.conditions.map((condition, index) => (
                                <div
                                    key={index}
                                    className="rounded-xl border border-indigo-100 bg-white p-3 space-y-3"
                                >
                                    <div className="flex items-center justify-between">
                                        <div className="text-xs font-semibold text-gray-500">
                                            Condition {index + 1}
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => removeCondition(index)}
                                            className="p-1.5 rounded-md hover:bg-red-50 text-red-600 transition-colors"
                                            title="Remove condition"
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    </div>

                                    <select
                                        className="w-full p-2.5 bg-white border border-gray-300 rounded-xl text-sm outline-none"
                                        value={condition.type}
                                        onChange={(e) => {
                                            const nextType = e.target.value as "sensor" | "time"

                                            updateCondition(
                                                index,
                                                nextType === "sensor"
                                                    ? defaultSensorCondition()
                                                    : defaultTimeCondition(),
                                            )
                                        }}
                                    >
                                        <option value="sensor">Sensor</option>
                                        <option value="time">Time</option>
                                    </select>

                                    {condition.type === "sensor" ? (
                                        <>
                                            <select
                                                className="w-full p-2.5 bg-white border border-gray-300 rounded-xl text-sm outline-none"
                                                value={condition.sensor_id}
                                                onChange={(e) => handleSensorChange(index, e.target.value)}
                                            >
                                                <option value="">Select sensor...</option>

                                                {sensors.map((sensor) => (
                                                    <option key={sensor.id} value={sensor.id}>
                                                        {sensor.hardware_id || sensor.id}
                                                    </option>
                                                ))}
                                            </select>

                                            <div className="flex gap-2">
                                                <input
                                                    className="flex-1 p-2 border border-gray-200 bg-gray-50 rounded-xl text-sm font-mono text-gray-600 cursor-not-allowed"
                                                    value={condition.metric}
                                                    readOnly
                                                    disabled
                                                    placeholder="Metric"
                                                />

                                                <select
                                                    className="w-24 p-2 border border-gray-300 rounded-xl text-sm font-bold bg-white"
                                                    value={condition.operator}
                                                    onChange={(e) =>
                                                        updateSensorCondition(index, {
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
                                                    className="flex-1 p-2 border border-gray-300 rounded-xl text-sm font-bold"
                                                    value={condition.value}
                                                    placeholder="0"
                                                    onChange={(e) =>
                                                        updateSensorCondition(index, {
                                                            value: e.target.value === "" ? "" : Number(e.target.value),
                                                        })
                                                    }
                                                />
                                            </div>
                                        </>
                                    ) : (
                                        <>
                                            <select
                                                className="w-full p-2.5 bg-white border border-gray-300 rounded-xl text-sm outline-none"
                                                value={condition.operator}
                                                onChange={(e) =>
                                                    updateTimeCondition(index, {
                                                        operator: e.target.value as TimeConditionOperator,
                                                    })
                                                }
                                            >
                                                <option value=">">&gt;</option>
                                                <option value="<">&lt;</option>
                                                <option value="==">==</option>
                                                <option value="!=">!=</option>
                                                <option value=">=">&gt;=</option>
                                                <option value="<=">&lt;=</option>
                                                <option value="between">between</option>
                                                <option value="not_between">not between</option>
                                            </select>

                                            {condition.operator === "between" ||
                                            condition.operator === "not_between" ? (
                                                <div className="flex gap-2">
                                                    <input
                                                        type="time"
                                                        className="flex-1 p-2 border border-gray-300 rounded-xl text-sm"
                                                        value={condition.start}
                                                        onChange={(e) =>
                                                            updateTimeCondition(index, {
                                                                start: e.target.value,
                                                            })
                                                        }
                                                    />
                                                    <input
                                                        type="time"
                                                        className="flex-1 p-2 border border-gray-300 rounded-xl text-sm"
                                                        value={condition.end}
                                                        onChange={(e) =>
                                                            updateTimeCondition(index, {
                                                                end: e.target.value,
                                                            })
                                                        }
                                                    />
                                                </div>
                                            ) : (
                                                <input
                                                    type="time"
                                                    className="w-full p-2 border border-gray-300 rounded-xl text-sm"
                                                    value={condition.value}
                                                    onChange={(e) =>
                                                        updateTimeCondition(index, {
                                                            value: e.target.value,
                                                        })
                                                    }
                                                />
                                            )}
                                        </>
                                    )}
                                </div>
                            ))}
                        </div>

                        <button
                            type="button"
                            onClick={addCondition}
                            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-indigo-200 text-indigo-700 hover:bg-indigo-50 text-sm font-semibold"
                        >
                            <Plus size={16} />
                            Add condition
                        </button>
                    </div>

                    <div className="pt-2">
                        <label className="block text-[10px] font-bold text-gray-400 uppercase mb-2 text-center">
                            Action
                        </label>

                        <select
                            className="w-full p-2.5 border border-gray-300 rounded-xl text-sm font-bold text-indigo-700 bg-white"
                            value={formData.action}
                            onChange={(e) =>
                                setFormData((prev) => ({
                                    ...prev,
                                    action: e.target.value as "start" | "end",
                                }))
                            }
                        >
                            <option value="start">TURN ON</option>
                            <option value="end">TURN OFF</option>
                        </select>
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