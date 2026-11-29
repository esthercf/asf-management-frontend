import { z } from 'zod'
import { isRealDate } from './helpers'
import { FestivalEventTypeEnum } from '../enums/festival-event-type.enum'

/**
 * Client-side validation for the Programme screen, with the backend's limits:
 *  - a programme: title (1–150), year (2000–2100), event types (none = all), optional place filter (≤150);
 *  - a line: a real date of the programme's year, title (1–200), time text (≤60), details (≤500),
 *    place (≤150), colour (6 hex digits) only when a colour is chosen.
 *
 * Every message is an i18n key under manager.programme.validation.*
 */
const K = 'manager.programme.validation.'

const titleField = (max: number) =>
    z.string().trim().min(1, { message: K + 'titleRequired' }).max(max, { message: K + 'titleTooLong' })

/** The title alone (renaming a programme) */
export const programmeTitleSchema = z.object({ title: titleField(150) })

/** A new programme */
export const programmeFormSchema = z.object({
    title: titleField(150),
    // An empty number box gives '': treated as missing, so it shows "required" rather than a type error
    year: z.preprocess(
        (v) => (v === '' || v === null ? undefined : v),
        z.number({ message: K + 'yearInvalid' }).int({ message: K + 'yearInvalid' })
            .min(2000, { message: K + 'yearInvalid' }).max(2100, { message: K + 'yearInvalid' }),
    ),
    eventTypes: z.array(z.enum(FestivalEventTypeEnum)),
    placeFilter: z.string().trim().max(150, { message: K + 'placeTooLong' }),
})

/** One line, for a programme of this year */
export function programmeEntryFormSchema(year: number) {
    return z
        .object({
            date: z
                .string()
                .min(1, { message: K + 'dateRequired' })
                .refine(isRealDate, { message: K + 'dateInvalid' })
                .refine((d) => d.startsWith(`${year}-`), { message: K + 'dateNotInYear' }),
            title: titleField(200),
            timeText: z.string().trim().max(60, { message: K + 'timeTextTooLong' }),
            details: z.string().trim().max(500, { message: K + 'detailsTooLong' }),
            place: z.string().trim().max(150, { message: K + 'placeTooLong' }),
            hasColour: z.boolean(),
            colorHex: z.string(),
            isDayBanner: z.boolean(),
        })
        // The colour picker gives '#rrggbb'; only checked when a colour is chosen
        .refine((f) => !f.hasColour || /^#?[0-9A-Fa-f]{6}$/.test(f.colorHex), {
            message: K + 'colourInvalid',
            path: ['colorHex'],
            when: () => true,
        })
}