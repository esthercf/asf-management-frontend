import { client } from '../services/http.client'
import { readBlobError } from './useRehearsalOrderApi'
import type {
    CreateProgrammePayload, ProgrammeDto, ProgrammeEntryDto, ProgrammeEntryPayload, ProgrammeViewDto, RefreshSummaryDto,
} from '../types/manager-programme.types'

/** Matches the backend's programme.controller.ts */
export function useManagerProgrammeApi() {
    const base = (id: string) => `/programmes/${encodeURIComponent(id)}`
    const entry = (id: string, entryId: string) => `${base(id)}/entries/${encodeURIComponent(entryId)}`

    function list(): Promise<ProgrammeDto[]> {
        return client.get<ProgrammeDto[]>('/programmes').then(r => r.data)
    }

    function generate(payload: CreateProgrammePayload): Promise<ProgrammeDto> {
        return client.post<ProgrammeDto>('/programmes', payload).then(r => r.data)
    }

    function get(id: string): Promise<ProgrammeViewDto> {
        return client.get<ProgrammeViewDto>(base(id)).then(r => r.data)
    }

    function rename(id: string, title: string): Promise<ProgrammeDto> {
        return client.patch<ProgrammeDto>(base(id), { title }).then(r => r.data)
    }

    function remove(id: string): Promise<void> {
        return client.delete(base(id)).then(() => undefined)
    }

    function refresh(id: string): Promise<RefreshSummaryDto> {
        return client.post<RefreshSummaryDto>(`${base(id)}/refresh`).then(r => r.data)
    }

    function addEntry(id: string, payload: ProgrammeEntryPayload): Promise<ProgrammeEntryDto> {
        return client.post<ProgrammeEntryDto>(`${base(id)}/entries`, payload).then(r => r.data)
    }

    function updateEntry(id: string, entryId: string, payload: ProgrammeEntryPayload): Promise<ProgrammeEntryDto> {
        return client.patch<ProgrammeEntryDto>(entry(id, entryId), payload).then(r => r.data)
    }

    function moveEntry(id: string, entryId: string, date: string, position: number): Promise<void> {
        return client.patch(`${entry(id, entryId)}/move`, { date, position }).then(() => undefined)
    }

    function removeEntry(id: string, entryId: string): Promise<void> {
        return client.delete(entry(id, entryId)).then(() => undefined)
    }

    /** Downloads the programme as Excel, named as the server says */
    async function exportExcel(id: string): Promise<void> {
        const response = await client.request({ url: `${base(id)}/export`, method: 'get', responseType: 'blob' }).catch(readBlobError)
        const disposition = response.headers['content-disposition'] as string | undefined
        const match = disposition?.match(/filename="?([^"]+)"?/)
        const link = document.createElement('a')
        link.href = URL.createObjectURL(response.data as Blob)
        link.download = match?.[1] ?? 'programme.xlsx'
        link.click()
        URL.revokeObjectURL(link.href)
    }

    return { list, generate, get, rename, remove, refresh, addEntry, updateEntry, moveEntry, removeEntry, exportExcel }
}