export class ApiError extends Error {
    status: number
    info?: unknown

    constructor(message: string, status: number, info?: unknown) {
        super(message)
        this.name = "ApiError"
        this.status = status
        this.info = info
    }
}

const API_URL =
    process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ?? "http://localhost:8000"


export type Query = Record<string, string | number | boolean | undefined>


export interface PaginatedResponse<T> {
    count: number
    next: string | null
    previous: string | null
    results: T[]
}

function buildUrl(path: string, query?: Query): string {
    const p = path.startsWith("/") ? path : `/${path}`
    const url = new URL(API_URL + p)

    if (query) {
        for (const [key, value] of Object.entries(query)) {
            if (value === undefined || value === null) continue
            url.searchParams.set(key, String(value))
        }
    }

    return url.toString()
}

function getStoredUserId(): string | null {
    if (typeof window === "undefined") return null

    const userId = window.localStorage.getItem("userId")
    if (!userId) return null

    const trimmed = userId.trim()
    return trimmed.length > 0 ? trimmed : null
}

function makeCurrentUserHeaders(userId?: number | string): HeadersInit {
    const resolvedUserId =
        userId !== undefined ? String(userId).trim() : getStoredUserId()

    if (!resolvedUserId) return {}
    return { "X-User-Id": resolvedUserId }
}

export async function apiFetch<T>(
    path: string,
    options: {
        method?: string
        body?: unknown
        headers?: HeadersInit
        query?: Query
    } = {},
): Promise<T> {
    const { method = "GET", body, headers, query } = options

    const url = buildUrl(path, query)

    const finalHeaders: HeadersInit = {
        "Content-Type": "application/json",
        ...(headers || {}),
    }

    const res = await fetch(url, {
        method,
        headers: finalHeaders,
        body: body !== undefined ? JSON.stringify(body) : undefined,
    })

    const contentType = res.headers.get("content-type") || ""
    const isJson = contentType.includes("application/json")
    const data = isJson ? await res.json() : await res.text()

    if (!res.ok) {
        throw new ApiError(
            `Request failed with status ${res.status}`,
            res.status,
            data,
        )
    }

    return data as T
}

export interface DjangoUser {
    id: number
    name: string
    email: string
    timezone: string
    last_login: string | null
}

export type DjangoDeviceType = "valve" | "bulb" | "door" | "sensor" | "other"

export interface DjangoDeviceGroup {
    id: number
    name: string
    status: any
}

export interface DjangoDevice {
    id: string
    hardware_id: string | null
    address: string | null
    type: DjangoDeviceType
    sensor_kind?: string | null
    effective_config?: any
    created_at?: string
    updated_at?: string
    status?: any | null
    groups?: (number | DjangoDeviceGroup)[]
}


export function getUsers() {
    return apiFetch<DjangoUser[]>("/users/")
}

export function getUser(id: number) {
    return apiFetch<DjangoUser>(`/users/${id}/`)
}

export function getCurrentUser(userId?: number | string) {
    return apiFetch<DjangoUser>("/users/me/", {
        headers: makeCurrentUserHeaders(userId),
    })
}

export interface RegisterPayload {
    name: string
    email: string
    password: string
}

export function registerUser(payload: RegisterPayload) {
    return apiFetch<DjangoUser>("/users/register/", {
        method: "POST",
        body: payload,
    })
}

export interface LoginPayload {
    email: string
    password: string
}

export interface LoginResponse {
    detail: string
    id: number
    email: string
}

export function loginUser(payload: LoginPayload) {
    return apiFetch<LoginResponse>("/users/login/", {
        method: "POST",
        body: payload,
    })
}

// ------- DEVICE GROUPS -------

export interface DjangoDeviceGroup {
    id: number
    name: string
    status: any | null
}

export async function getDeviceGroups(): Promise<DjangoDeviceGroup[]> {
    const data = await apiFetch<any>("/device-groups/")

    if (Array.isArray(data)) {
        return data
    }
    if (data && Array.isArray(data.results)) {
        return data.results
    }
    return []
}

export function getDeviceGroup(id: number) {
    return apiFetch<DjangoDeviceGroup>(`/device-groups/${id}/`)
}

export function createDeviceGroup(payload: { name: string; status?: any }) {
    return apiFetch<DjangoDeviceGroup>("/device-groups/", {
        method: "POST",
        body: payload,
    })
}

export function updateDeviceGroup(
    id: number,
    payload: Partial<{ name: string; status: any }>,
) {
    return apiFetch<DjangoDeviceGroup>(`/device-groups/${id}/`, {
        method: "PUT",
        body: payload,
    })
}

export function deleteDeviceGroup(id: number) {
    return apiFetch<null>(`/device-groups/${id}/`, {
        method: "DELETE",
    })
}

// ------- DEVICES -------

export type DeviceQuery = Query & {
    search?: string
    type?: DjangoDevice["type"]
    page?: number
    page_size?: number
}

export function getDevices(query?: DeviceQuery) {
    return apiFetch<PaginatedResponse<DjangoDevice> | DjangoDevice[]>("/devices/", {
        method: "GET",
        query,
    }).then((data) => {
        if (Array.isArray(data)) {
            return data
        }

        return data.results
    })
}

export function getDevice(id: string) {
    return apiFetch<DjangoDevice>(`/devices/${encodeURIComponent(id)}/`)
}

export interface CreateDevicePayload {
    id: string
    hardware_id?: string | null
    address?: string | null
    type: DjangoDeviceType
    sensor_kind?: string | null
    groups?: number[]
}

export function createDevice(payload: CreateDevicePayload) {
    return apiFetch<DjangoDevice>("/devices/", {
        method: "POST",
        body: payload,
    })
}

export type UpdateDevicePayload = Partial<CreateDevicePayload>

export function updateDevice(id: string, payload: UpdateDevicePayload) {
    return apiFetch<DjangoDevice>(`/devices/${encodeURIComponent(id)}/`, {
        method: "PATCH",
        body: payload,
    })
}

export async function deleteDevice(id: string) {
    return apiFetch<void>(`/devices/${encodeURIComponent(id)}/`, {
        method: "DELETE",
    })
}

export type LogPriority = 10 | 20 | 30 | 40 | 50
export type SystemLogLevel = "debug" | "info" | "warning" | "error" | "critical"

export interface SystemLog {
    id: number
    timestamp: string
    level: SystemLogLevel
    component: string
    message: string
    details?: any
    device?: string | null
    group?: number | null
    group_name?: string | null
    hardware_id?: string | null
    priority?: LogPriority
}

export type SystemLogsQuery = {
    device?: string
    hardware_id?: string
    group?: number
    group_name?: string
    priority?: LogPriority

    ordering?: string
    limit?: number
    offset?: number
}

function priorityToLevel(p: number): SystemLogLevel {
    if (p >= 50) return "critical"
    if (p >= 40) return "error"
    if (p >= 30) return "warning"
    if (p >= 20) return "info"
    return "debug"
}

export async function getSystemLogs(query: SystemLogsQuery = {}) {
    const res = await apiFetch<PaginatedResponse<any>>("/logs/", {
        method: "GET",
        query: {
            ...query,
            ordering: query.ordering ?? "-timestamp",
            limit: query.limit ?? 1000,
            offset: query.offset ?? 0,
        } as any,
    })

    const logs: SystemLog[] = (res.results ?? []).map((l: any) => {
        const level = priorityToLevel(Number(l.priority ?? 20))
        const component = l.group_name ?? l.hardware_id ?? l.device ?? "—"

        return {
            id: l.id,
            timestamp: l.timestamp,
            level,
            component,
            message: l.message,
            details: l.meta ?? null,
            device: l.device ?? null,
            group: l.group ?? null,
            group_name: l.group_name ?? null,
            hardware_id: l.hardware_id ?? null,
            priority: l.priority ?? null,
        }
    })

    return { logs, total: res.count ?? logs.length }
}

export interface DjangoLogEntry {
    id: number
    device: string | null
    group: number | null
    group_name: string | null
    hardware_id: string | null
    message: string
    priority: LogPriority
    timestamp: string
    meta: any | null
}

export interface DjangoPaginated<T> {
    count: number
    next: string | null
    previous: string | null
    results: T[]
}

export type LogsQuery = Query & {
    device?: string
    group?: number
    group_name?: string
    hardware_id?: string
    priority?: LogPriority
    limit?: number
    offset?: number
    ordering?: string
}

export function getLogs(query?: LogsQuery) {
    return apiFetch<DjangoPaginated<DjangoLogEntry>>("/logs/", {
        method: "GET",
        query,
    })
}

export async function getDeviceLogs(device: DjangoDevice, limit = 100) {
    const query: LogsQuery = {
        limit,
        ordering: "-timestamp",
        ...(device.hardware_id ? { hardware_id: device.hardware_id } : { device: device.id }),
    }
    const res = await getLogs(query)
    return res.results
}

export type ConditionComparisonOperator =
    | ">"
    | ">="
    | "<"
    | "<="
    | "=="
    | "!="

export type TimeConditionOperator =
    | ConditionComparisonOperator
    | "between"
    | "not_between"

export type ConditionLogicalOperator = "and" | "or"

export interface SensorConditionNode {
    type?: "sensor"
    device_id: string
    metric: string
    operator: ConditionComparisonOperator
    value: any
}

export interface TimeConditionNode {
    type: "time"
    operator: TimeConditionOperator
    value?: string
    start?: string
    end?: string
}

export type ScheduleIntervalUnit = "hours" | "days" | "weeks"

export interface ScheduleConditionNode {
    type: "schedule"
    anchor: string
    interval_unit: ScheduleIntervalUnit
    interval_value: number
    window_seconds?: number
}

export interface ConditionGroupNode {
    operator: ConditionLogicalOperator
    conditions: ConditionNode[]
}

export type ConditionNode =
    | SensorConditionNode
    | TimeConditionNode
    | ScheduleConditionNode
    | ConditionGroupNode

export interface DjangoConditionRule {
    id: number
    name: string
    device_group: number
    created_by?: number | null
    action: "start" | "end"
    action_target: string
    action_target_array?: string[]
    conditions: ConditionNode
    is_enabled: boolean
    last_result: boolean | null
    last_triggered_at: string | null
    created_at: string
    updated_at: string
}

export interface CreateConditionRulePayload {
    name: string
    device_group: number
    action: "start" | "end"
    action_target: string
    action_target_array?: string[]
    conditions: ConditionNode
    is_enabled?: boolean
}

export type UpdateConditionRulePayload = Partial<CreateConditionRulePayload>

export function getConditionRules(query: Query = {}) {
    return apiFetch<DjangoConditionRule[] | PaginatedResponse<DjangoConditionRule>>(
        "/condition-rules/",
        {
            method: "GET",
            query,
        }
    ).then((data) => {
        if (Array.isArray(data)) return data
        return data.results ?? []
    })
}

export function getConditionRule(id: number) {
    return apiFetch<DjangoConditionRule>(`/condition-rules/${id}/`)
}

export function createConditionRule(payload: CreateConditionRulePayload) {
    return apiFetch<DjangoConditionRule>("/condition-rules/", {
        method: "POST",
        body: payload,
    })
}

export function updateConditionRule(id: number, payload: UpdateConditionRulePayload) {
    return apiFetch<DjangoConditionRule>(`/condition-rules/${id}/`, {
        method: "PATCH",
        body: payload,
    })
}

export function deleteConditionRule(id: number) {
    return apiFetch<void>(`/condition-rules/${id}/`, {
        method: "DELETE",
    })
}

export interface UpdateUserPayload {
    name?: string
    email?: string
    timezone?: string
    password?: string
}

export function updateUser(id: number, payload: UpdateUserPayload) {
    return apiFetch<DjangoUser>(`/users/${id}/`, {
        method: "PATCH",
        body: payload,
    })
}

export function updateCurrentUser(payload: UpdateUserPayload, userId?: number | string) {
    return apiFetch<DjangoUser>("/users/me/", {
        method: "PATCH",
        body: payload,
        headers: makeCurrentUserHeaders(userId),
    })
}

