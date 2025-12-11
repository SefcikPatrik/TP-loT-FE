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

// ------- TYPY PODĽA TVOJICH MODELov -------

export interface DjangoUser {
    id: number
    name: string
    email: string
    last_login: string | null
}

export interface DjangoDeviceGroup {
    id: number
    name: string
    status: any
}

export interface DjangoDevice {
    id: string
    hardware_id: string | null
    address: string | null
    type: string
    created_at?: string
    updated_at?: string
    groups?: (number | DjangoDeviceGroup)[]
}

// ------- USERS -------

export function getUsers() {
    return apiFetch<DjangoUser[]>("/users/")
}

export function getUser(id: number) {
    return apiFetch<DjangoUser>(`/users/${id}/`)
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
    type: "valve" | "bulb" | "door" | "sensor" | "other"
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
