"use client"

import { useMemo, useState, type ReactNode } from "react"
import {
    DjangoConditionRule,
    DjangoDevice,
    updateConditionRule,
    type ConditionGroupNode,
    type ConditionNode,
    type ScheduleConditionNode,
    type SensorConditionNode,
    type TimeConditionNode,
} from "@/lib/api/api"
import { Play, StopCircle, Activity, Clock, Pencil, Trash2 } from "lucide-react"

interface AutomationPanelProps {
    rules: DjangoConditionRule[]
    groupDevices: DjangoDevice[]
    loading: boolean
    onEdit: (rule: DjangoConditionRule) => void
    onDelete: (rule: DjangoConditionRule) => void
    onRuleUpdated: (rule: DjangoConditionRule) => void
}

type NodePath = number[]

function formatDateTime(value: string | null | undefined): string {
    if (!value) return "?"

    const parsed = new Date(value)
    if (Number.isNaN(parsed.getTime())) return value

    return parsed.toLocaleString()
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

function formatUnit(unit: unknown, count: number): string {
    const safeUnit = typeof unit === "string" ? unit : "unit"
    if (count === 1) return safeUnit
    return safeUnit.endsWith("s") ? safeUnit : `${safeUnit}s`
}

function formatValue(value: unknown): string {
    if (value === null || value === undefined || value === "") return "?"
    return String(value)
}

function cloneConditionNode(node: ConditionNode): ConditionNode {
    return JSON.parse(JSON.stringify(node)) as ConditionNode
}

function pathKey(path: NodePath): string {
    return path.length === 0 ? "root" : path.join(".")
}

function samePath(a: NodePath, b: NodePath): boolean {
    return pathKey(a) === pathKey(b)
}

function isConditionGroupNode(
    node: ConditionNode | null | undefined,
): node is ConditionGroupNode {
    return (
        !!node &&
        typeof node === "object" &&
        "conditions" in node &&
        Array.isArray(node.conditions)
    )
}

function isTimeConditionNode(node: ConditionNode): node is TimeConditionNode {
    return "type" in node && node.type === "time"
}

function isScheduleConditionNode(node: ConditionNode): node is ScheduleConditionNode {
    return "type" in node && node.type === "schedule"
}

function isSensorConditionNode(node: ConditionNode): node is SensorConditionNode {
    return "device_id" in node
}

function getConditionNodeAtPath(
    root: ConditionNode,
    path: NodePath,
): ConditionNode | null {
    let current: ConditionNode = root
    for (const index of path) {
        if (!isConditionGroupNode(current)) return null
        const next = current.conditions[index]
        if (!next || typeof next !== "object") return null
        current = next
    }
    return current
}

function replaceConditionNodeAtPath(
    root: ConditionNode,
    path: NodePath,
    nextNode: ConditionNode,
): ConditionNode {
    if (path.length === 0) return nextNode

    const walk = (node: ConditionNode, depth: number): ConditionNode => {
        if (!isConditionGroupNode(node)) return node

        const index = path[depth]
        if (index < 0 || index >= node.conditions.length) return node

        const nextConditions = node.conditions.map((child, childIndex) => {
            if (childIndex !== index) return child
            if (depth === path.length - 1) return nextNode
            return walk(child, depth + 1)
        })

        return {
            ...node,
            conditions: nextConditions,
        }
    }

    return walk(root, 0)
}

function timeOperatorLabel(operator: unknown): string {
    switch (operator) {
        case ">":
            return "after"
        case ">=":
            return "at or after"
        case "<":
            return "before"
        case "<=":
            return "at or before"
        case "==":
            return "equals"
        case "!=":
            return "not equal to"
        default:
            return String(operator ?? "?")
    }
}

function validateConditionNode(node: ConditionNode): string | null {
    if (isConditionGroupNode(node)) {
        if (node.operator !== "and" && node.operator !== "or") {
            return "Group operator must be AND or OR."
        }
        if (!Array.isArray(node.conditions) || node.conditions.length === 0) {
            return "Group must contain at least one condition."
        }

        for (let i = 0; i < node.conditions.length; i++) {
            const childError = validateConditionNode(node.conditions[i])
            if (childError) {
                return `Child ${i + 1}: ${childError}`
            }
        }

        return null
    }

    if (isSensorConditionNode(node)) {
        const numericValue = Number(node.value)
        if (!node.device_id) return "Sensor source is required."
        if (!node.metric?.trim()) return "Sensor metric is required."
        if (!Number.isFinite(numericValue)) return "Sensor value must be a number."
        return null
    }

    if (isScheduleConditionNode(node)) {
        const intervalValue = Number(node.interval_value)
        const windowSeconds = Number(node.window_seconds ?? 300)

        if (!node.anchor) return "Schedule start date is required."
        if (!Number.isFinite(intervalValue) || intervalValue <= 0) {
            return "Interval value must be greater than 0."
        }
        if (!Number.isFinite(windowSeconds) || windowSeconds < 0) {
            return "Window seconds must be 0 or greater."
        }
        return null
    }

    if (isTimeConditionNode(node)) {
        if (node.operator === "between" || node.operator === "not_between") {
            if (!node.start || !node.end) return "Start and end time are required."
            return null
        }

        if (!node.value) return "Time value is required."
        return null
    }

    return "Unsupported condition type."
}

function getLeafContent(node: ConditionNode): {
    typeLabel: string
    title: string
    description: string
    style: {
        container: string
        badge: string
        dot: string
    }
} {
    if (isTimeConditionNode(node)) {
        if (node.operator === "between" || node.operator === "not_between") {
            const isBetween = node.operator === "between"
            return {
                typeLabel: "TIME",
                title: "Time window",
                description: isBetween
                    ? `Between ${node.start ?? "?"} and ${node.end ?? "?"}`
                    : `Outside ${node.start ?? "?"} and ${node.end ?? "?"}`,
                style: {
                    container: "border-amber-200 bg-amber-50/60",
                    badge: "bg-amber-100 text-amber-700",
                    dot: "bg-amber-500",
                },
            }
        }

        return {
            typeLabel: "TIME",
            title: "Time condition",
            description: `Time is ${timeOperatorLabel(node.operator)} ${node.value ?? "?"}`,
            style: {
                container: "border-amber-200 bg-amber-50/60",
                badge: "bg-amber-100 text-amber-700",
                dot: "bg-amber-500",
            },
        }
    }

    if (isScheduleConditionNode(node)) {
        const intervalValueRaw = Number(node.interval_value)
        const intervalValue = Number.isFinite(intervalValueRaw) ? intervalValueRaw : 1
        const windowSeconds = Number(node.window_seconds ?? 300)
        const windowValue = Number.isFinite(windowSeconds) ? windowSeconds : 300

        return {
            typeLabel: "SCHEDULE",
            title: "Recurring trigger",
            description: `Starts ${formatDateTime(node.anchor)}. Every ${intervalValue} ${formatUnit(node.interval_unit, intervalValue)} for ${windowValue}s.`,
            style: {
                container: "border-indigo-200 bg-indigo-50/60",
                badge: "bg-indigo-100 text-indigo-700",
                dot: "bg-indigo-500",
            },
        }
    }

    if (isSensorConditionNode(node)) {
        const deviceId = node.device_id ?? "?"
        const metric = node.metric ?? "?"
        const operator = node.operator ?? "?"
        const value = formatValue(node.value)

        return {
            typeLabel: "SENSOR",
            title: `Sensor ${deviceId}`,
            description: `${metric} ${operator} ${value}`,
            style: {
                container: "border-emerald-200 bg-emerald-50/60",
                badge: "bg-emerald-100 text-emerald-700",
                dot: "bg-emerald-500",
            },
        }
    }

    return {
        typeLabel: "UNKNOWN",
        title: "Unknown condition",
        description: "Unsupported condition payload.",
        style: {
            container: "border-gray-200 bg-gray-50",
            badge: "bg-gray-200 text-gray-700",
            dot: "bg-gray-400",
        },
    }
}

function ClickableConditionLeaf({
    node,
    onClick,
}: {
    node: ConditionNode
    onClick?: () => void
}) {
    const content = getLeafContent(node)
    const className = `inline-flex max-w-full items-start gap-2 rounded-md border px-2.5 py-2 text-[11px] shadow-sm ${content.style.container} ${
        onClick ? "cursor-pointer transition hover:-translate-y-px hover:shadow-md" : ""
    }`

    const body = (
        <>
            <span
                className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${content.style.dot}`}
            />
            <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                    <span
                        className={`rounded px-1.5 py-0.5 text-[9px] font-bold tracking-wide ${content.style.badge}`}
                    >
                        {content.typeLabel}
                    </span>
                    <span className="font-semibold text-gray-900 break-words">
                        {content.title}
                    </span>
                </div>
                <div className="mt-0.5 break-words text-gray-700">{content.description}</div>
            </div>
        </>
    )

    if (!onClick) return <div className={className}>{body}</div>
    return (
        <button type="button" onClick={onClick} className={`${className} text-left`}>
            {body}
        </button>
    )
}

function ConditionTree({
    node,
    path = [],
    depth = 0,
    onNodeClick,
    renderNodeEditor,
}: {
    node: ConditionNode | null | undefined
    path?: NodePath
    depth?: number
    onNodeClick?: (path: NodePath, node: ConditionNode) => void
    renderNodeEditor?: (path: NodePath, node: ConditionNode) => ReactNode
}) {
    if (!node || typeof node !== "object") {
        return <div className="text-[11px] text-gray-500 italic">Unknown condition</div>
    }

    if (isConditionGroupNode(node)) {
        const children = node.conditions.filter(
            (child): child is ConditionNode =>
                !!child && typeof child === "object",
        )

        return (
            <div className="flex flex-col items-start gap-2 min-w-max">
                <div className="flex items-start gap-3 min-w-max">
                    <button
                        type="button"
                        onClick={() => onNodeClick?.(path, node)}
                        className="inline-flex w-fit shrink-0 items-center rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-bold tracking-wide text-indigo-700 transition hover:-translate-y-px hover:shadow-sm"
                        title="Edit this condition group"
                    >
                        {node.operator === "or" ? "OR" : "AND"}
                    </button>

                    {children.length === 0 ? (
                        <div className="text-[11px] text-gray-500 italic">No nested conditions</div>
                    ) : (
                        <div className="relative min-w-0 pl-4">
                            <div className="absolute left-0 top-4 bottom-4 w-px bg-gray-300" />
                            <div className="space-y-2">
                                {children.map((child, index) => {
                                    const childPath = [...path, index]
                                    return (
                                        <div key={`${depth}-${index}`} className="relative min-w-0">
                                            <div className="absolute -left-4 top-4 h-px w-4 bg-gray-300" />
                                            <ConditionTree
                                                node={child}
                                                path={childPath}
                                                depth={depth + 1}
                                                onNodeClick={onNodeClick}
                                                renderNodeEditor={renderNodeEditor}
                                            />
                                        </div>
                                    )
                                })}
                            </div>
                        </div>
                    )}
                </div>

                {renderNodeEditor?.(path, node)}
            </div>
        )
    }

    return (
        <div className="flex flex-col items-start gap-2">
            <ClickableConditionLeaf
                node={node}
                onClick={() => onNodeClick?.(path, node)}
            />
            {renderNodeEditor?.(path, node)}
        </div>
    )
}

function getRuleTargets(rule: DjangoConditionRule): string[] {
    if (Array.isArray(rule.action_target_array) && rule.action_target_array.length > 0) {
        return rule.action_target_array
    }

    if (typeof rule.action_target === "string" && rule.action_target.trim().length > 0) {
        return [rule.action_target]
    }

    return []
}

function shortConditionLabel(node: ConditionNode): string {
    if (isConditionGroupNode(node)) return node.operator === "or" ? "OR group" : "AND group"
    if (isSensorConditionNode(node)) return `Sensor ${node.device_id || "?"}`
    if (isTimeConditionNode(node)) return "Time condition"
    if (isScheduleConditionNode(node)) return "Schedule condition"
    return "Unknown condition"
}

export function AutomationPanel({
    rules,
    groupDevices,
    loading,
    onEdit,
    onDelete,
    onRuleUpdated,
}: AutomationPanelProps) {
    const sensors = useMemo(
        () => groupDevices.filter((device) => device.type === "sensor"),
        [groupDevices],
    )

    const sensorsById = useMemo(
        () => new Map(sensors.map((sensor) => [sensor.id, sensor])),
        [sensors],
    )

    const [editingNode, setEditingNode] = useState<{
        ruleId: number
        path: NodePath
    } | null>(null)
    const [draftNode, setDraftNode] = useState<ConditionNode | null>(null)
    const [inlineSaving, setInlineSaving] = useState(false)
    const [inlineError, setInlineError] = useState<string | null>(null)

    const createDefaultNode = (
        kind: "sensor" | "time" | "schedule" | "andGroup" | "orGroup",
    ): ConditionNode => {
        if (kind === "sensor") {
            const firstSensor = sensors[0]
            return {
                type: "sensor",
                device_id: firstSensor?.id ?? "",
                metric: firstSensor?.sensor_kind?.trim() || "value",
                operator: ">",
                value: 0,
            }
        }

        if (kind === "time") {
            return {
                type: "time",
                operator: ">=",
                value: "06:00",
            }
        }

        if (kind === "schedule") {
            const now = new Date()
            now.setSeconds(0, 0)

            return {
                type: "schedule",
                anchor: now.toISOString(),
                interval_unit: "hours",
                interval_value: 1,
                window_seconds: 300,
            }
        }

        return {
            operator: kind === "orGroup" ? "or" : "and",
            conditions: [createDefaultNode("time")],
        }
    }

    const addChildToDraftGroup = (
        kind: "sensor" | "time" | "schedule" | "andGroup" | "orGroup",
    ) => {
        setDraftNode((prev) => {
            if (!prev || !isConditionGroupNode(prev)) return prev
            return {
                ...prev,
                conditions: [...prev.conditions, createDefaultNode(kind)],
            }
        })
    }

    const removeChildFromDraftGroup = (childIndex: number) => {
        setDraftNode((prev) => {
            if (!prev || !isConditionGroupNode(prev)) return prev
            if (prev.conditions.length <= 1) return prev

            return {
                ...prev,
                conditions: prev.conditions.filter((_, idx) => idx !== childIndex),
            }
        })
    }

    if (loading) {
        return <div className="text-xs text-gray-500 animate-pulse">Loading rules...</div>
    }

    if (rules.length === 0) {
        return (
            <div className="text-xs text-gray-500 italic">
                No automation rules are configured for this group.
            </div>
        )
    }

    const isEditingPath = (ruleId: number, path: NodePath): boolean => {
        return !!editingNode && editingNode.ruleId === ruleId && samePath(editingNode.path, path)
    }

    const openInlineEditor = (
        rule: DjangoConditionRule,
        path: NodePath,
        node: ConditionNode,
    ) => {
        if (isEditingPath(rule.id, path)) {
            setEditingNode(null)
            setDraftNode(null)
            setInlineError(null)
            return
        }

        const realNode = getConditionNodeAtPath(rule.conditions, path) ?? node

        setEditingNode({ ruleId: rule.id, path })
        setDraftNode(cloneConditionNode(realNode))
        setInlineError(null)
    }

    const closeInlineEditor = () => {
        if (inlineSaving) return
        setEditingNode(null)
        setDraftNode(null)
        setInlineError(null)
    }

    const saveInlineEditor = async (rule: DjangoConditionRule) => {
        if (!editingNode || !draftNode || editingNode.ruleId !== rule.id) return

        const error = validateConditionNode(draftNode)
        if (error) {
            setInlineError(error)
            return
        }

        setInlineSaving(true)
        setInlineError(null)

        try {
            const nextConditions = replaceConditionNodeAtPath(
                rule.conditions,
                editingNode.path,
                draftNode,
            )

            const savedRule = await updateConditionRule(rule.id, {
                conditions: nextConditions,
            })

            onRuleUpdated(savedRule)
            closeInlineEditor()
        } catch (err: any) {
            console.error("Inline condition update failed:", err)
            setInlineError("Failed to update condition. Please try again.")
        } finally {
            setInlineSaving(false)
        }
    }

    const renderInlineEditor = (rule: DjangoConditionRule, path: NodePath) => {
        if (!isEditingPath(rule.id, path) || !draftNode) return null

        const commonActions = (
            <div className="flex items-center gap-2 pt-1">
                <button
                    type="button"
                    disabled={inlineSaving}
                    onClick={() => void saveInlineEditor(rule)}
                    className="rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                    {inlineSaving ? "Saving..." : "Save"}
                </button>
                <button
                    type="button"
                    disabled={inlineSaving}
                    onClick={closeInlineEditor}
                    className="rounded-md border border-gray-300 px-2.5 py-1 text-[11px] font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-60"
                >
                    Cancel
                </button>
            </div>
        )

        const inlineErrorNode = inlineError ? (
            <div className="text-[11px] text-red-600">{inlineError}</div>
        ) : null

        const rootConvertActions =
            path.length === 0 && !isConditionGroupNode(draftNode) ? (
                <div className="mt-2">
                    <div className="mb-1 block text-[10px] font-semibold uppercase text-gray-500">
                        Need more branches?
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                        <button
                            type="button"
                            onClick={() =>
                                setDraftNode((prev) => {
                                    if (!prev || isConditionGroupNode(prev)) return prev
                                    return {
                                        operator: "and",
                                        conditions: [prev, createDefaultNode("time")],
                                    }
                                })
                            }
                            className="rounded-md border border-indigo-200 px-2 py-1 text-[10px] font-semibold text-indigo-700 hover:bg-indigo-50"
                        >
                            Convert to AND group
                        </button>
                        <button
                            type="button"
                            onClick={() =>
                                setDraftNode((prev) => {
                                    if (!prev || isConditionGroupNode(prev)) return prev
                                    return {
                                        operator: "or",
                                        conditions: [prev, createDefaultNode("time")],
                                    }
                                })
                            }
                            className="rounded-md border border-indigo-200 px-2 py-1 text-[10px] font-semibold text-indigo-700 hover:bg-indigo-50"
                        >
                            Convert to OR group
                        </button>
                    </div>
                </div>
            ) : null

        if (isConditionGroupNode(draftNode)) {
            return (
                <div className="rounded-md border border-indigo-200 bg-white p-2.5 w-full max-w-xl">
                    <div className="text-[10px] font-bold uppercase tracking-wide text-indigo-500">
                        Edit group
                    </div>
                    <div className="mt-2">
                        <label className="mb-1 block text-[10px] font-semibold uppercase text-gray-500">
                            Operator
                        </label>
                        <select
                            value={draftNode.operator}
                            onChange={(e) =>
                                setDraftNode((prev) => {
                                    if (!prev || !isConditionGroupNode(prev)) return prev
                                    return {
                                        ...prev,
                                        operator: e.target.value as "and" | "or",
                                    }
                                })
                            }
                            className="w-full rounded-md border border-gray-300 bg-white p-2 text-xs"
                        >
                            <option value="and">AND</option>
                            <option value="or">OR</option>
                        </select>
                    </div>

                    <div className="mt-2">
                        <div className="mb-1 block text-[10px] font-semibold uppercase text-gray-500">
                            Add child
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                            <button
                                type="button"
                                disabled={sensors.length === 0}
                                onClick={() => addChildToDraftGroup("sensor")}
                                className="rounded-md border border-emerald-200 px-2 py-1 text-[10px] font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
                            >
                                + Sensor
                            </button>
                            <button
                                type="button"
                                onClick={() => addChildToDraftGroup("time")}
                                className="rounded-md border border-amber-200 px-2 py-1 text-[10px] font-semibold text-amber-700 hover:bg-amber-50"
                            >
                                + Time
                            </button>
                            <button
                                type="button"
                                onClick={() => addChildToDraftGroup("schedule")}
                                className="rounded-md border border-indigo-200 px-2 py-1 text-[10px] font-semibold text-indigo-700 hover:bg-indigo-50"
                            >
                                + Schedule
                            </button>
                            <button
                                type="button"
                                onClick={() => addChildToDraftGroup("andGroup")}
                                className="rounded-md border border-indigo-200 px-2 py-1 text-[10px] font-semibold text-indigo-700 hover:bg-indigo-50"
                            >
                                + AND group
                            </button>
                            <button
                                type="button"
                                onClick={() => addChildToDraftGroup("orGroup")}
                                className="rounded-md border border-indigo-200 px-2 py-1 text-[10px] font-semibold text-indigo-700 hover:bg-indigo-50"
                            >
                                + OR group
                            </button>
                        </div>
                    </div>

                    <div className="mt-2">
                        <div className="mb-1 block text-[10px] font-semibold uppercase text-gray-500">
                            Children
                        </div>
                        <div className="space-y-1">
                            {draftNode.conditions.map((child, idx) => (
                                <div
                                    key={`${idx}-${shortConditionLabel(child)}`}
                                    className="flex items-center justify-between rounded-md border border-gray-200 px-2 py-1"
                                >
                                    <span className="text-[11px] text-gray-700">
                                        {idx + 1}. {shortConditionLabel(child)}
                                    </span>
                                    <button
                                        type="button"
                                        disabled={draftNode.conditions.length <= 1}
                                        onClick={() => removeChildFromDraftGroup(idx)}
                                        className="rounded border border-red-200 px-1.5 py-0.5 text-[10px] font-semibold text-red-600 hover:bg-red-50 disabled:opacity-40"
                                    >
                                        Remove
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                    {rootConvertActions}
                    <div className="mt-2">{inlineErrorNode}</div>
                    {commonActions}
                </div>
            )
        }

        if (isSensorConditionNode(draftNode)) {
            return (
                <div className="rounded-md border border-emerald-200 bg-white p-2.5 w-full max-w-2xl">
                    <div className="text-[10px] font-bold uppercase tracking-wide text-emerald-600">
                        Edit sensor condition
                    </div>

                    <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-2">
                        <div>
                            <label className="mb-1 block text-[10px] font-semibold uppercase text-gray-500">
                                Sensor source
                            </label>
                            <select
                                value={draftNode.device_id}
                                onChange={(e) => {
                                    const sensorId = e.target.value
                                    const sensor = sensorsById.get(sensorId)
                                    const metric = sensor?.sensor_kind?.trim() || draftNode.metric
                                    setDraftNode((prev) => {
                                        if (!prev || !isSensorConditionNode(prev)) return prev
                                        return {
                                            ...prev,
                                            device_id: sensorId,
                                            metric,
                                        }
                                    })
                                }}
                                className="w-full rounded-md border border-gray-300 bg-white p-2 text-xs"
                            >
                                <option value="">Choose sensor...</option>
                                {sensors.map((sensor) => (
                                    <option key={sensor.id} value={sensor.id}>
                                        {sensor.hardware_id || sensor.id}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="mb-1 block text-[10px] font-semibold uppercase text-gray-500">
                                Metric
                            </label>
                            <input
                                value={draftNode.metric ?? ""}
                                onChange={(e) =>
                                    setDraftNode((prev) => {
                                        if (!prev || !isSensorConditionNode(prev)) return prev
                                        return { ...prev, metric: e.target.value }
                                    })
                                }
                                className="w-full rounded-md border border-gray-300 bg-white p-2 text-xs"
                            />
                        </div>
                    </div>

                    <div className="mt-2 grid grid-cols-2 gap-2">
                        <div>
                            <label className="mb-1 block text-[10px] font-semibold uppercase text-gray-500">
                                Comparison
                            </label>
                            <select
                                value={draftNode.operator}
                                onChange={(e) =>
                                    setDraftNode((prev) => {
                                        if (!prev || !isSensorConditionNode(prev)) return prev
                                        return {
                                            ...prev,
                                            operator: e.target.value as SensorConditionNode["operator"],
                                        }
                                    })
                                }
                                className="w-full rounded-md border border-gray-300 bg-white p-2 text-xs"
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
                            <label className="mb-1 block text-[10px] font-semibold uppercase text-gray-500">
                                Value
                            </label>
                            <input
                                type="number"
                                value={String(draftNode.value ?? "")}
                                onChange={(e) =>
                                    setDraftNode((prev) => {
                                        if (!prev || !isSensorConditionNode(prev)) return prev
                                        return {
                                            ...prev,
                                            value: e.target.value === "" ? "" : Number(e.target.value),
                                        }
                                    })
                                }
                                className="w-full rounded-md border border-gray-300 bg-white p-2 text-xs"
                            />
                        </div>
                    </div>

                    {rootConvertActions}
                    <div className="mt-2">{inlineErrorNode}</div>
                    {commonActions}
                </div>
            )
        }

        if (isTimeConditionNode(draftNode)) {
            const isRange = draftNode.operator === "between" || draftNode.operator === "not_between"

            return (
                <div className="rounded-md border border-amber-200 bg-white p-2.5 w-full max-w-xl">
                    <div className="text-[10px] font-bold uppercase tracking-wide text-amber-600">
                        Edit time condition
                    </div>

                    <div className="mt-2">
                        <label className="mb-1 block text-[10px] font-semibold uppercase text-gray-500">
                            Operator
                        </label>
                        <select
                            value={draftNode.operator}
                            onChange={(e) =>
                                setDraftNode((prev) => {
                                    if (!prev || !isTimeConditionNode(prev)) return prev
                                    return {
                                        ...prev,
                                        operator: e.target.value as TimeConditionNode["operator"],
                                    }
                                })
                            }
                            className="w-full rounded-md border border-gray-300 bg-white p-2 text-xs"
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

                    <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-2">
                        {isRange ? (
                            <>
                                <div>
                                    <label className="mb-1 block text-[10px] font-semibold uppercase text-gray-500">
                                        Start
                                    </label>
                                    <input
                                        type="time"
                                        value={draftNode.start ?? ""}
                                        onChange={(e) =>
                                            setDraftNode((prev) => {
                                                if (!prev || !isTimeConditionNode(prev)) return prev
                                                return { ...prev, start: e.target.value }
                                            })
                                        }
                                        className="w-full rounded-md border border-gray-300 bg-white p-2 text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-[10px] font-semibold uppercase text-gray-500">
                                        End
                                    </label>
                                    <input
                                        type="time"
                                        value={draftNode.end ?? ""}
                                        onChange={(e) =>
                                            setDraftNode((prev) => {
                                                if (!prev || !isTimeConditionNode(prev)) return prev
                                                return { ...prev, end: e.target.value }
                                            })
                                        }
                                        className="w-full rounded-md border border-gray-300 bg-white p-2 text-xs"
                                    />
                                </div>
                            </>
                        ) : (
                            <div className="md:col-span-2">
                                <label className="mb-1 block text-[10px] font-semibold uppercase text-gray-500">
                                    Time value
                                </label>
                                <input
                                    type="time"
                                    value={draftNode.value ?? ""}
                                    onChange={(e) =>
                                        setDraftNode((prev) => {
                                            if (!prev || !isTimeConditionNode(prev)) return prev
                                            return { ...prev, value: e.target.value }
                                        })
                                    }
                                    className="w-full rounded-md border border-gray-300 bg-white p-2 text-xs"
                                />
                            </div>
                        )}
                    </div>

                    {rootConvertActions}
                    <div className="mt-2">{inlineErrorNode}</div>
                    {commonActions}
                </div>
            )
        }

        if (isScheduleConditionNode(draftNode)) {
            return (
                <div className="rounded-md border border-indigo-200 bg-white p-2.5 w-full max-w-2xl">
                    <div className="text-[10px] font-bold uppercase tracking-wide text-indigo-600">
                        Edit schedule condition
                    </div>

                    <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-2">
                        <div className="md:col-span-2">
                            <label className="mb-1 block text-[10px] font-semibold uppercase text-gray-500">
                                Start from date and time
                            </label>
                            <input
                                type="datetime-local"
                                value={toDateTimeLocalValue(draftNode.anchor)}
                                onChange={(e) =>
                                    setDraftNode((prev) => {
                                        if (!prev || !isScheduleConditionNode(prev)) return prev
                                        return { ...prev, anchor: toIsoUtc(e.target.value) }
                                    })
                                }
                                className="w-full rounded-md border border-gray-300 bg-white p-2 text-xs"
                            />
                        </div>

                        <div>
                            <label className="mb-1 block text-[10px] font-semibold uppercase text-gray-500">
                                Interval unit
                            </label>
                            <select
                                value={draftNode.interval_unit}
                                onChange={(e) =>
                                    setDraftNode((prev) => {
                                        if (!prev || !isScheduleConditionNode(prev)) return prev
                                        return {
                                            ...prev,
                                            interval_unit: e.target.value as ScheduleConditionNode["interval_unit"],
                                        }
                                    })
                                }
                                className="w-full rounded-md border border-gray-300 bg-white p-2 text-xs"
                            >
                                <option value="hours">Hours</option>
                                <option value="days">Days</option>
                                <option value="weeks">Weeks</option>
                            </select>
                        </div>

                        <div>
                            <label className="mb-1 block text-[10px] font-semibold uppercase text-gray-500">
                                Repeat every
                            </label>
                            <input
                                type="number"
                                min={1}
                                value={String(draftNode.interval_value ?? "")}
                                onChange={(e) =>
                                    setDraftNode((prev) => {
                                        if (!prev || !isScheduleConditionNode(prev)) return prev
                                        return {
                                            ...prev,
                                            interval_value:
                                                e.target.value === ""
                                                    ? prev.interval_value
                                                    : Number(e.target.value),
                                        }
                                    })
                                }
                                className="w-full rounded-md border border-gray-300 bg-white p-2 text-xs"
                            />
                        </div>

                        <div className="md:col-span-2">
                            <label className="mb-1 block text-[10px] font-semibold uppercase text-gray-500">
                                Trigger window (seconds)
                            </label>
                            <input
                                type="number"
                                min={0}
                                value={String(draftNode.window_seconds ?? 300)}
                                onChange={(e) =>
                                    setDraftNode((prev) => {
                                        if (!prev || !isScheduleConditionNode(prev)) return prev
                                        return {
                                            ...prev,
                                            window_seconds:
                                                e.target.value === ""
                                                    ? prev.window_seconds ?? 300
                                                    : Number(e.target.value),
                                        }
                                    })
                                }
                                className="w-full rounded-md border border-gray-300 bg-white p-2 text-xs"
                            />
                        </div>
                    </div>

                    <div className="mt-2">{inlineErrorNode}</div>
                    {commonActions}
                </div>
            )
        }

        return null
    }

    return (
        <div className="grid grid-cols-1 gap-3">
            {rules.map((rule) => {
                const targets = getRuleTargets(rule)

                return (
                    <div
                        key={rule.id}
                        className="border border-gray-200 rounded-lg p-3 bg-white shadow-sm hover:border-indigo-300 transition-colors"
                    >
                        <div className="flex justify-between items-start mb-3 gap-3">
                            <div className="flex items-center gap-2 min-w-0">
                                <div
                                    className={`p-1.5 rounded-md ${
                                        rule.is_enabled
                                            ? "bg-indigo-50 text-indigo-600"
                                            : "bg-gray-50 text-gray-400"
                                    }`}
                                >
                                    <Activity size={14} />
                                </div>

                                <span className="font-bold text-sm text-gray-900 truncate">
                                    {rule.name}
                                </span>
                            </div>

                            <div className="flex items-center gap-2 flex-shrink-0">
                                <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                        rule.last_result
                                            ? "bg-green-100 text-green-700 ring-1 ring-green-600/20"
                                            : "bg-gray-100 text-gray-500"
                                    }`}
                                >
                                    {rule.last_result ? "ACTIVE" : "INACTIVE"}
                                </span>

                                <button
                                    type="button"
                                    onClick={() => onEdit(rule)}
                                    className="p-1.5 rounded-md hover:bg-indigo-50 text-indigo-600 transition-colors"
                                    title="Open full editor"
                                >
                                    <Pencil size={14} />
                                </button>

                                <button
                                    type="button"
                                    onClick={() => onDelete(rule)}
                                    className="p-1.5 rounded-md hover:bg-red-50 text-red-600 transition-colors"
                                    title="Delete rule"
                                >
                                    <Trash2 size={14} />
                                </button>
                            </div>
                        </div>

                        <div className="space-y-2 text-[11px] text-gray-600">
                            <div className="flex items-start gap-2">
                                <span className="font-medium text-gray-500 w-16 shrink-0">
                                    Condition:
                                </span>
                                <div className="flex-1 min-w-0">
                                    <div className="rounded-md border border-gray-200 bg-gray-50 p-2 overflow-x-auto">
                                        <div className="flex justify-start min-w-max px-2">
                                            <ConditionTree
                                                node={rule.conditions}
                                                onNodeClick={(path, node) =>
                                                    openInlineEditor(rule, path, node)
                                                }
                                                renderNodeEditor={(path) =>
                                                    renderInlineEditor(rule, path)
                                                }
                                            />
                                        </div>
                                    </div>
                                    <div className="mt-1 text-[10px] text-gray-400">
                                        Click a node to edit inline. Click a group to add leaves or AND/OR subgroups.
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center gap-2">
                                <span className="font-medium text-gray-500 w-16 shrink-0">
                                    Action:
                                </span>
                                <span className="flex items-center gap-1 flex-wrap text-gray-800">
                                    {rule.action === "start" ? (
                                        <Play size={10} className="text-green-600" />
                                    ) : (
                                        <StopCircle size={10} className="text-red-600" />
                                    )}
                                    <b>{rule.action === "start" ? "Turn ON" : "Turn OFF"}</b>
                                    <span>targets:</span>
                                    <code className="bg-gray-100 px-1 rounded">
                                        {targets.length > 0 ? targets.join(", ") : "No targets"}
                                    </code>
                                </span>
                            </div>

                            {rule.last_triggered_at && (
                                <div className="flex items-center gap-2 text-gray-400">
                                    <Clock size={10} />
                                    <span>
                                        Triggered:{" "}
                                        {new Date(rule.last_triggered_at).toLocaleString()}
                                    </span>
                                </div>
                            )}
                        </div>
                    </div>
                )
            })}
        </div>
    )
}
