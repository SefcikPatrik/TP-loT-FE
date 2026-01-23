import type { DjangoDevice, DjangoDeviceGroup } from "@/lib/api/api"

export type UiDevice = DjangoDevice & {
    group: string
    created_at: string
    updated_at?: string
}

export function buildGroupMap(groups: DjangoDeviceGroup[]): Record<number, string> {
    const map: Record<number, string> = {}
    groups.forEach((g) => (map[g.id] = g.name))
    return map
}

export function mapDjangoDeviceToUi(d: DjangoDevice, groupMap: Record<number, string>): UiDevice {
    const groupIds = (d as any).groups as number[] | undefined

    const groupNames =
        Array.isArray(groupIds) && groupIds.length > 0
            ? groupIds.map((id) => groupMap[id] ?? `#${id}`).join(", ")
            : "—"

    return {
        ...d,
        group: groupNames,
        created_at: d.created_at ?? "",
        updated_at: d.updated_at,
    }
}

export function getDeviceStatus(status: any | null | undefined) {
    const online = status?.online === true
    return {
        label: online ? "ONLINE" : "OFFLINE",
        cls: online ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800",
        lastSeen: status?.last_seen ? String(status.last_seen) : null,
    }
}

export function priorityToLevel(p: number) {
    if (p >= 50) return "critical"
    if (p >= 40) return "error"
    if (p >= 30) return "warning"
    if (p >= 20) return "info"
    return "debug"
}

export function getLevelColor(level: string) {
    switch (level) {
        case "error":
            return "bg-red-100 text-red-500"
        case "warning":
            return "bg-amber-100 text-amber-800"
        case "info":
            return "bg-blue-100 text-blue-800"
        case "debug":
            return "bg-gray-100 text-gray-800"
        case "critical":
            return "bg-red-500 text-red-200"
        default:
            return "bg-gray-100 text-gray-800"
    }
}
