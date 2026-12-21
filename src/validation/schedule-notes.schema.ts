import { z } from 'zod'

const K = 'manager.scheduleGen.validation.'

/** The same limits as the backend: at most 10 lines, each at most 200 characters */
export const scheduleNotesSchema = z
    .array(z.string().max(200, { message: K + 'noteLineTooLong' }))
    .max(10, { message: K + 'tooManyNoteLines' })