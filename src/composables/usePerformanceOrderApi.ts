import { client } from '../services/http.client'
import { ContestTypeEnum } from './useContestSettingsApi'

/** What a collision is with (shared by Performance Order and Rehearsals) */
export type CollisionKind = 'performance' | 'rehearsal' | 'masterclass' | 'activity' | 'room' | 'pianist'
export enum PerformanceOrderRowTypeEnum {
  PERFORMANCE = 'performance',
  PAUSE = 'pause',
  LUNCH = 'lunch',
}

export enum PerformanceOrderStatusEnum {
  PENDING_VALIDATION = 'pending_validation',
  VALIDATED = 'validated',
}

/** One performance that overlaps something else of the same student (information only) */
export interface PerformanceCollisionDto {
  studentFullName: string
  date: string
  performance: string // 'HH:MM–HH:MM', from the margin before warm-up to the end of stage time
  otherKind: CollisionKind
  otherLabel: string
  other: string // 'HH:MM–HH:MM'
}

export interface PerformanceOrderEntryDto {
  id: string
  contestType: ContestTypeEnum
  round: string
  category: string | null
  position: number
  dayIndex: number | null
  dayDate: string | null
  rowType: PerformanceOrderRowTypeEnum
  studentId?: string
  accompanistId?: string
  stageDurationMinutes?: number
  durationMinutes?: number
  label?: string
  warmUpTime?: string | null
  readyTime?: string | null
  stageTime?: string | null
  status: PerformanceOrderStatusEnum
  hasConflict?: boolean
  pastEndTime?: boolean
  studentFullName?: string | null
  studentCountryCode?: string | null
  studentTeacherName?: string | null
  studentActive?: boolean | null
  accompanistFullName?: string | null
  accompanistManual?: boolean // chosen by hand (not the day's morning/afternoon pianist)
  accompanistName?: string | null // typed name of a pianist who is not a user
  movedByHand?: boolean // dragged by hand on the board (e.g. into the raffle order)
}

export interface MissingCandidateDto {
  _id: string
  firstnames: string
  surnames: string
  email: string
}

export interface OrderScope {
  contestType: ContestTypeEnum
  round: string
  category?: string | null
}

/**
 * Matches Management's real performance-order.controller.ts endpoints
 * exactly. dayIndex omitted from getFiltered() means "the unassigned
 * pool" — matches the entity's own null-means-unassigned convention.
 * validate()/unvalidate() are per-day now, not per-scope.
 */
export function usePerformanceOrderApi() {
  function scopeQuery(scope: OrderScope): URLSearchParams {
    const q = new URLSearchParams({ contestType: scope.contestType, round: scope.round })
    if (scope.category) q.set('category', scope.category)
    return q
  }

  function generate(scope: OrderScope): Promise<PerformanceOrderEntryDto[]> {
    return client.post<PerformanceOrderEntryDto[]>('/performance-order/generate', scope).then(r => r.data)
  }

  function getFiltered(scope: OrderScope, dayIndex: number | null): Promise<PerformanceOrderEntryDto[]> {
    const q = scopeQuery(scope)
    if (dayIndex !== null) q.set('dayIndex', String(dayIndex))
    return client.get<PerformanceOrderEntryDto[]>(`/performance-order?${q}`).then(r => r.data)
  }

  function moveEntry(id: string, targetDayIndex: number | null, targetPosition: number): Promise<void> {
    const body: { targetDayIndex?: number; targetPosition: number } = { targetPosition }
    if (targetDayIndex !== null) body.targetDayIndex = targetDayIndex
    return client.patch(`/performance-order/${id}/move`, body).then(r => r.data)
  }

  /**
   * The pianist of one performance: a pianist user, or a typed name for someone who is not a user.
   * Neither = back to the day's pianist.
   */
  function setAccompanist(id: string, choice: { accompanistId?: string; accompanistName?: string }): Promise<void> {
    return client.patch(`/performance-order/${id}/accompanist`, choice).then(r => r.data)
  }

  function updateDuration(id: string, minutes: number): Promise<void> {
    return client.patch(`/performance-order/${id}/duration`, { minutes }).then(r => r.data)
  }

  function removeEntry(id: string): Promise<void> {
    return client.delete(`/performance-order/${id}`).then(r => r.data)
  }

  function validate(scope: OrderScope, dayIndex: number): Promise<void> {
    return client.post('/performance-order/validate', { contestType: scope.contestType, round: scope.round, category: scope.category || undefined, dayIndex }).then(r => r.data)
  }

  function unvalidate(scope: OrderScope, dayIndex: number): Promise<void> {
    return client.post('/performance-order/unvalidate', { contestType: scope.contestType, round: scope.round, category: scope.category || undefined, dayIndex }).then(r => r.data)
  }

  function autoFillDays(scope: OrderScope): Promise<void> {
    return client.post('/performance-order/auto-fill', { contestType: scope.contestType, round: scope.round, category: scope.category || undefined }).then(r => r.data)
  }

  function searchMissingCandidates(scope: OrderScope, search?: string): Promise<MissingCandidateDto[]> {
    const q = scopeQuery(scope)
    if (search) q.set('search', search)
    return client.get<MissingCandidateDto[]>(`/performance-order/missing-candidates?${q}`).then(r => r.data)
  }

  function addMissingStudent(scope: OrderScope, targetDayIndex: number, studentId: string): Promise<void> {
    return client.post('/performance-order/add-missing', {
      contestType: scope.contestType, round: scope.round, category: scope.category || undefined, targetDayIndex, studentId,
    }).then(r => r.data)
  }

  function insertPause(
    scope: OrderScope,
    targetDayIndex: number | null,
    position: number,
    durationMinutes: number,
    label: string,
    rowType: 'pause' | 'lunch' = 'pause',
  ): Promise<void> {
    const body: Record<string, unknown> = {
      contestType: scope.contestType, round: scope.round, position, durationMinutes, label, rowType,
    }
    if (scope.category) body.category = scope.category
    if (targetDayIndex !== null) body.targetDayIndex = targetDayIndex
    return client.post('/performance-order/insert-pause', body).then(r => r.data)
  }

  /**
   * Same blob-download pattern used for diplomas/schedules — the
   * endpoint returns a raw .xlsx stream, so axios needs
   * responseType: 'blob' rather than the shared client's normal JSON
   * handling.
   */
  async function exportDay(scope: OrderScope, dayIndex: number, fallbackFilename: string): Promise<void> {
    const q = new URLSearchParams()
    if (scope.category) q.set('category', scope.category)
    const response = await client.request({
      url: `/performance-order/export/${scope.contestType}/${scope.round}/${dayIndex}?${q}`,
      method: 'post',
      responseType: 'blob',
    })
    const blob = response.data as Blob
    const disposition = response.headers['content-disposition'] as string | undefined
    const match = disposition?.match(/filename="?([^"]+)"?/)
    const filename = match?.[1] ?? fallbackFilename

    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = filename
    link.click()
    URL.revokeObjectURL(link.href)
  }

  /** This order's performances that overlap something else of the same student (information only) */
  function getCollisions(scope: OrderScope): Promise<PerformanceCollisionDto[]> {
    const q = new URLSearchParams({ contestType: scope.contestType, round: scope.round })
    if (scope.category) q.set('category', scope.category)
    return client.get<PerformanceCollisionDto[]>(`/performance-order/collisions?${q}`).then(r => r.data)
  }

  async function recalculate(scope: OrderScope): Promise<void> {
    return client.post('/performance-order/recalculate', { contestType: scope.contestType, round: scope.round, category: scope.category || undefined }).then(r => r.data)
  }

  return {
    generate, getFiltered, moveEntry, updateDuration, removeEntry,
    validate, unvalidate, autoFillDays, searchMissingCandidates, addMissingStudent,
    insertPause, exportDay, recalculate, setAccompanist, getCollisions
  }
}