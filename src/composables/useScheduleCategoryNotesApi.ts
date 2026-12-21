import { client } from '../services/http.client'

/** The lines printed at the bottom of a category's schedules (ALL = on every schedule) */
export function useScheduleCategoryNotesApi() {
    function get(category: string): Promise<string[]> {
        return client.get<{ lines: string[] }>(`/schedule/category-notes/${encodeURIComponent(category)}`)
            .then(r => r.data.lines)
    }
    function save(category: string, lines: string[]): Promise<string[]> {
        return client.put<{ lines: string[] }>(`/schedule/category-notes/${encodeURIComponent(category)}`, { lines })
            .then(r => r.data.lines)
    }
    return { get, save }
}