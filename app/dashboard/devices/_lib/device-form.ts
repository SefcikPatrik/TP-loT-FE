import { DjangoDeviceType } from "@/lib/api/api"

type ValidateDeviceFormArgs = {
    id?: string
    hardwareId?: string
    address?: string
    type: DjangoDeviceType
    sensorKind?: string
    selectedGroupIds: number[]
    requireId: boolean
}

type NormalizedDeviceForm = {
    id?: string
    hardware_id: string | null
    address: string | null
    type: DjangoDeviceType
    sensor_kind: string | null
    groups: number[]
}

type DeviceFormValidationResult =
    | { ok: true; data: NormalizedDeviceForm }
    | { ok: false; error: string }

const DEVICE_ID_PATTERN = /^[A-Za-z0-9._:-]+$/

function normalizeGroupIds(groupIds: number[]): number[] {
    return Array.from(
        new Set(
            groupIds.filter((id) => Number.isInteger(id) && id > 0),
        ),
    )
}

export function validateAndNormalizeDeviceForm(
    args: ValidateDeviceFormArgs,
): DeviceFormValidationResult {
    const id = args.id?.trim() ?? ""
    const hardwareId = args.hardwareId?.trim() ?? ""
    const address = args.address?.trim() ?? ""
    const sensorKind = args.sensorKind?.trim() ?? ""
    const groups = normalizeGroupIds(args.selectedGroupIds)

    if (args.requireId) {
        if (!id) return { ok: false, error: "Device ID je povinné." }
        if (id.length > 64) return { ok: false, error: "Device ID môže mať max. 64 znakov." }
        if (!DEVICE_ID_PATTERN.test(id)) {
            return {
                ok: false,
                error: "Device ID môže obsahovať len písmená, čísla a znaky . _ : -",
            }
        }
    }

    if (hardwareId.length > 128) {
        return { ok: false, error: "Hardware ID môže mať max. 128 znakov." }
    }

    if (address.length > 255) {
        return { ok: false, error: "Address môže mať max. 255 znakov." }
    }

    if (/\s/.test(address)) {
        return { ok: false, error: "Address nesmie obsahovať medzery." }
    }

    if (args.type === "sensor") {
        if (!sensorKind) return { ok: false, error: "Sensor kind je povinný pre sensor zariadenie." }
        if (sensorKind.length > 64) {
            return { ok: false, error: "Sensor kind môže mať max. 64 znakov." }
        }
    }

    return {
        ok: true,
        data: {
            id: args.requireId ? id : undefined,
            hardware_id: hardwareId || null,
            address: address || null,
            type: args.type,
            sensor_kind: args.type === "sensor" ? sensorKind || null : null,
            groups,
        },
    }
}
