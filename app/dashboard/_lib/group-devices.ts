import { DjangoDevice, DjangoDeviceGroup, DjangoDeviceType } from "@/lib/api/api"

export type DeviceGroupOverall = "ok" | "warning" | "error"
export type DeviceTypeFilter = "all" | DjangoDeviceType
export type StatusFilter = "all" | DeviceGroupOverall

export type DeviceGroupStatus = {
    overall?: DeviceGroupOverall
    last_updated?: string
    [key: string]: unknown
}

export type UiDeviceGroup = DjangoDeviceGroup & {
    devices: DjangoDevice[]
    computed_overall: DeviceGroupOverall
    computed_last_updated: string | null
    onlineCount: number
    offlineCount: number
}

export function getDeviceOnline(device: DjangoDevice | null | undefined): boolean {
    return device?.status?.online === true
}

export function getDeviceLastSeen(device: DjangoDevice | null | undefined): string | null {
    const v = device?.status?.last_seen
    return v ? String(v) : null
}

export function computeGroupOverall(
    group: DjangoDeviceGroup,
    devices: DjangoDevice[],
): DeviceGroupOverall {
    const st = group.status as DeviceGroupStatus | null | undefined
    if (st?.overall === "ok" || st?.overall === "warning" || st?.overall === "error") {
        return st.overall
    }

    if (!devices.length) return "ok"

    const offlineCount = devices.filter((d) => !getDeviceOnline(d)).length
    if (offlineCount === devices.length) return "error"
    if (offlineCount > 0) return "warning"
    return "ok"
}

export function computeGroupLastUpdated(
    group: DjangoDeviceGroup,
    devices: DjangoDevice[],
): string | null {
    const st = group.status as DeviceGroupStatus | null | undefined
    if (st?.last_updated) return String(st.last_updated)

    const lastSeenDates = devices
        .map((d) => getDeviceLastSeen(d))
        .filter(Boolean)
        .map((iso) => new Date(iso as string).getTime())
        .filter((t) => !Number.isNaN(t))

    if (lastSeenDates.length) {
        const max = Math.max(...lastSeenDates)
        return new Date(max).toISOString()
    }

    return null
}

export function getStatusColor(status: DeviceGroupOverall): string {
    switch (status) {
        case "ok":
            return "bg-green-100 text-green-800"
        case "warning":
            return "bg-amber-100 text-amber-800"
        case "error":
            return "bg-red-100 text-red-800"
        default:
            return "bg-gray-100 text-gray-800"
    }
}

export function priorityToLevel(p: number): string {
    if (p >= 50) return "CRITICAL"
    if (p >= 40) return "ERROR"
    if (p >= 30) return "WARNING"
    if (p >= 20) return "INFO"
    return "DEBUG"
}

export function levelDot(level: string): string {
    switch (level) {
        case "CRITICAL":
            return "bg-red-500"
        case "ERROR":
            return "bg-red-500"
        case "WARNING":
            return "bg-amber-500"
        case "INFO":
            return "bg-blue-500"
        default:
            return "bg-gray-500"
    }
}

export function formatEffectiveConfig(device: DjangoDevice | null | undefined): string {
    const cfg = device?.effective_config
    if (!cfg || typeof cfg !== "object") return "—"

    const entries = Object.entries(cfg).slice(0, 4)
    if (!entries.length) return "—"

    return entries.map(([k, v]) => `${k}: ${String(v)}`).join(" • ")
}
