import { LanguageEnum } from '../enums/user.enum'

/** Same values as asf-shared's FaqSectionEnum */
export enum FaqSectionEnum {
    Rules = 'rules',
    Faq = 'faq',
}

/** Same limits as asf-shared (FAQ_TITLE_MAX / FAQ_TEXT_MAX): keep them in step */
export const FAQ_TITLE_MAX = 150
export const FAQ_TEXT_MAX = 3000

export interface FaqTranslationDto {
    title: string
    text: string
}

export interface FaqEntryDto {
    id: string
    section: FaqSectionEnum
    order: number
    /** English always present; other languages only when translated */
    translations: Partial<Record<LanguageEnum, FaqTranslationDto>>
    version: number
    _updatedAt: string
}

export interface SaveFaqEntryDto {
    section: FaqSectionEnum
    translations: Partial<Record<LanguageEnum, FaqTranslationDto>>
}