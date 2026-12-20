<template>
    <div class="page-header">
        <h1>{{ t('manager.documents.title') }}</h1>
        <p class="subtitle">{{ t('manager.documents.subtitle') }}</p>
    </div>

    <div v-if="pageError" class="error-banner"
        style="margin-bottom:1.5rem; display:flex; align-items:center; justify-content:space-between; gap:1rem;">
        <span>⚠️ {{ pageError }}</span>
        <button class="btn btn-secondary btn-sm" @click="pageError = ''">✕</button>
    </div>

    <div v-if="loading" class="empty-state">
        <div class="empty-icon">⏳</div>
        <p>{{ t('common.loading') }}</p>
    </div>

    <div v-else class="card" style="padding:1.25rem 1.5rem;">
        <h2 class="section-title">{{ t('manager.documents.shortTermWork.title') }}</h2>
        <p class="muted-text" style="margin:.25rem 0 1.25rem;">{{ t('manager.documents.shortTermWork.settingsHint') }}
        </p>

        <div class="form-row">
            <div v-for="f in ['companyName', 'cassNumber', 'companyPhone'] as const" :key="f" class="form-group">
                <label class="form-label">{{ t(`manager.documents.shortTermWork.fields.${f}`) }}</label>
                <input class="form-input" :class="{ 'has-error': fieldErrors[f] }" v-model="form[f]" />
                <span v-if="fieldErrors[f]" class="field-error">{{ fieldErrors[f] }}</span>
            </div>
        </div>
        <div class="form-row">
            <div v-for="f in ['workType', 'cnoCode'] as const" :key="f" class="form-group">
                <label class="form-label">{{ t(`manager.documents.shortTermWork.fields.${f}`) }}</label>
                <input class="form-input" :class="{ 'has-error': fieldErrors[f] }" v-model="form[f]" />
                <span v-if="fieldErrors[f]" class="field-error">{{ fieldErrors[f] }}</span>
            </div>
        </div>
        <div class="form-row">
            <div v-for="f in ['startDate', 'endDate'] as const" :key="f" class="form-group">
                <label class="form-label">{{ t(`manager.documents.shortTermWork.fields.${f}`) }}</label>
                <input class="form-input" :class="{ 'has-error': fieldErrors[f] }" v-model="form[f]"
                    placeholder="DD/MM/YYYY" />
                <span v-if="fieldErrors[f]" class="field-error">{{ fieldErrors[f] }}</span>
            </div>
        </div>
        <p class="muted-text" style="margin:-.25rem 0 1rem;">{{ t('manager.documents.shortTermWork.datesHint') }}</p>
        <div class="form-row">
            <div v-for="f in ['workAddress', 'placeAndDate'] as const" :key="f" class="form-group">
                <label class="form-label">{{ t(`manager.documents.shortTermWork.fields.${f}`) }}</label>
                <input class="form-input" :class="{ 'has-error': fieldErrors[f] }" v-model="form[f]" />
                <span v-if="fieldErrors[f]" class="field-error">{{ fieldErrors[f] }}</span>
            </div>
        </div>

        <div style="display:flex; align-items:center; gap:1rem; margin-top:.5rem;">
            <button class="btn btn-primary" :disabled="saving" @click="save">
                <InlineSpinner v-if="saving" />
                <span v-else>{{ t('common.save') }}</span>
            </button>
            <span v-if="savedOk" class="badge badge-green">✓ {{ t('manager.documents.shortTermWork.saved') }}</span>
        </div>
    </div>
    <div v-if="!loading" class="card" style="padding:1.25rem 1.5rem; margin-top:1.5rem;">
        <h2 class="section-title">{{ t('manager.documents.shortTermWork.generateTitle') }}</h2>
        <p class="muted-text" style="margin:.25rem 0 1rem;">{{ t('manager.documents.shortTermWork.generateHint') }}</p>

        <button class="btn btn-primary" :disabled="generating" @click="fileInput?.click()">
            <InlineSpinner v-if="generating" />
            <span v-else>📥 {{ t('manager.documents.shortTermWork.generate') }}</span>
        </button>
        <input ref="fileInput" type="file" accept=".xlsx" style="display:none;" @change="onFileSelected" />

        <ul v-if="rowErrors.length > 0" class="import-errors">
            <li v-for="err in rowErrors" :key="err.row">
                {{ t('manager.users.importRow', { row: err.row }) }}: {{ err.reason }}
            </li>
        </ul>
    </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import InlineSpinner from './InlineSpinner.vue'
import { useDocumentsApi } from '../composables/useDocumentsApi'
import type { DocumentRowError, ShortTermWorkSettingsDto } from '../types/documents.types'
import { shortTermWorkSettingsSchema } from '../validation/short-term-work.schema'
import { zodErrorsToFieldMap } from '../utiles/zod.utiles'
import { extractErrorMessage } from '../utiles/error.utiles'

const { t } = useI18n()
const api = useDocumentsApi()

const loading = ref(true)
const saving = ref(false)
const savedOk = ref(false)
const pageError = ref('')
const fieldErrors = ref<Record<string, string>>({})

const form = ref<ShortTermWorkSettingsDto>({
    companyName: '', cassNumber: '', companyPhone: '', workType: '', cnoCode: '',
    startDate: '', endDate: '', workAddress: '', placeAndDate: '',
})

onMounted(async () => {
    try {
        form.value = await api.getShortTermWorkSettings()
    } catch (e) {
        pageError.value = extractErrorMessage(e)
    } finally {
        loading.value = false
    }
})

async function save() {
    savedOk.value = false
    pageError.value = ''
    fieldErrors.value = {}

    const result = shortTermWorkSettingsSchema.safeParse(form.value)
    if (!result.success) {
        fieldErrors.value = zodErrorsToFieldMap(result.error, t)
        return
    }

    saving.value = true
    try {
        form.value = await api.saveShortTermWorkSettings(result.data)
        savedOk.value = true
    } catch (e) {
        pageError.value = extractErrorMessage(e)
    } finally {
        saving.value = false
    }

}

// ── Generate: the artists' Excel → a ZIP of filled notifications ──
const fileInput = ref<HTMLInputElement | null>(null)
const generating = ref(false)
const rowErrors = ref<DocumentRowError[]>([])

async function onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement
    const file = input.files?.[0]
    if (!file) return

    generating.value = true
    rowErrors.value = []
    pageError.value = ''
    try {
        await api.generateShortTermWork(file)
    } catch (e: any) {
        const rows = e?.response?.data?.context?.rows
        if (Array.isArray(rows)) rowErrors.value = rows
        pageError.value = extractErrorMessage(e)
    } finally {
        generating.value = false
        input.value = ''  // lets the same file be chosen again after fixing it
    }
}
</script>
<style scoped>
.import-errors {
    margin: .75rem 0 0;
    padding-left: 1.25rem;
    font-size: .85rem;
    color: var(--red, #c00);
}
</style>