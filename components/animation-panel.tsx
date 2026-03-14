"use client"

import {
    DjangoConditionRule,
    type ConditionNode,
} from "@/lib/api/api"
import { Play, StopCircle, Activity, Clock, Pencil, Trash2 } from "lucide-react"

interface AutomationPanelProps {
    rules: DjangoConditionRule[]
    loading: boolean
    onEdit: (rule: DjangoConditionRule) => void
    onDelete: (rule: DjangoConditionRule) => void
}

function formatCondition(node: ConditionNode | null | undefined): string {
    if (!node || typeof node !== "object") {
        return "Unknown condition"
    }

    if ("conditions" in node && Array.isArray(node.conditions)) {
        const operator = String(node.operator || "and").toUpperCase()
        const children = node.conditions
            .map((child) => formatCondition(child))
            .filter(Boolean)

        if (!children.length) return "No conditions"
        return `(${children.join(` ${operator} `)})`
    }

    if ("type" in node && node.type === "time") {
        if (node.operator === "between" || node.operator === "not_between") {
            return `time ${node.operator} ${node.start ?? "?"} - ${node.end ?? "?"}`
        }

        return `time ${node.operator ?? "?"} ${node.value ?? "?"}`
    }

    if ("device_id" in node) {
        const deviceId = node.device_id ?? "?"
        const metric = node.metric ?? "?"
        const operator = node.operator ?? "?"
        const value = node.value ?? "?"

        return `${deviceId} • ${metric} ${operator} ${value}`
    }

    return "Unknown condition"
}

export function AutomationPanel({
                                    rules,
                                    loading,
                                    onEdit,
                                    onDelete,
                                }: AutomationPanelProps) {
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

    return (
        <div className="grid grid-cols-1 gap-3">
            {rules.map((rule) => (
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
                                title="Edit rule"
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
                            <div className="text-gray-800 break-words">
                                <code className="bg-gray-100 px-1.5 py-0.5 rounded text-[11px]">
                                    {formatCondition(rule.conditions)}
                                </code>
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            <span className="font-medium text-gray-500 w-16 shrink-0">
                                Action:
                            </span>
                            <span className="flex items-center gap-1 flex-wrap">
                                {rule.action === "start" ? (
                                    <Play size={10} className="text-green-600" />
                                ) : (
                                    <StopCircle size={10} className="text-red-600" />
                                )}
                                <b className="uppercase">{rule.action}</b>
                                <span>on</span>
                                <code className="bg-gray-100 px-1 rounded">
                                    {rule.action_target}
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
            ))}
        </div>
    )
}