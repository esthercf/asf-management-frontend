import { z } from 'zod'
import { LanguageEnum } from '../enums/user.enum'
import { FAQ_TEXT_MAX, FAQ_TITLE_MAX, FaqSectionEnum } from '../types/manager-faq.types'

/**
 * Client-side check of the Rules/FAQ edit window, mirroring Manager's FaqValidator:
 *  - English is required;
 *  - any other language is either left completely empty (= not translated) or has BOTH a title and a text;
 *  - title ≤ 150 and text ≤ 3000 characters.
 * Messages are i18n keys under manager.faq.validation.* ; field paths look like "translations.Spanish.title".
 */
const K = 'manager.faq.validation.'

export const faqFormSchema = z
    .object({
        section: z.enum(FaqSectionEnum),
        translations: z.record(z.string(), z.object({ title: z.string(), text: z.string() })),
    })
    .superRefine((form, ctx) => {
        for (const [language, { title, text }] of Object.entries(form.translations)) {
            const cleanTitle = title.trim()
            const cleanText = text.trim()
            const at = (field: 'title' | 'text') => ['translations', language, field]
            if (!cleanTitle && !cleanText) {
                if (language === LanguageEnum.English) ctx.addIssue({ code: 'custom', path: at('title'), message: K + 'englishRequired' })
                continue
            }
            if (!cleanTitle) ctx.addIssue({ code: 'custom', path: at('title'), message: K + 'titleRequired' })
            if (!cleanText) ctx.addIssue({ code: 'custom', path: at('text'), message: K + 'textRequired' })
            if (cleanTitle.length > FAQ_TITLE_MAX) ctx.addIssue({ code: 'custom', path: at('title'), message: K + 'titleTooLong' })
            if (cleanText.length > FAQ_TEXT_MAX) ctx.addIssue({ code: 'custom', path: at('text'), message: K + 'textTooLong' })
        }
    })

export type FaqFormValues = z.infer<typeof faqFormSchema>