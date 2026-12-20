import { client } from '../services/http.client'
import type { ShortTermWorkSettingsDto } from '../types/documents.types'
import { readBlobError } from './useRehearsalOrderApi'

/** Matches Manager's documents.controller.ts (Root and Manager only) */
export function useDocumentsApi() {
    /** Empty texts until the values are saved for the first time */
    function getShortTermWorkSettings(): Promise<ShortTermWorkSettingsDto> {
        return client.get<ShortTermWorkSettingsDto>('/documents/short-term-work/settings').then(r => r.data)
    }

    function saveShortTermWorkSettings(dto: ShortTermWorkSettingsDto): Promise<ShortTermWorkSettingsDto> {
        return client.put<ShortTermWorkSettingsDto>('/documents/short-term-work/settings', dto).then(r => r.data)
    }

    /**
 * Sends the artists' Excel and downloads the ZIP of filled notifications. All or nothing: on any
 * wrong row the server answers 400 with context.rows, and nothing is downloaded.
 */
    async function generateShortTermWork(file: File): Promise<void> {
        const formData = new FormData()
        formData.append('file', file)
        const response = await client
            .post('/documents/short-term-work/generate', formData, { responseType: 'blob' })
            .catch(readBlobError)

        const link = document.createElement('a')
        link.href = URL.createObjectURL(response.data as Blob)
        link.download = 'T2G017-notificacions.zip'
        link.click()
        URL.revokeObjectURL(link.href)
    }
    return { getShortTermWorkSettings, saveShortTermWorkSettings, generateShortTermWork }
}