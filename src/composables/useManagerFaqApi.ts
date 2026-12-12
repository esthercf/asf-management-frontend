import { client } from '../services/http.client'
import type { FaqEntryDto, FaqSectionEnum, SaveFaqEntryDto } from '../types/manager-faq.types'

/** Matches Manager's faq.controller.ts (managers only) */
export function useManagerFaqApi() {
    function getAll(): Promise<FaqEntryDto[]> {
        return client.get<FaqEntryDto[]>('/faq').then(r => r.data)
    }

    function create(dto: SaveFaqEntryDto): Promise<FaqEntryDto> {
        return client.post<FaqEntryDto>('/faq', dto).then(r => r.data)
    }

    /** `version` is the one the entry was loaded with: a newer save by someone else is answered 409 */
    function update(id: string, dto: SaveFaqEntryDto, version: number): Promise<FaqEntryDto> {
        return client.patch<FaqEntryDto>(`/faq/${id}`, { ...dto, version }).then(r => r.data)
    }

    function remove(id: string): Promise<void> {
        return client.delete(`/faq/${id}`).then(() => undefined)
    }

    function reorder(section: FaqSectionEnum, ids: string[]): Promise<void> {
        return client.put('/faq/order', { section, ids }).then(() => undefined)
    }

    return { getAll, create, update, remove, reorder }
}