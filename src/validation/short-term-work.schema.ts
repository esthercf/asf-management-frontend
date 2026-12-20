import { z } from 'zod'

/**
 * Client-side validation of the shared values of the short-term work notification. Mirrors the
 * backend (SaveShortTermWorkSettingsDto + ShortTermWorkValidator): every field required, the same
 * maximum lengths, real DD/MM/YYYY dates and an end that is not before the start.
 * Messages are i18n keys under manager.documents.validation.*
 */
const K = 'manager.documents.validation.'

/** DD/MM/YYYY → the day as a number, or null when it is not a real calendar date */
function parseDayMonthYear(text: string): number | null {
    const m = text.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
    if (!m) return null
    const [day, month, year] = [Number(m[1]), Number(m[2]), Number(m[3])]
    const date = new Date(Date.UTC(year, month - 1, day))
    const real = date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
    return real ? date.getTime() : null
}

const required = (max: number) =>
    z.string().trim().min(1, { message: K + 'required' }).max(max, { message: K + 'tooLong' })

/** Optional default date: empty, or a real DD/MM/YYYY date */
const optionalDayMonthYear = z.string().trim().refine((v) => v === '' || parseDayMonthYear(v) !== null, { message: K + 'dateInvalid' })

export const shortTermWorkSettingsSchema = z
    .object({
        companyName: required(120),
        cassNumber: required(30),
        companyPhone: required(30),
        workType: required(200),
        cnoCode: required(20),
        startDate: optionalDayMonthYear,
        endDate: optionalDayMonthYear,
        workAddress: required(200),
        placeAndDate: required(120),
    })
    .superRefine((f, ctx) => {
        const start = parseDayMonthYear(f.startDate)
        const end = parseDayMonthYear(f.endDate)
        if (start !== null && end !== null && end < start) {
            ctx.addIssue({ code: 'custom', path: ['endDate'], message: K + 'endBeforeStart' })
        }
    })
