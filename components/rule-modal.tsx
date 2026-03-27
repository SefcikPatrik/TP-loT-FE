"use client"

import { useEffect, useMemo, useState } from "react"
import { Plus, Trash2, X } from "lucide-react"
import {
    DjangoDevice,
    DjangoConditionRule,
    createConditionRule,
    updateConditionRule,
    type ConditionGroupNode,
    type ConditionNode,
    type SensorConditionNode,
    type TimeConditionNode,
    type ScheduleConditionNode,
    type ConditionComparisonOperator,
    type TimeConditionOperator,
    type ConditionLogicalOperator,
    type ScheduleIntervalUnit,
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

type ScheduleRuleConditionForm = {
    type: "schedule"
    anchor: string
    interval_unit: ScheduleIntervalUnit
    interval_value: number | ""
    window_seconds: number | ""
}

type RuleConditionForm =
    | SensorRuleConditionForm
    | TimeRuleConditionForm
    | ScheduleRuleConditionForm

type RuleConditionGroupForm = {
    nodeType: "group"
    operator: ConditionLogicalOperator
    conditions: RuleConditionTreeNode[]
}

type RuleConditionTreeNode = RuleConditionGroupForm | RuleConditionForm
type ConditionEditorType = RuleConditionForm["type"]

type RuleFormData = {
    name: string
    action: "start" | "end"
    actionTargetArray: string[]
    conditionTree: RuleConditionGroupForm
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

const defaultScheduleCondition = (): ScheduleRuleConditionForm => ({
    type: "schedule",
    anchor: "",
    interval_unit: "hours",
    interval_value: 1,
    window_seconds: 300,
})

const defaultConditionByType = (type: ConditionEditorType): RuleConditionForm => {
    if (type === "sensor") return defaultSensorCondition()
    if (type === "time") return defaultTimeCondition()
    return defaultScheduleCondition()
}

const defaultConditionTree = (): RuleConditionGroupForm => ({
    nodeType: "group",
    operator: "and",
    conditions: [defaultSensorCondition()],
})

const defaultFormData: RuleFormData = {
    name: "",
    action: "start",
    actionTargetArray: [],
    conditionTree: defaultConditionTree(),
}

function toDateTimeLocalValue(value: string | null | undefined): string {
    if (!value) return ""

    const parsed = new Date(value)
    if (Number.isNaN(parsed.getTime())) return ""

    const pad = (n: number) => String(n).padStart(2, "0")
    const yyyy = parsed.getFullYear()
    const mm = pad(parsed.getMonth() + 1)
    const dd = pad(parsed.getDate())
    const hh = pad(parsed.getHours())
    const min = pad(parsed.getMinutes())

    return `${yyyy}-${mm}-${dd}T${hh}:${min}`
}

function toIsoUtc(value: string): string {
    const parsed = new Date(value)
    if (Number.isNaN(parsed.getTime())) return value
    return parsed.toISOString()
}

function isApiConditionGroupNode(
    node: ConditionNode | null | undefined,
): node is ConditionGroupNode {
    if (
        node &&
        typeof node === "object" &&
        "conditions" in node &&
        Array.isArray(node.conditions)
    ) {
        return true
    }

    return false
}

function isTreeGroupNode(node: RuleConditionTreeNode): node is RuleConditionGroupForm {
    return "nodeType" in node && node.nodeType === "group"
}

function toFormConditionNode(node: ConditionNode | null | undefined): RuleConditionTreeNode {
    if (!node || typeof node !== "object") return defaultSensorCondition()

    if (isApiConditionGroupNode(node)) {
        const children = node.conditions.map((child) => toFormConditionNode(child))
        return {
            nodeType: "group",
            operator: node.operator ?? "and",
            conditions: children.length > 0 ? children : [defaultSensorCondition()],
        }
    }

    if ("type" in node && node.type === "time") {
        return {
            type: "time",
            operator: node.operator,
            value: node.value ?? "",
            start: node.start ?? "",
            end: node.end ?? "",
        }
    }

    if ("type" in node && node.type === "schedule") {
        return {
            type: "schedule",
            anchor: toDateTimeLocalValue(node.anchor),
            interval_unit: node.interval_unit ?? "hours",
            interval_value:
                typeof node.interval_value === "number" ? node.interval_value : "",
            window_seconds:
                typeof node.window_seconds === "number" ? node.window_seconds : 300,
        }
    }

    if ("device_id" in node) {
        return {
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
        }
    }

    return defaultSensorCondition()
}

function ensureRootConditionTree(node: ConditionNode | null | undefined): RuleConditionGroupForm {
    const formNode = toFormConditionNode(node)
    if (isTreeGroupNode(formNode)) {
        return {
            ...formNode,
            conditions:
                formNode.conditions.length > 0
                    ? formNode.conditions
                    : [defaultSensorCondition()],
        }
    }

    return {
        nodeType: "group",
        operator: "and",
        conditions: [formNode],
    }
}

function buildApiConditionNode(
    node: RuleConditionTreeNode,
    collapseSingleGroup = false,
): ConditionNode {
    if (isTreeGroupNode(node)) {
        const builtChildren = node.conditions.map((child) =>
            buildApiConditionNode(child, false),
        )

        if (collapseSingleGroup && builtChildren.length === 1) {
            return builtChildren[0]
        }

        return {
            operator: node.operator,
            conditions: builtChildren,
        }
    }

    if (node.type === "sensor") {
        const sensorCondition: SensorConditionNode = {
            type: "sensor",
            device_id: node.sensor_id,
            metric: node.metric.trim(),
            operator: node.operator,
            value: Number(node.value),
        }
        return sensorCondition
    }

    if (node.type === "schedule") {
        const scheduleCondition: ScheduleConditionNode = {
            type: "schedule",
            anchor: toIsoUtc(node.anchor),
            interval_unit: node.interval_unit,
            interval_value: Number(node.interval_value),
            window_seconds: node.window_seconds === "" ? 300 : Number(node.window_seconds),
        }
        return scheduleCondition
    }

    if (node.operator === "between" || node.operator === "not_between") {
        const timeCondition: TimeConditionNode = {
            type: "time",
            operator: node.operator,
            start: node.start,
            end: node.end,
        }
        return timeCondition
    }

    const timeCondition: TimeConditionNode = {
        type: "time",
        operator: node.operator,
        value: node.value,
    }
    return timeCondition
}

function hasInvalidConditionNode(node: RuleConditionTreeNode): boolean {
    if (isTreeGroupNode(node)) {
        return (
            node.conditions.length === 0 ||
            node.conditions.some((child) => hasInvalidConditionNode(child))
        )
    }

    if (node.type === "sensor") {
        return !node.sensor_id || !node.metric.trim() || node.value === ""
    }

    if (node.type === "schedule") {
        const intervalValue =
            node.interval_value === "" ? NaN : Number(node.interval_value)
        const windowSeconds =
            node.window_seconds === "" ? NaN : Number(node.window_seconds)

        return (
            !node.anchor ||
            !Number.isFinite(intervalValue) ||
            intervalValue <= 0 ||
            !Number.isFinite(windowSeconds) ||
            windowSeconds < 0
        )
    }

    if (node.operator === "between" || node.operator === "not_between") {
        return !node.start || !node.end
    }

    return !node.value
}

function updateTreeNode(
    root: RuleConditionGroupForm,
    path: number[],
    updater: (node: RuleConditionTreeNode) => RuleConditionTreeNode,
): RuleConditionGroupForm {
    const updateRecursive = (
        node: RuleConditionTreeNode,
        currentPath: number[],
    ): RuleConditionTreeNode => {
        if (currentPath.length === 0) return updater(node)
        if (!isTreeGroupNode(node)) return node

        const [head, ...rest] = currentPath
        if (head < 0 || head >= node.conditions.length) return node

        return {
            ...node,
            conditions: node.conditions.map((child, index) =>
                index === head ? updateRecursive(child, rest) : child,
            ),
        }
    }

    const updated = updateRecursive(root, path)
    return isTreeGroupNode(updated) ? updated : root
}

function removeTreeNode(root: RuleConditionGroupForm, path: number[]): RuleConditionGroupForm {
    if (path.length === 0) return root

    const parentPath = path.slice(0, -1)
    const targetIndex = path[path.length - 1]

    return updateTreeNode(root, parentPath, (node) => {
        if (!isTreeGroupNode(node)) return node

        const nextConditions = node.conditions.filter((_, index) => index !== targetIndex)
        return {
            ...node,
            conditions:
                nextConditions.length > 0
                    ? nextConditions
                    : [defaultSensorCondition()],
        }
    })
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
    const [formData, setFormData] = useState<RuleFormData>({
        ...defaultFormData,
        actionTargetArray: [],
    })

    const isEditMode = !!rule

    const sensors = useMemo(
        () => groupDevices.filter((d) => d.type === "sensor"),
        [groupDevices],
    )

    const nonSensorDevices = useMemo(
        () => groupDevices.filter((d) => d.type !== "sensor"),
        [groupDevices],
    )

    const nonSensorIds = useMemo(
        () => new Set(nonSensorDevices.map((device) => device.id)),
        [nonSensorDevices],
    )

    const defaultActionTargets = useMemo(
        () => nonSensorDevices.map((device) => device.id),
        [nonSensorDevices],
    )

    const sensorsById = useMemo(() => {
        return new Map(sensors.map((sensor) => [sensor.id, sensor]))
    }, [sensors])

    useEffect(() => {
        if (!isOpen) return

        if (rule) {
            const ruleTargets =
                (rule.action_target_array ?? []).filter((id) => nonSensorIds.has(id))
            const fallbackRuleTarget =
                typeof rule.action_target === "string" &&
                nonSensorIds.has(rule.action_target)
                    ? [rule.action_target]
                    : []

            setFormData({
                name: rule.name ?? "",
                action: rule.action ?? "start",
                actionTargetArray:
                    ruleTargets.length > 0
                        ? ruleTargets
                        : fallbackRuleTarget.length > 0
                            ? fallbackRuleTarget
                            : defaultActionTargets,
                conditionTree: ensureRootConditionTree(rule.conditions),
            })
            return
        }

        setFormData({
            ...defaultFormData,
            actionTargetArray: defaultActionTargets,
            conditionTree: defaultConditionTree(),
        })
    }, [isOpen, rule, defaultActionTargets, nonSensorIds])

    const handleClose = () => {
        if (loading) return
        setFormData({
            ...defaultFormData,
            actionTargetArray: defaultActionTargets,
            conditionTree: defaultConditionTree(),
        })
        onClose()
    }

    const updateConditionTree = (
        updater: (tree: RuleConditionGroupForm) => RuleConditionGroupForm,
    ) => {
        setFormData((prev) => ({
            ...prev,
            conditionTree: updater(prev.conditionTree),
        }))
    }

    const updateNodeAtPath = (
        path: number[],
        updater: (node: RuleConditionTreeNode) => RuleConditionTreeNode,
    ) => {
        updateConditionTree((tree) => updateTreeNode(tree, path, updater))
    }

    const removeNodeAtPath = (path: number[]) => {
        updateConditionTree((tree) => removeTreeNode(tree, path))
    }

    const addConditionToGroup = (groupPath: number[], type: ConditionEditorType = "sensor") => {
        updateNodeAtPath(groupPath, (node) => {
            if (!isTreeGroupNode(node)) return node
            return {
                ...node,
                conditions: [...node.conditions, defaultConditionByType(type)],
            }
        })
    }

    const addGroupToGroup = (groupPath: number[]) => {
        updateNodeAtPath(groupPath, (node) => {
            if (!isTreeGroupNode(node)) return node
            return {
                ...node,
                conditions: [
                    ...node.conditions,
                    {
                        nodeType: "group",
                        operator: "and",
                        conditions: [defaultSensorCondition()],
                    },
                ],
            }
        })
    }

    const replaceConditionType = (path: number[], nextType: ConditionEditorType) => {
        updateNodeAtPath(path, () => defaultConditionByType(nextType))
    }

    const updateSensorCondition = (
        path: number[],
        patch: Partial<SensorRuleConditionForm>,
    ) => {
        updateNodeAtPath(path, (node) => {
            if (isTreeGroupNode(node) || node.type !== "sensor") return node
            return { ...node, ...patch }
        })
    }

    const updateTimeCondition = (
        path: number[],
        patch: Partial<TimeRuleConditionForm>,
    ) => {
        updateNodeAtPath(path, (node) => {
            if (isTreeGroupNode(node) || node.type !== "time") return node
            return { ...node, ...patch }
        })
    }

    const updateScheduleCondition = (
        path: number[],
        patch: Partial<ScheduleRuleConditionForm>,
    ) => {
        updateNodeAtPath(path, (node) => {
            if (isTreeGroupNode(node) || node.type !== "schedule") return node
            return { ...node, ...patch }
        })
    }

    const handleSensorChange = (path: number[], sensorId: string) => {
        const sensor = sensorsById.get(sensorId)
        const nextMetric = sensor?.sensor_kind?.trim() || ""

        updateSensorCondition(path, {
            sensor_id: sensorId,
            metric: nextMetric,
        })
    }

    const toggleActionTarget = (deviceId: string) => {
        setFormData((prev) => {
            const exists = prev.actionTargetArray.includes(deviceId)
            return {
                ...prev,
                actionTargetArray: exists
                    ? prev.actionTargetArray.filter((id) => id !== deviceId)
                    : [...prev.actionTargetArray, deviceId],
            }
        })
    }

    const handleSave = async () => {
        const trimmedName = formData.name.trim()

        if (!trimmedName) {
            alert("Please fill in the rule name.")
            return
        }

        if (formData.actionTargetArray.length === 0) {
            alert("Please select at least one target device.")
            return
        }

        const hasInvalidCondition = hasInvalidConditionNode(formData.conditionTree)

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
            const conditionsPayload = buildApiConditionNode(formData.conditionTree, true)

            const payload = {
                action_target_array: formData.actionTargetArray,
                name: trimmedName,
                device_group: groupId,
                action: formData.action,
                action_target: formData.actionTargetArray[0] ?? String(groupId),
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

    const renderConditionLeaf = (node: RuleConditionForm, path: number[]) => {
        const pathLabel = path.map((idx) => idx + 1).join(".")

        return (
            <div className="rounded-xl border border-indigo-100 bg-white p-3 space-y-3">
                <div className="flex items-center justify-between">
                    <div className="text-xs font-semibold text-gray-500">
                        Condition {pathLabel}
                    </div>

                    <button
                        type="button"
                        onClick={() => removeNodeAtPath(path)}
                        className="p-1.5 rounded-md hover:bg-red-50 text-red-600 transition-colors"
                        title="Remove condition"
                    >
                        <Trash2 size={14} />
                    </button>
                </div>

                <div>
                    <label className="block text-[10px] font-semibold text-gray-500 uppercase mb-1">
                        Condition type
                    </label>
                    <select
                        className="w-full p-2.5 bg-white border border-gray-300 rounded-xl text-sm outline-none"
                        value={node.type}
                        onChange={(e) =>
                            replaceConditionType(path, e.target.value as ConditionEditorType)
                        }
                    >
                        <option value="sensor">Sensor</option>
                        <option value="time">Time</option>
                        <option value="schedule">Schedule</option>
                    </select>
                </div>

                {node.type === "sensor" ? (
                    <>
                        <div>
                            <label className="block text-[10px] font-semibold text-gray-500 uppercase mb-1">
                                Sensor source
                            </label>
                            <select
                                className="w-full p-2.5 bg-white border border-gray-300 rounded-xl text-sm outline-none"
                                value={node.sensor_id}
                                onChange={(e) => handleSensorChange(path, e.target.value)}
                            >
                                <option value="">Choose sensor device...</option>

                                {sensors.map((sensor) => (
                                    <option key={sensor.id} value={sensor.id}>
                                        {sensor.hardware_id || sensor.id}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                            <div>
                                <label className="block text-[10px] font-semibold text-gray-500 uppercase mb-1">
                                    Metric
                                </label>
                                <input
                                    className="w-full p-2 border border-gray-200 bg-gray-50 rounded-xl text-sm font-mono text-gray-600 cursor-not-allowed"
                                    value={node.metric}
                                    readOnly
                                    disabled
                                    placeholder="Auto from selected sensor"
                                />
                            </div>

                            <div>
                                <label className="block text-[10px] font-semibold text-gray-500 uppercase mb-1">
                                    Comparison
                                </label>
                                <select
                                    className="w-full p-2 border border-gray-300 rounded-xl text-sm font-bold bg-white"
                                    value={node.operator}
                                    onChange={(e) =>
                                        updateSensorCondition(path, {
                                            operator:
                                                e.target
                                                    .value as ConditionComparisonOperator,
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
                            </div>

                            <div>
                                <label className="block text-[10px] font-semibold text-gray-500 uppercase mb-1">
                                    Threshold value
                                </label>
                                <input
                                    type="number"
                                    className="w-full p-2 border border-gray-300 rounded-xl text-sm font-bold"
                                    value={node.value}
                                    placeholder="e.g. 30"
                                    onChange={(e) =>
                                        updateSensorCondition(path, {
                                            value:
                                                e.target.value === ""
                                                    ? ""
                                                    : Number(e.target.value),
                                        })
                                    }
                                />
                            </div>
                        </div>
                    </>
                ) : node.type === "time" ? (
                    <>
                        <div>
                            <label className="block text-[10px] font-semibold text-gray-500 uppercase mb-1">
                                Time operator
                            </label>
                            <select
                                className="w-full p-2.5 bg-white border border-gray-300 rounded-xl text-sm outline-none"
                                value={node.operator}
                                onChange={(e) =>
                                    updateTimeCondition(path, {
                                        operator:
                                            e.target.value as TimeConditionOperator,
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
                        </div>

                        {node.operator === "between" || node.operator === "not_between" ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                <div>
                                    <label className="block text-[10px] font-semibold text-gray-500 uppercase mb-1">
                                        Start time
                                    </label>
                                    <input
                                        type="time"
                                        className="w-full p-2 border border-gray-300 rounded-xl text-sm"
                                        value={node.start}
                                        onChange={(e) =>
                                            updateTimeCondition(path, {
                                                start: e.target.value,
                                            })
                                        }
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-semibold text-gray-500 uppercase mb-1">
                                        End time
                                    </label>
                                    <input
                                        type="time"
                                        className="w-full p-2 border border-gray-300 rounded-xl text-sm"
                                        value={node.end}
                                        onChange={(e) =>
                                            updateTimeCondition(path, {
                                                end: e.target.value,
                                            })
                                        }
                                    />
                                </div>
                            </div>
                        ) : (
                            <div>
                                <label className="block text-[10px] font-semibold text-gray-500 uppercase mb-1">
                                    Time value
                                </label>
                                <input
                                    type="time"
                                    className="w-full p-2 border border-gray-300 rounded-xl text-sm"
                                    value={node.value}
                                    onChange={(e) =>
                                        updateTimeCondition(path, {
                                            value: e.target.value,
                                        })
                                    }
                                />
                            </div>
                        )}
                    </>
                ) : (
                    <>
                        <div>
                            <label className="block text-[10px] font-semibold text-gray-500 uppercase mb-1">
                                Start from date and time
                            </label>
                            <input
                                type="datetime-local"
                                className="w-full p-2 border border-gray-300 rounded-xl text-sm"
                                value={node.anchor}
                                onChange={(e) =>
                                    updateScheduleCondition(path, {
                                        anchor: e.target.value,
                                    })
                                }
                            />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                            <div>
                                <label className="block text-[10px] font-semibold text-gray-500 uppercase mb-1">
                                    Interval unit
                                </label>
                                <select
                                    className="w-full p-2 border border-gray-300 rounded-xl text-sm bg-white"
                                    value={node.interval_unit}
                                    onChange={(e) =>
                                        updateScheduleCondition(path, {
                                            interval_unit:
                                                e.target.value as ScheduleIntervalUnit,
                                        })
                                    }
                                >
                                    <option value="hours">Hours</option>
                                    <option value="days">Days</option>
                                    <option value="weeks">Weeks</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-[10px] font-semibold text-gray-500 uppercase mb-1">
                                    Repeat every
                                </label>
                                <input
                                    type="number"
                                    min={1}
                                    className="w-full p-2 border border-gray-300 rounded-xl text-sm"
                                    value={node.interval_value}
                                    onChange={(e) =>
                                        updateScheduleCondition(path, {
                                            interval_value:
                                                e.target.value === ""
                                                    ? ""
                                                    : Number(e.target.value),
                                        })
                                    }
                                    placeholder="e.g. 2"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-[10px] font-semibold text-gray-500 uppercase mb-1">
                                Trigger window (seconds)
                            </label>
                            <input
                                type="number"
                                min={0}
                                className="w-full p-2 border border-gray-300 rounded-xl text-sm"
                                value={node.window_seconds}
                                onChange={(e) =>
                                    updateScheduleCondition(path, {
                                        window_seconds:
                                            e.target.value === ""
                                                ? ""
                                                : Number(e.target.value),
                                    })
                                }
                                placeholder="e.g. 300"
                            />
                            <p className="mt-1 text-[11px] text-gray-500">
                                Rule is active at each interval for this number of seconds.
                            </p>
                        </div>
                    </>
                )}
            </div>
        )
    }

    const renderConditionNode = (
        node: RuleConditionTreeNode,
        path: number[],
        depth = 0,
    ) => {
        if (isTreeGroupNode(node)) {
            return (
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-[10px] font-bold text-indigo-500 uppercase tracking-wide">
                            {depth === 0 ? "Root group" : `Group ${path.map((idx) => idx + 1).join(".")}`}
                        </div>

                        <div className="flex items-center gap-2">
                            <select
                                className="p-1.5 border border-indigo-200 rounded-lg text-[11px] font-bold bg-white text-indigo-700"
                                value={node.operator}
                                onChange={(e) =>
                                    updateNodeAtPath(path, (currentNode) => {
                                        if (!isTreeGroupNode(currentNode)) return currentNode
                                        return {
                                            ...currentNode,
                                            operator: e.target.value as ConditionLogicalOperator,
                                        }
                                    })
                                }
                            >
                                <option value="and">AND</option>
                                <option value="or">OR</option>
                            </select>

                            {path.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => removeNodeAtPath(path)}
                                    className="p-1.5 rounded-md hover:bg-red-50 text-red-600 transition-colors"
                                    title="Remove group"
                                >
                                    <Trash2 size={14} />
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="ml-1 space-y-3 border-l border-indigo-200 pl-3">
                        {node.conditions.map((child, index) => {
                            const childPath = [...path, index]
                            return (
                                <div key={childPath.join("-")} className="relative">
                                    <div className="absolute -left-3 top-4 h-px w-3 bg-indigo-200" />
                                    {renderConditionNode(child, childPath, depth + 1)}
                                </div>
                            )
                        })}
                    </div>

                    <div className="flex flex-wrap gap-2">
                        <button
                            type="button"
                            onClick={() => addConditionToGroup(path, "sensor")}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-indigo-200 text-indigo-700 hover:bg-indigo-50 text-xs font-semibold"
                        >
                            <Plus size={14} />
                            Add condition
                        </button>

                        <button
                            type="button"
                            onClick={() => addGroupToGroup(path)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-indigo-200 text-indigo-700 hover:bg-indigo-50 text-xs font-semibold"
                        >
                            <Plus size={14} />
                            Add group
                        </button>
                    </div>
                </div>
            )
        }

        return renderConditionLeaf(node, path)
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
                            <span className="text-[11px] text-indigo-500">
                                Nested AND/OR tree
                            </span>
                        </div>

                        {renderConditionNode(formData.conditionTree, [])}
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

                    <div className="pt-2">
                        <label className="block text-[10px] font-bold text-gray-400 uppercase mb-2 text-center">
                            Target devices
                        </label>

                        {nonSensorDevices.length === 0 ? (
                            <p className="text-xs text-gray-500">
                                No controllable devices in this group.
                            </p>
                        ) : (
                            <div className="space-y-2">
                                <details className="group">
                                    <summary className="list-none cursor-pointer border border-gray-300 rounded-xl px-3 py-2 bg-white flex items-center justify-between">
                                        <span className="text-sm text-gray-700">
                                            {formData.actionTargetArray.length > 0
                                                ? `Selected devices: ${formData.actionTargetArray.length}`
                                                : "Select target devices"}
                                        </span>
                                        <span className="text-xs text-gray-500 group-open:rotate-180 transition-transform">
                                            ▼
                                        </span>
                                    </summary>

                                    <div className="mt-2 border border-gray-200 rounded-xl p-3 bg-white space-y-2 max-h-40 overflow-y-auto">
                                        {nonSensorDevices.map((device) => {
                                            const checked = formData.actionTargetArray.includes(device.id)
                                            return (
                                                <label
                                                    key={device.id}
                                                    className="flex items-start gap-2 text-sm text-gray-700 cursor-pointer"
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={checked}
                                                        onChange={() => toggleActionTarget(device.id)}
                                                        className="mt-0.5"
                                                    />
                                                    <span>
                                                        <b>{device.hardware_id || device.id}</b>
                                                        <span className="text-xs text-gray-500"> ({device.type})</span>
                                                    </span>
                                                </label>
                                            )
                                        })}
                                    </div>
                                </details>

                                <p className="text-[11px] text-gray-500 break-words">
                                    {formData.actionTargetArray.length > 0
                                        ? `IDs: ${formData.actionTargetArray.join(", ")}`
                                        : "No devices selected"}
                                </p>
                            </div>
                        )}

                        <p className="mt-1 text-[11px] text-gray-500">
                            Selected: {formData.actionTargetArray.length}
                        </p>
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
