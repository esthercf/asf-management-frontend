<template>
    <ManagerProgrammeBoard v-if="openId" :programme-id="openId" @back="closeProgramme" />
    <template v-else>
        <div class="page-header">
            <h1>{{ t('manager.programme.title') }}</h1>
            <p class="subtitle">{{ t('manager.programme.subtitle') }}</p>
        </div>

        <div v-if="pageError" class="error-banner"
            style="margin-bottom:1.5rem; display:flex; align-items:center; justify-content:space-between; gap:1rem;">
            <span>⚠️ {{ pageError }}</span>
            <button class="btn btn-secondary btn-sm" @click="pageError = ''">✕</button>
        </div>

        <div class="section-row">
            <button class="btn btn-primary" @click="openNew">+ {{ t('manager.programme.new') }}</button>
        </div>

        <div v-if="loading" class="empty-state">
            <div class="empty-icon">⏳</div>
            <p>{{ t('common.loading') }}</p>
        </div>

        <div v-else class="card" style="overflow:hidden;">
            <table class="data-table">
                <thead>
                    <tr>
                        <th>{{ t('manager.programme.columns.title') }}</th>
                        <th>{{ t('manager.programme.columns.year') }}</th>
                        <th>{{ t('manager.programme.columns.types') }}</th>
                        <th>{{ t('manager.programme.columns.place') }}</th>
                        <th>{{ t('manager.programme.columns.updated') }}</th>
                        <th>{{ t('manager.programme.columns.actions') }}</th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="p in programmes" :key="p.id">
                        <td><strong>{{ p.title }}</strong></td>
                        <td>{{ p.year }}</td>
                        <td>{{ typesText(p.eventTypes) }}</td>
                        <td>{{ p.placeFilter || '—' }}</td>
                        <td>{{ formatDate(p._updatedAt ?? p._createdAt) }}</td>
                        <td>
                            <div style="display:flex; gap:.5rem;">
                                <button class="btn btn-primary btn-sm" @click="openId = p.id">{{
                                    t('manager.programme.open')
                                    }}</button>
                                <button class="btn btn-secondary btn-sm" @click="openRename(p)">{{
                                    t('manager.programme.rename') }}</button>
                                <button class="btn btn-danger btn-sm" :disabled="busyId === p.id"
                                    @click="removeProgramme(p)">
                                    {{ t('common.delete') }}
                                </button>
                            </div>
                        </td>
                    </tr>
                </tbody>
            </table>
            <div v-if="programmes.length === 0" class="empty-state">
                <div class="empty-icon">🗒️</div>
                <p>{{ t('manager.programme.empty') }}</p>
            </div>
        </div>
    </template>
    <!-- New programme: generated from the festival events -->
    <Teleport to="body">
        <div v-if="newOpen" class="modal-overlay" @click.self="newOpen = false">
            <div class="modal">
                <h2 class="modal-title">{{ t('manager.programme.newTitle') }}</h2>
                <p class="muted-text">{{ t('manager.programme.newHint') }}</p>

                <div class="form-group">
                    <label class="form-label">{{ t('manager.programme.columns.title') }}</label>
                    <input class="form-input" maxlength="150" :class="{ 'has-error': newErrors.title }"
                        v-model="newForm.title" :placeholder="t('manager.programme.titlePlaceholder')" />
                    <span v-if="newErrors.title" class="field-error">{{ newErrors.title }}</span>
                </div>

                <div class="form-row">
                    <div class="form-group">
                        <label class="form-label">{{ t('manager.programme.columns.year') }}</label>
                        <input class="form-input" type="number" min="2000" max="2100"
                            :class="{ 'has-error': newErrors.year }" v-model.number="newForm.year" />
                        <span v-if="newErrors.year" class="field-error">{{ newErrors.year }}</span>
                    </div>
                    <div class="form-group">
                        <label class="form-label">{{ t('manager.programme.columns.place') }}</label>
                        <input class="form-input" maxlength="150" :class="{ 'has-error': newErrors.placeFilter }"
                            v-model="newForm.placeFilter" :placeholder="t('manager.programme.placePlaceholder')" />
                        <span v-if="newErrors.placeFilter" class="field-error">{{ newErrors.placeFilter }}</span>
                    </div>
                </div>

                <div class="form-group">
                    <label class="form-label">{{ t('manager.programme.typesLabel') }}</label>
                    <div style="display:flex; flex-wrap:wrap; gap:.4rem 1.2rem;">
                        <label v-for="ty in eventTypeOptions" :key="ty" class="check-row">
                            <input type="checkbox" :value="ty" v-model="newForm.eventTypes" />
                            {{ t(`manager.festivalEvents.types.${ty}`) }}
                        </label>
                    </div>
                    <span class="field-hint">{{ t('manager.programme.typesHint') }}</span>
                </div>

                <div v-if="newError" class="error-banner">⚠️ {{ newError }}</div>
                <div class="modal-footer">
                    <button class="btn btn-secondary" @click="newOpen = false">{{ t('common.cancel') }}</button>
                    <button class="btn btn-primary" :disabled="saving" @click="createProgramme">
                        <InlineSpinner v-if="saving" />
                        <span v-else>{{ t('manager.programme.generate') }}</span>
                    </button>
                </div>
            </div>
        </div>
    </Teleport>

    <!-- Rename -->
    <Teleport to="body">
        <div v-if="renaming" class="modal-overlay" @click.self="renaming = null">
            <div class="modal">
                <h2 class="modal-title">{{ t('manager.programme.renameTitle') }}</h2>
                <div class="form-group">
                    <label class="form-label">{{ t('manager.programme.columns.title') }}</label>
                    <input class="form-input" maxlength="150" :class="{ 'has-error': renameErrors.title }"
                        v-model="renameTitle" />
                    <span v-if="renameErrors.title" class="field-error">{{ renameErrors.title }}</span>
                </div>
                <div v-if="renameError" class="error-banner">⚠️ {{ renameError }}</div>
                <div class="modal-footer">
                    <button class="btn btn-secondary" @click="renaming = null">{{ t('common.cancel') }}</button>
                    <button class="btn btn-primary" :disabled="saving" @click="saveRename">
                        <InlineSpinner v-if="saving" />
                        <span v-else>{{ t('common.save') }}</span>
                    </button>
                </div>
            </div>
        </div>
    </Teleport>
</template>

<script setup lang="ts">
import ManagerProgrammeBoard from './ManagerProgrammeBoard.vue'
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import InlineSpinner from './InlineSpinner.vue'
import { extractErrorMessage } from '../utiles/error.utiles'
import { zodErrorsToFieldMap } from '../utiles/zod.utiles'
import { useModalScrollLock } from '../composables/useModalScrollLock'
import { useManagerProgrammeApi } from '../composables/useManagerProgrammeApi'
import { programmeFormSchema, programmeTitleSchema } from '../validation/programme.schema'
import { FestivalEventTypeEnum } from '../enums/festival-event-type.enum'
import type { ProgrammeDto } from '../types/manager-programme.types'

const { t, locale } = useI18n()
const api = useManagerProgrammeApi()
const eventTypeOptions = Object.values(FestivalEventTypeEnum)

const programmes = ref<ProgrammeDto[]>([])
const loading = ref(false)
const pageError = ref('')
const busyId = ref<string | null>(null)
const saving = ref(false)
/** The programme open in the board (null = the list) */
const openId = ref<string | null>(null)

function closeProgramme() {
    openId.value = null
    reload() // titles or dates may have changed
}
onMounted(reload)

async function reload() {
    loading.value = true
    try {
        programmes.value = await api.list()
    } catch (e) {
        pageError.value = extractErrorMessage(e)
    } finally {
        loading.value = false
    }
}

/** The types a programme was made from; none chosen = all */
function typesText(types: FestivalEventTypeEnum[]): string {
    return types.length === 0
        ? t('manager.programme.allTypes')
        : types.map(ty => t(`manager.festivalEvents.types.${ty}`)).join(', ')
}

function formatDate(iso: string): string {
    return new Date(iso).toLocaleDateString(locale.value)
}

// ── New programme ──
const newOpen = ref(false)
const newError = ref('')
const newErrors = ref<Record<string, string>>({})
const newForm = ref({ title: '', year: '' as number | '', eventTypes: [] as FestivalEventTypeEnum[], placeFilter: '' })

/** The festival is in spring: from April on, the next programme is next year's */
function defaultYear(): number {
    const now = new Date()
    return now.getFullYear() + (now.getMonth() >= 3 ? 1 : 0)
}

function openNew() {
    newForm.value = { title: '', year: defaultYear(), eventTypes: [], placeFilter: '' }
    newErrors.value = {}
    newError.value = ''
    newOpen.value = true
}

async function createProgramme() {
    const result = programmeFormSchema.safeParse(newForm.value)
    if (!result.success) {
        newErrors.value = zodErrorsToFieldMap(result.error, t)
        return
    }
    newErrors.value = {}
    newError.value = ''
    saving.value = true
    try {
        const f = result.data
        await api.generate({ title: f.title, year: f.year, eventTypes: f.eventTypes, placeFilter: f.placeFilter || null })
        newOpen.value = false
        await reload()
    } catch (e) {
        newError.value = extractErrorMessage(e)
    } finally {
        saving.value = false
    }
}

watch(newForm, () => {
    if (Object.keys(newErrors.value).length === 0) return
    const result = programmeFormSchema.safeParse(newForm.value)
    newErrors.value = result.success ? {} : zodErrorsToFieldMap(result.error, t)
}, { deep: true })

// ── Rename ──
const renaming = ref<ProgrammeDto | null>(null)
const renameTitle = ref('')
const renameError = ref('')
const renameErrors = ref<Record<string, string>>({})
const renameOpen = computed(() => renaming.value !== null)

function openRename(p: ProgrammeDto) {
    renaming.value = p
    renameTitle.value = p.title
    renameErrors.value = {}
    renameError.value = ''
}

async function saveRename() {
    const p = renaming.value
    if (!p) return
    const result = programmeTitleSchema.safeParse({ title: renameTitle.value })
    if (!result.success) {
        renameErrors.value = zodErrorsToFieldMap(result.error, t)
        return
    }
    renameErrors.value = {}
    renameError.value = ''
    saving.value = true
    try {
        await api.rename(p.id, result.data.title)
        renaming.value = null
        await reload()
    } catch (e) {
        renameError.value = extractErrorMessage(e)
    } finally {
        saving.value = false
    }
}

// ── Delete (the festival events are never touched) ──
async function removeProgramme(p: ProgrammeDto) {
    if (!confirm(t('manager.programme.deleteConfirm', { title: p.title }))) return
    busyId.value = p.id
    pageError.value = ''
    try {
        await api.remove(p.id)
        await reload()
    } catch (e) {
        pageError.value = extractErrorMessage(e)
    } finally {
        busyId.value = null
    }
}

// The page behind an open window must not scroll
useModalScrollLock(newOpen, renameOpen)
</script>

<style scoped>
.muted-text {
    color: var(--muted);
    font-size: .82rem;
}

.check-row {
    display: flex;
    align-items: center;
    gap: .4rem;
    font-size: .85rem;
    cursor: pointer;
}

.check-row input {
    width: auto;
}
</style>
