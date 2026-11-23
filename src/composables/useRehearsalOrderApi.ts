import { client } from '../services/http.client'
import { ContestTypeEnum } from './useContestSettingsApi'
import type { CollisionKind, OrderScope } from './usePerformanceOrderApi'

export enum RehearsalOrderRowTypeEnum {
    REHEARSAL = 'rehearsal',
    PAUSE = 'pause',
}

export enum RehearsalOrderStatusEnum {
    PENDING_VALIDATION = 'pending_validation',
    VALIDATED = 'validated',
}

export interface RehearsalDay {
    date: string // 'YYYY-MM-DD'
    startTime: string // 'HH:MM'
    tracks?: { id?: string; roomNumber: number | null; accompanistId: string | null; accompanistName: string | null; label: string | null }[] // absent = the day keeps its tracks
}

/** One track of a day: rehearsals that run in parallel with the other tracks, in their own room and with their own pianist */
export interface RehearsalTrackDto {
    id: string
    roomNumber: number | null
    accompanistId: string | null // a pianist who is a user…
    accompanistName: string | null // …or a typed name
    label: string | null
}

/** The settings of one board (one per contest + round + category) */
export interface RehearsalBoardDto {
    id: string
    contestType: ContestTypeEnum
    round: string
    category: string | null
    days: RehearsalDay[]
    defaultSlotMinutes: number
    defaultPauseMinutes: number
    defaultRoomNumber: number | null
    defaultAccompanistId: string | null // fills the rows that have no pianist
}

/** One row of the board: a student's rehearsal or a pause */
export interface RehearsalOrderEntryDto {
    id: string
    position: number
    dayIndex: number | null // null = not placed on a day yet
    trackId?: string | null // missing = the day's first track
    accompanistOwn?: boolean // the student brings their own pianist (kept whatever the track's pianist)
    rowType: RehearsalOrderRowTypeEnum
    durationMinutes: number
    studentId: string | null
    studentFullName: string | null
    accompanistId: string | null
    accompanistName: string | null // typed name of a pianist who is not a user
    accompanistFullName: string | null // the name to show (user's or typed)
    roomNumber: number | null
    piece: string | null
    label: string | null
    startTime: string | null
    endTime: string | null
    status: RehearsalOrderStatusEnum
}

/** The whole board as the screen shows it */
export interface RehearsalBoardViewDto {
    board: RehearsalBoardDto
    days: { dayIndex: number; date: string; startTime: string; tracks: RehearsalTrackDto[]; rows: RehearsalOrderEntryDto[] }[]
    unplaced: RehearsalOrderEntryDto[]
}


/** One rehearsal that overlaps something else of the same student (information only) */
export interface RehearsalCollisionDto {
    studentFullName: string
    date: string
    rehearsal: string // 'HH:MM–HH:MM'
    otherKind: CollisionKind
    otherLabel: string
    other: string // 'HH:MM–HH:MM'
}

/** The rehearsal list (Excel): categories of one contest and round, each with its piece, and the place */
export interface ExportRehearsalListPayload {
    contestType: ContestTypeEnum
    round: string
    categories: { category: string | null; piece?: string }[]
    place?: string
}

/** Changes to one row; only the fields sent change, null clears the optional ones */
export interface UpdateRehearsalEntryPayload {
    durationMinutes?: number
    accompanistId?: string | null
    accompanistName?: string | null
    roomNumber?: number | null
    piece?: string | null
    label?: string | null
    accompanistOwn?: false // back to the track's pianist (and follow the track from now on)
}
/** The result of importing a rehearsals file into the boards: any error = nothing written */
export interface RehearsalImportResultDto {
    imported: number
    boards: number
    errors: { row: number; reason: string }[]
}
/**
 * A file download asks for a "blob", so when the server answers with an error, that error is a blob
 * too and can't be read. This turns it back into the usual JSON error, then rethrows it, so the screen
 * shows the real message instead of "something went wrong".
 */
export async function readBlobError(error: any): Promise<never> {
    const data = error?.response?.data
    if (data instanceof Blob) {
        try {
            error.response.data = JSON.parse(await data.text())
        } catch {
            // not JSON: leave it, the screen shows the generic message
        }
    }
    throw error
}

/** Matches the backend's rehearsal-order.controller.ts */
export function useRehearsalOrderApi() {
    function scopeQuery(scope: OrderScope): URLSearchParams {
        const q = new URLSearchParams({ contestType: scope.contestType, round: scope.round })
        if (scope.category) q.set('category', scope.category)
        return q
    }

    function getBoardView(scope: OrderScope): Promise<RehearsalBoardViewDto> {
        return client.get<RehearsalBoardViewDto>(`/rehearsal-order?${scopeQuery(scope)}`).then(r => r.data)
    }

    function updateBoard(scope: OrderScope, changes: Partial<Omit<RehearsalBoardDto, 'id' | 'contestType' | 'round' | 'category'>>): Promise<RehearsalBoardDto> {
        return client.patch<RehearsalBoardDto>(`/rehearsal-order/board?${scopeQuery(scope)}`, changes).then(r => r.data)
    }

    function generateFromPerformance(scope: OrderScope): Promise<{ count: number }> {
        return client.post<{ count: number }>(`/rehearsal-order/generate-from-performance?${scopeQuery(scope)}`).then(r => r.data)
    }

    function fillFromRehearsals(scope: OrderScope): Promise<{ count: number }> {
        return client.post<{ count: number }>(`/rehearsal-order/fill-from-rehearsals?${scopeQuery(scope)}`).then(r => r.data)
    }

    function moveEntry(id: string, targetDayIndex: number | null, targetPosition: number, targetTrackId?: string): Promise<void> {
        const body: { targetDayIndex?: number; targetPosition: number; targetTrackId?: string } = { targetPosition }
        if (targetDayIndex !== null) body.targetDayIndex = targetDayIndex
        if (targetDayIndex !== null && targetTrackId) body.targetTrackId = targetTrackId
        return client.patch(`/rehearsal-order/${id}/move`, body).then(r => r.data)
    }

    function updateEntry(id: string, changes: UpdateRehearsalEntryPayload): Promise<void> {
        return client.patch(`/rehearsal-order/${id}`, changes).then(r => r.data)
    }

    function removeEntry(id: string): Promise<void> {
        return client.delete(`/rehearsal-order/${id}`).then(r => r.data)
    }

    function insertPause(scope: OrderScope, dayIndex: number, durationMinutes?: number, label?: string): Promise<void> {
        return client.post(`/rehearsal-order/insert-pause?${scopeQuery(scope)}`, { dayIndex, durationMinutes, label }).then(r => r.data)
    }

    function getCollisions(scope: OrderScope): Promise<RehearsalCollisionDto[]> {
        return client.get<RehearsalCollisionDto[]>(`/rehearsal-order/collisions?${scopeQuery(scope)}`).then(r => r.data)
    }

    /** Imports a rehearsals Excel straight into the boards of one contest and round (all or nothing) */
    function importToBoards(contestType: ContestTypeEnum, round: string, file: File): Promise<RehearsalImportResultDto> {
        const form = new FormData()
        form.append('file', file)
        const q = new URLSearchParams({ contestType, round })
        return client.post<RehearsalImportResultDto>(`/rehearsal-order/import?${q}`, form).then(r => r.data)
    }

    /** Downloads the rehearsal list (Excel), named as the server says */
    async function exportList(payload: ExportRehearsalListPayload): Promise<void> {
        const response = await client.request({
            url: '/rehearsal-order/export',
            method: 'post',
            data: payload,
            responseType: 'blob',
        }).catch(readBlobError)

        const blob = response.data as Blob
        const disposition = response.headers['content-disposition'] as string | undefined
        const match = disposition?.match(/filename="?([^"]+)"?/)
        const link = document.createElement('a')

        link.href = URL.createObjectURL(blob)
        link.download = match?.[1] ?? 'rehearsals.xlsx'
        link.click()

        URL.revokeObjectURL(link.href)
    }

    function validateDay(scope: OrderScope, dayIndex: number): Promise<{ written: number }> {
        return client.post<{ written: number }>(`/rehearsal-order/validate?${scopeQuery(scope)}`, { dayIndex }).then(r => r.data)
    }

    /** Validates every day with rows — all or nothing */
    function validateAll(scope: OrderScope): Promise<{ days: number; written: number; replaced: number }> {
        return client.post(`/rehearsal-order/validate-all?${scopeQuery(scope)}`).then(r => r.data)
    }

    /** Unvalidates every validated day (removing the rehearsals they wrote) */
    function unvalidateAll(scope: OrderScope): Promise<{ days: number; removed: number }> {
        return client.post(`/rehearsal-order/unvalidate-all?${scopeQuery(scope)}`).then(r => r.data)
    }

    function unvalidateDay(scope: OrderScope, dayIndex: number): Promise<void> {
        return client.post(`/rehearsal-order/unvalidate?${scopeQuery(scope)}`, { dayIndex }).then(r => r.data)
    }

    return {
        getBoardView, updateBoard, generateFromPerformance, fillFromRehearsals, exportList,
        moveEntry, updateEntry, removeEntry, insertPause, validateDay, unvalidateDay, getCollisions, validateAll, unvalidateAll, importToBoards
    }
}