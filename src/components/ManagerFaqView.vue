<template>
    <div class="page-header">
        <h1>{{ t('manager.faq.title') }}</h1>
        <p class="subtitle">{{ t('manager.faq.subtitle') }}</p>
    </div>

    <div v-if="pageError" class="error-banner"
        style="margin-bottom:1.5rem; display:flex; align-items:center; justify-content:space-between; gap:1rem;">
        <span>⚠️ {{ pageError }}</span>
        <button class="btn btn-secondary btn-sm" @click="pageError = ''">✕</button>
    </div>

    <div class="section-row">
        <button class="btn btn-primary" @click="openCreateModal">+ {{ t('manager.faq.create') }}</button>
    </div>

    <div v-if="loading" class="empty-state">
        <div class="empty-icon">⏳</div>
        <p>{{ t('common.loading') }}</p>
    </div>

    <template v-else>
        <div v-for="section in SECTIONS" :key="section" class="card faq-section">
            <h2 class="section-title">{{ t('manager.faq.sections.' + section) }}</h2>
            <table v-if="entriesOf(section).length" class="data-table">
                <tbody>
                    <tr v-for="(entry, index) in entriesOf(section)" :key="entry.id">
                        <td class="faq-move">
                            <button class="btn btn-secondary btn-sm" :disabled="index === 0 || moving"
                                :aria-label="t('manager.faq.moveUp')" @click="move(section, index, -1)">↑</button>
                            <button class="btn btn-secondary btn-sm"
                                :disabled="index === entriesOf(section).length - 1 || moving"
                                :aria-label="t('manager.faq.moveDown')" @click="move(section, index, 1)">↓</button>
                        </td>
                        <td><strong>{{ titleFor(entry) }}</strong></td>
                        <td>
                            <span class="badge"
                                :class="languageCount(entry) === LANGUAGES.length ? 'badge-green' : 'badge-lav'"
                                :title="t('manager.faq.languagesFilled')">
                                {{ languageCount(entry) }}/{{ LANGUAGES.length }}
                            </span>
                        </td>
                        <td>
                            <div style="display:flex; gap:.5rem; justify-content:flex-end;">
                                <button class="btn btn-secondary btn-sm" @click="openEditModal(entry)">{{
                                    t('common.edit') }}</button>
                                <button class="btn btn-danger btn-sm" @click="removeEntry(entry)">{{ t('common.delete')
                                    }}</button>
                            </div>
                        </td>
                    </tr>
                </tbody>
            </table>
            <div v-else class="empty-state">
                <p>{{ t('manager.faq.empty') }}</p>
            </div>
        </div>
    </template>

    <!-- Create/Edit Modal -->
    <Teleport to="body">
        <div v-if="modalOpen" class="modal-overlay" @click.self="modalOpen = false">
            <div class="modal faq-modal">
                <h2 class="modal-title">{{ editingEntry ? t('manager.faq.editTitle') : t('manager.faq.createTitle') }}
                </h2>

                <div class="form-group">
                    <label class="form-label">{{ t('manager.faq.section') }}</label>
                    <select class="form-input" v-model="form.section">
                        <option v-for="section in SECTIONS" :key="section" :value="section">
                            {{ t('manager.faq.sections.' + section) }}
                        </option>
                    </select>
                </div>

                <div class="faq-tabs" role="tablist">
                    <button v-for="lang in LANGUAGES" :key="lang" type="button" class="faq-tab" role="tab"
                        :class="{ active: activeLanguage === lang, 'has-error': languageHasError(lang) }"
                        :aria-selected="activeLanguage === lang" @click="activeLanguage = lang">
                        {{ LANGUAGE_NAMES[lang] }}<span v-if="isFilled(lang)"> ✓</span>
                    </button>
                </div>

                <div class="form-group">
                    <label class="form-label">{{ t('manager.faq.entryTitle') }}</label>
                    <input class="form-input" :class="{ 'has-error': fieldErrors[fieldKey('title')] }"
                        v-model="form.translations[activeLanguage].title" :maxlength="FAQ_TITLE_MAX" />
                    <span v-if="fieldErrors[fieldKey('title')]" class="field-error">{{ fieldErrors[fieldKey('title')]
                        }}</span>
                </div>

                <div class="form-group">
                    <label class="form-label">{{ t('manager.faq.entryText') }}</label>
                    <textarea class="form-input faq-text" :class="{ 'has-error': fieldErrors[fieldKey('text')] }"
                        rows="9" v-model="form.translations[activeLanguage].text" :maxlength="FAQ_TEXT_MAX"></textarea>
                    <div class="faq-text-footer">
                        <span class="field-hint">{{ t('manager.faq.formatHint') }}</span>
                        <span class="field-hint">{{ form.translations[activeLanguage].text.length }} / {{ FAQ_TEXT_MAX
                            }}</span>
                    </div>
                    <span v-if="fieldErrors[fieldKey('text')]" class="field-error">{{ fieldErrors[fieldKey('text')]
                        }}</span>
                </div>

                <div v-if="formError" class="error-banner">⚠️ {{ formError }}</div>

                <div class="modal-footer">
                    <button class="btn btn-secondary" @click="modalOpen = false">{{ t('common.cancel') }}</button>
                    <button class="btn btn-primary" :disabled="saving" @click="save">
                        <InlineSpinner v-if="saving" />
                        <span v-else>{{ editingEntry ? t('common.save') : t('manager.faq.create') }}</span>
                    </button>
                </div>
            </div>
        </div>
    </Teleport>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { LanguageEnum } from '../enums/user.enum'
import { useManagerFaqApi } from '../composables/useManagerFaqApi'
import { useModalScrollLock } from '../composables/useModalScrollLock'
import { extractErrorMessage } from '../utiles/error.utiles'
import { zodErrorsToFieldMap } from '../utiles/zod.utiles'
import { faqFormSchema } from '../validation/faq.schema'
import { FAQ_TEXT_MAX, FAQ_TITLE_MAX, FaqSectionEnum } from '../types/manager-faq.types'
import type { FaqEntryDto, FaqTranslationDto } from '../types/manager-faq.types'
import InlineSpinner from './InlineSpinner.vue'

const { t, locale } = useI18n()
const api = useManagerFaqApi()

const SECTIONS = [FaqSectionEnum.Rules, FaqSectionEnum.Faq]

/** English first (required), then Manager's own languages, then the rest */
const LANGUAGES: LanguageEnum[] = [
    LanguageEnum.English, LanguageEnum.Catalan, LanguageEnum.Spanish, LanguageEnum.French,
    LanguageEnum.German, LanguageEnum.Italian, LanguageEnum.Portuguese, LanguageEnum.Russian,
    LanguageEnum.Chinese, LanguageEnum.Japanese, LanguageEnum.Korean,
]

/** Each language written in itself, as people look for their own */
const LANGUAGE_NAMES: Record<LanguageEnum, string> = {
    [LanguageEnum.English]: 'English',
    [LanguageEnum.Catalan]: 'Català',
    [LanguageEnum.Spanish]: 'Español',
    [LanguageEnum.French]: 'Français',
    [LanguageEnum.German]: 'Deutsch',
    [LanguageEnum.Italian]: 'Italiano',
    [LanguageEnum.Portuguese]: 'Português',
    [LanguageEnum.Russian]: 'Русский',
    [LanguageEnum.Chinese]: '中文',
    [LanguageEnum.Japanese]: '日本語',
    [LanguageEnum.Korean]: '한국어',
}

/** Manager's interface languages → the language to show titles in */
const UI_LANGUAGE: Record<string, LanguageEnum> = {
    en: LanguageEnum.English, ca: LanguageEnum.Catalan, es: LanguageEnum.Spanish, fr: LanguageEnum.French,
}

// ── List ──────────────────────────────────────────────────────────────────
const entries = ref<FaqEntryDto[]>([])
const loading = ref(false)
const moving = ref(false)
const pageError = ref('')

onMounted(reload)

async function reload() {
    loading.value = true
    try {
        entries.value = await api.getAll()
    } catch (e) {
        pageError.value = extractErrorMessage(e)
    } finally {
        loading.value = false
    }
}

function entriesOf(section: FaqSectionEnum): FaqEntryDto[] {
    return entries.value.filter(e => e.section === section).sort((a, b) => a.order - b.order)
}

/** The title in Manager's current language, or English when not translated */
function titleFor(entry: FaqEntryDto): string {
    const lang = UI_LANGUAGE[locale.value] ?? LanguageEnum.English
    return entry.translations[lang]?.title ?? entry.translations[LanguageEnum.English]?.title ?? ''
}

function languageCount(entry: FaqEntryDto): number {
    return LANGUAGES.filter(l => entry.translations[l]).length
}

/** Swaps an entry with its neighbour and saves the whole section's order */
async function move(section: FaqSectionEnum, index: number, direction: -1 | 1) {
    const list = entriesOf(section)
    const target = index + direction
    if (target < 0 || target >= list.length) return
        ;[list[index], list[target]] = [list[target], list[index]]
    list.forEach((e, i) => { e.order = i }) // shown at once
    moving.value = true
    try {
        await api.reorder(section, list.map(e => e.id))
    } catch (e) {
        pageError.value = extractErrorMessage(e)
    } finally {
        moving.value = false
        await reload() // the real order and the new versions
    }
}

async function removeEntry(entry: FaqEntryDto) {
    if (!confirm(t('manager.faq.deleteConfirm', { title: titleFor(entry) }))) return
    try {
        await api.remove(entry.id)
        await reload()
    } catch (e) {
        pageError.value = extractErrorMessage(e)
    }
}

// ── Create/Edit modal ─────────────────────────────────────────────────────
const modalOpen = ref(false)
const editingEntry = ref<FaqEntryDto | null>(null)
const saving = ref(false)
const formError = ref('')
const activeLanguage = ref<LanguageEnum>(LanguageEnum.English)

interface FormState {
    section: FaqSectionEnum
    /** Every language present in the form (empty = not translated) */
    translations: Record<LanguageEnum, FaqTranslationDto>
}

function emptyTranslations(): Record<LanguageEnum, FaqTranslationDto> {
    return Object.fromEntries(LANGUAGES.map(l => [l, { title: '', text: '' }])) as Record<LanguageEnum, FaqTranslationDto>
}

const form = ref<FormState>({ section: FaqSectionEnum.Rules, translations: emptyTranslations() })

function isFilled(lang: LanguageEnum): boolean {
    const tr = form.value.translations[lang]
    return !!(tr.title.trim() && tr.text.trim())
}

// ── Field messages of the zod validation ──
const fieldErrors = ref<Record<string, string>>({})
const fieldKey = (field: 'title' | 'text') => `translations.${activeLanguage.value}.${field}`
const languageHasError = (lang: LanguageEnum) =>
    !!(fieldErrors.value[`translations.${lang}.title`] || fieldErrors.value[`translations.${lang}.text`])

// Once messages show, re-check on every change so they go away as soon as the text is fixed
watch(form, () => {
    if (Object.keys(fieldErrors.value).length === 0) return
    const result = faqFormSchema.safeParse(form.value)
    fieldErrors.value = result.success ? {} : zodErrorsToFieldMap(result.error, t)
}, { deep: true })
watch(modalOpen, () => {
    fieldErrors.value = {}
})

useModalScrollLock(modalOpen)

function openCreateModal() {
    editingEntry.value = null
    form.value = { section: FaqSectionEnum.Rules, translations: emptyTranslations() }
    activeLanguage.value = LanguageEnum.English
    formError.value = ''
    modalOpen.value = true
}

function openEditModal(entry: FaqEntryDto) {
    editingEntry.value = entry
    const translations = emptyTranslations()
    for (const lang of LANGUAGES) {
        const tr = entry.translations[lang]
        if (tr) translations[lang] = { title: tr.title, text: tr.text }
    }
    form.value = { section: entry.section, translations }
    activeLanguage.value = LanguageEnum.English
    formError.value = ''
    modalOpen.value = true
}

/** Only the filled languages are sent; empty ones mean "not translated" */
const payload = computed(() => ({
    section: form.value.section,
    translations: Object.fromEntries(
        LANGUAGES.filter(isFilled).map(l => [l, {
            title: form.value.translations[l].title.trim(),
            text: form.value.translations[l].text.trim(),
        }]),
    ),
}))

async function save() {
    formError.value = ''
    const result = faqFormSchema.safeParse(form.value)
    if (!result.success) {
        fieldErrors.value = zodErrorsToFieldMap(result.error, t)
        // show the first language that has a problem
        const firstBad = LANGUAGES.find(languageHasError)
        if (firstBad) activeLanguage.value = firstBad
        return
    }
    saving.value = true
    try {
        if (editingEntry.value) {
            await api.update(editingEntry.value.id, payload.value, editingEntry.value.version)
        } else {
            await api.create(payload.value)
        }
        modalOpen.value = false
        await reload()
    } catch (e: any) {
        formError.value = e?.response?.status === 409 ? t('manager.faq.changedByOther') : extractErrorMessage(e)
    } finally {
        saving.value = false
    }
}
</script>

<style scoped>
.faq-section {
    padding: 1.25rem 1.5rem;
    margin-bottom: 1.5rem;
}

.faq-section .section-title {
    margin-bottom: 1rem;
}

.faq-move {
    width: 1%;
    white-space: nowrap;
}

.faq-move .btn {
    margin-right: .25rem;
}

.faq-modal {
    max-width: 720px;
}

.faq-tabs {
    display: flex;
    flex-wrap: wrap;
    gap: .35rem;
    margin-bottom: 1rem;
}

.faq-tab {
    border: 1px solid var(--border);
    background: var(--white);
    border-radius: 999px;
    padding: .3rem .75rem;
    font-size: .8rem;
    font-weight: 700;
    cursor: pointer;
    color: var(--muted);
}

.faq-tab.active {
    background: var(--navy);
    border-color: var(--navy);
    color: var(--white);
}

.faq-tab.has-error {
    border-color: var(--red, #c00);
    color: var(--red, #c00);
}

.faq-tab.active.has-error {
    background: var(--red, #c00);
    color: var(--white);
}

.faq-text {
    resize: vertical;
    font-family: inherit;
    line-height: 1.5;
}

.faq-text-footer {
    display: flex;
    justify-content: space-between;
    gap: 1rem;
    margin-top: .35rem;
}
</style>