
import { z } from 'zod'
import { HH_MM, isRealDate, timeField, wholeNumberField } from './helpers'

/**
 * Client-side validation for the Rehearsals screen.
 * boardSettingsSchema — a board's settings: rehearsal days (real date + HH:MM start, no date twice),
 * minutes per student and pause length (whole, ≥ 1), and an optional default room (whole, ≥ 1).
 *
 * Every message is an i18n key under manager.rehearsalOrder.validation.*
 */
const K = 'manager.rehearsalOrder.validation.'

/**
 * One track of a day (parallel rehearsals): optional label and room, and a pianist (none / from the
 * list / typed name). id '' = a new track (the backend gives it its id); existing ids are sent back as they are.
 */
const trackSchema = z
    .object({
        id: z.string(),
        label: z.string().trim().max(60, { message: K + 'labelTooLong' }),
        roomNumber: z.preprocess(
            (v) => (v === '' || v === null || v === undefined ? null : v),
            z.number({ message: K + 'roomInvalid' }).int({ message: K + 'roomInvalid' }).min(1, { message: K + 'roomInvalid' }).nullable(),
        ),
        pianistChoice: z.enum(['none', 'user', 'name']),
        accompanistId: z.string(),
        accompanistName: z.string().trim().max(100, { message: K + 'pianistNameTooLong' }),
    })
    .superRefine((t, ctx) => {
        if (t.pianistChoice === 'user' && !t.accompanistId) {
            ctx.addIssue({ code: 'custom', message: K + 'pianistUserRequired', path: ['accompanistId'] })
        }
        if (t.pianistChoice === 'name' && !t.accompanistName) {
            ctx.addIssue({ code: 'custom', message: K + 'pianistNameRequired', path: ['accompanistName'] })
        }
    })

const daySchema = z.object({
    date: z
        .string()
        .min(1, { message: K + 'dateRequired' })
        .refine(isRealDate, { message: K + 'dateInvalid' }),
    startTime: timeField({ required: K + 'startRequired', invalid: K + 'timeInvalid' }),
    // Every day has at least one track
    tracks: z.array(trackSchema).min(1, { message: K + 'trackRequired' }),
})

export const boardSettingsSchema = z
    .object({
        days: z.array(daySchema),
        defaultAccompanistId: z.string(), // '' = none
        defaultSlotMinutes: wholeNumberField({ required: K + 'minutesRequired', invalid: K + 'minutesInvalid' }, { min: 1 }),
        defaultPauseMinutes: wholeNumberField({ required: K + 'minutesRequired', invalid: K + 'minutesInvalid' }, { min: 1 }),
        // Optional: empty = no default room
        defaultRoomNumber: z.preprocess(
            (v) => (v === '' || v === null || v === undefined ? null : v),
            z.number({ message: K + 'roomInvalid' }).int({ message: K + 'roomInvalid' }).min(1, { message: K + 'roomInvalid' }).nullable(),
        )
    })
    .superRefine((f, ctx) => {
        // The same date only once (the message goes on its second appearance)
        const seen = new Set<string>()
        f.days.forEach((d, i) => {
            if (!d.date || !HH_MM.test(d.startTime)) return
             if (seen.has(d.date)) ctx.addIssue({ code: 'custom', message: K + 'dateTwice', path: ['days', i, 'date'] })
            seen.add(d.date)
        })

        // Two tracks of one day can't share a room or a pianist (the message goes on the second one)
        f.days.forEach((d, i) => {
            const rooms = new Set<number>()
            const pianists = new Set<string>()
            d.tracks.forEach((t, j) => {
                if (t.roomNumber !== null) {
                    if (rooms.has(t.roomNumber)) ctx.addIssue({ code: 'custom', message: K + 'trackRoomTwice', path: ['days', i, 'tracks', j, 'roomNumber'] })
                    rooms.add(t.roomNumber)
                }
                const pianist = t.pianistChoice === 'user' && t.accompanistId ? `id:${t.accompanistId}`
                    : t.pianistChoice === 'name' && t.accompanistName ? `name:${t.accompanistName.toLowerCase()}`
                        : null
                if (pianist) {
                    const field = t.pianistChoice === 'user' ? 'accompanistId' : 'accompanistName'
                    if (pianists.has(pianist)) ctx.addIssue({ code: 'custom', message: K + 'trackPianistTwice', path: ['days', i, 'tracks', j, field] })
                    pianists.add(pianist)
                }
            })
        })
    })


/**
 * The details window of one row. Student rows: minutes, pianist (none / from the list / typed name),
 * room (optional), piece (optional). Pauses: minutes and label. The chosen pianist option needs its value.
 */
export const rowFormSchema = z
    .object({
        isPause: z.boolean(),
        durationMinutes: wholeNumberField({ required: K + 'minutesRequired', invalid: K + 'minutesInvalid' }, { min: 1 }),
        pianistChoice: z.enum(['track', 'none', 'user', 'name']),
        accompanistId: z.string(),
        accompanistName: z.string().trim().max(100, { message: K + 'pianistNameTooLong' }),
        roomNumber: z.preprocess(
            (v) => (v === '' || v === null || v === undefined ? null : v),
            z.number({ message: K + 'roomInvalid' }).int({ message: K + 'roomInvalid' }).min(1, { message: K + 'roomInvalid' }).nullable(),
        ),
        piece: z.string().trim().max(200, { message: K + 'pieceTooLong' }),
        label: z.string().trim().max(60, { message: K + 'labelTooLong' }),
    })
    .superRefine((f, ctx) => {
        if (f.isPause) return
        if (f.pianistChoice === 'user' && !f.accompanistId) {
            ctx.addIssue({ code: 'custom', message: K + 'pianistUserRequired', path: ['accompanistId'] })
        }
        if (f.pianistChoice === 'name' && !f.accompanistName) {
            ctx.addIssue({ code: 'custom', message: K + 'pianistNameRequired', path: ['accompanistName'] })
        }
    })


/**
 * The export window: at least one category (Youth; Solo always has its one), and typed texts
 * within the backend's limits (place 150, piece 200).
 */
export const exportFormSchema = z.object({
    categories: z.array(z.string()).min(1, { message: K + 'exportCategoryRequired' }),
    placeOther: z.string().trim().max(150, { message: K + 'placeTooLong' }),
    pieceOther: z.record(z.string(), z.string().trim().max(200, { message: K + 'pieceTooLong' })),
})