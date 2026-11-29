import type { FestivalEventTypeEnum } from '../enums/festival-event-type.enum'

/** Matches the backend's ProgrammeResponseDto */
export interface ProgrammeDto {
    id: string
    title: string
    year: number
    eventTypes: FestivalEventTypeEnum[] // empty = every type
    placeFilter: string | null
    _createdAt: string
    _updatedAt: string | null
}

/** One line of a programme (matches ProgrammeEntryResponseDto) */
export interface ProgrammeEntryDto {
    id: string
    date: string // 'YYYY-MM-DD'
    position: number
    startMinutes: number | null
    timeText: string | null
    title: string
    details: string | null
    place: string | null
    colorHex: string | null // 6 hex digits, no '#'
    isDayBanner: boolean
    sourceEventIds: string[] // empty = added by hand
    editedByHand: boolean
    sourceEventMissing: boolean
}

export interface ProgrammeViewDto {
    programme: ProgrammeDto
    entries: ProgrammeEntryDto[]
}

export interface CreateProgrammePayload {
    title: string
    year: number
    eventTypes: FestivalEventTypeEnum[]
    placeFilter?: string | null
}

/** The content of a line (title required when adding; only what changes when editing) */
export interface ProgrammeEntryPayload {
    date?: string // only when adding
    title?: string
    timeText?: string | null
    details?: string | null
    place?: string | null
    colorHex?: string | null
    isDayBanner?: boolean
}

export interface RefreshSummaryDto {
    updated: number
    added: number
    markedMissing: number
    keptByHand: number
}