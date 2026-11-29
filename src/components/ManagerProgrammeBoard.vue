<template>
    <div class="page-header">
        <button class="btn btn-secondary btn-sm" style="margin-bottom:.75rem;" @click="emit('back')">
            ← {{ t('manager.programme.back') }}
        </button>
        <h1>{{ view?.programme.title ?? '…' }}</h1>
        <p v-if="view" class="subtitle">{{ view.programme.year }}</p>
    </div>

    <div v-if="pageError" class="error-banner"
        style="margin-bottom:1.5rem; display:flex; align-items:center; justify-content:space-between; gap:1rem;">
        <span>⚠️ {{ pageError }}</span>
        <button class="btn btn-secondary btn-sm" @click="pageError = ''">✕</button>
    </div>
    <div v-if="infoMessage" class="card" style="padding:.75rem 1rem; margin-bottom:1rem;">
        {{ infoMessage }}
        <button class="btn btn-secondary btn-sm" style="margin-left:1rem;" @click="infoMessage = ''">✕</button>
    </div>

    <div class="section-row" style="margin-bottom:1rem;">
        <button class="btn btn-secondary" :disabled="!view || busy !== ''" @click="refreshFromEvents">
            <InlineSpinner v-if="busy === 'refresh'" />
            <span v-else>🔄 {{ t('manager.programme.refresh') }}</span>
        </button>
        <button class="btn btn-primary" :disabled="!view || busy !== ''" @click="exportExcel">
            <InlineSpinner v-if="busy === 'export'" />
            <span v-else>📄 {{ t('manager.programme.export') }}</span>
        </button>
        <button class="btn btn-secondary" :disabled="!view || busy !== ''" @click="openLine(null, dates[0] ?? '')">
            + {{ t('manager.programme.addLine') }}
        </button>
    </div>

    <div v-if="loading && !view" class="empty-state">
        <div class="empty-icon">⏳</div>
        <p>{{ t('common.loading') }}</p>
    </div>

    <div v-else-if="view" class="board">
        <div v-for="(date, dayIdx) in dates" :key="date" class="board-column">
            <div class="board-column-header">
                <h3>{{ shortDayLabel(date, locale) }}</h3>
                <span class="badge badge-lav">{{ dayRows[dayIdx]?.length ?? 0 }}</span>
                <button class="btn btn-secondary btn-sm" :disabled="busy !== ''"
                    @click="openLine(null, date)">+</button>
            </div>
            <VueDraggable :model-value="dayRows[dayIdx] ?? []" @update:model-value="setDayRows(dayIdx, $event)"
                class="board-list" :data-date="date" group="programme" item-key="id" :disabled="busy !== ''"
                @end="onDragEnd">
                <div v-for="line in dayRows[dayIdx] ?? []" :key="line.id" class="entry-card"
                    :class="{ 'entry-banner': line.isDayBanner, 'entry-missing': line.sourceEventMissing }">
                    <div v-if="line.timeText" class="entry-time">{{ line.timeText }}</div>
                    <strong :style="titleStyle(line)">{{ line.title }}</strong>
                    <div v-for="(d, i) in linesOf(line.details)" :key="'d' + i">{{ d }}</div>
                    <div v-for="(p, i) in linesOf(line.place)" :key="'p' + i" class="muted-text">{{ p }}</div>
                    <div class="entry-badges">
                        <span v-if="line.sourceEventMissing" class="badge badge-red badge-sm">{{
                            t('manager.programme.eventMissing') }}</span>
                        <span v-else-if="line.sourceEventIds.length === 0" class="badge badge-sky badge-sm">{{
                            t('manager.programme.addedByHand') }}</span>
                        <span v-else-if="line.editedByHand" class="badge badge-gold badge-sm">{{
                            t('manager.programme.editedByHand') }}</span>
                    </div>
                    <div class="entry-actions">
                        <button class="btn btn-secondary btn-sm" :disabled="busy !== ''"
                            @click.stop="openLine(line, line.date)">✏️ {{ t('common.edit') }}</button>
                        <button class="btn btn-danger btn-sm" :disabled="busy !== ''" @click.stop="deleteLine(line)">🗑
                            {{ t('common.delete') }}</button>
                    </div>
                </div>
            </VueDraggable>
        </div>
        <p v-if="dates.length === 0" class="muted-text">{{ t('manager.programme.noLines') }}</p>
    </div>
    <ManagerProgrammeEntryModal v-if="lineOpen && view" :programme-id="programmeId" :year="view.programme.year"
        :entry="editingLine" :default-date="lineDate" @close="lineOpen = false" @saved="onLineSaved" />
</template>

<script setup lang="ts">
import ManagerProgrammeEntryModal from './ManagerProgrammeEntryModal.vue'
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { VueDraggable } from 'vue-draggable-plus'
import InlineSpinner from './InlineSpinner.vue'
import { extractErrorMessage } from '../utiles/error.utiles'
import { shortDayLabel } from '../utiles/date-label'
import { useManagerProgrammeApi } from '../composables/useManagerProgrammeApi'
import type { ProgrammeEntryDto, ProgrammeViewDto } from '../types/manager-programme.types'

const props = defineProps<{ programmeId: string }>()
const emit = defineEmits<{ back: [] }>()

const { t, locale } = useI18n()
const api = useManagerProgrammeApi()

const view = ref<ProgrammeViewDto | null>(null)
const loading = ref(false)
const pageError = ref('')
const infoMessage = ref('')
const busy = ref<'' | 'refresh' | 'export' | 'move' | 'delete'>('')

onMounted(reload)

/** Always the server's state after each action (order and content as stored) */
async function reload() {
    loading.value = true
    try {
        view.value = await api.get(props.programmeId)
        dayRows.value = dates.value.map(d => view.value!.entries.filter(e => e.date === d))
    } catch (e) {
        pageError.value = extractErrorMessage(e)
    } finally {
        loading.value = false
    }
}

// ── The days, side by side ──
/** The days that have lines, in order (the entries arrive day by day) */
const dates = computed(() => [...new Set((view.value?.entries ?? []).map(e => e.date))])
/** The draggable lists: one per day, in the order of dates */
const dayRows = ref<ProgrammeEntryDto[][]>([])

function setDayRows(dayIdx: number, list: ProgrammeEntryDto[]) {
    dayRows.value[dayIdx] = list
}

const HEX6 = /^[0-9A-F]{6}$/i
/** The title in its colour (only a valid 6-digit colour is ever used) */
function titleStyle(line: ProgrammeEntryDto) {
    return line.colorHex && HEX6.test(line.colorHex) ? { color: `#${line.colorHex}` } : {}
}

/** A multi-line text as separate lines, without empty ones */
function linesOf(text: string | null): string[] {
    return (text ?? '').split(/\r?\n/).map(l => l.trim()).filter(Boolean)
}

/** After a drop: tell the server the line's day and position in it, then reload */
async function onDragEnd(evt: { to: HTMLElement; newIndex?: number }) {
    const date = evt.to.dataset.date
    if (evt.newIndex === undefined || !date) return
    const dayIdx = dates.value.indexOf(date)
    const moved = dayRows.value[dayIdx]?.[evt.newIndex]
    if (!moved) return
    busy.value = 'move'
    pageError.value = ''
    try {
        await api.moveEntry(props.programmeId, moved.id, date, evt.newIndex)
    } catch (e) {
        pageError.value = extractErrorMessage(e)
    } finally {
        busy.value = ''
        await reload()
    }
}

// ── Refresh and export ──
async function refreshFromEvents() {
    if (!confirm(t('manager.programme.refreshConfirm'))) return
    busy.value = 'refresh'
    pageError.value = ''
    infoMessage.value = ''
    try {
        const s = await api.refresh(props.programmeId)
        infoMessage.value = t('manager.programme.refreshed', {
            updated: s.updated, added: s.added, markedMissing: s.markedMissing, keptByHand: s.keptByHand,
        })
        await reload()
    } catch (e) {
        pageError.value = extractErrorMessage(e)
    } finally {
        busy.value = ''
    }
}

async function exportExcel() {
    busy.value = 'export'
    pageError.value = ''
    try {
        await api.exportExcel(props.programmeId)
    } catch (e) {
        pageError.value = extractErrorMessage(e)
    } finally {
        busy.value = ''
    }
}

// ── The line window (edit, add, delete) ──
const lineOpen = ref(false)
const editingLine = ref<ProgrammeEntryDto | null>(null)
const lineDate = ref('')

function openLine(line: ProgrammeEntryDto | null, date: string) {
    editingLine.value = line
    lineDate.value = date || `${view.value?.programme.year ?? ''}-01-01`
    lineOpen.value = true
}

async function onLineSaved() {
    lineOpen.value = false
    await reload()
}
/** Deletes one line straight from its card (the festival event is never touched) */
async function deleteLine(line: ProgrammeEntryDto) {
    if (!confirm(t('manager.programme.deleteLineConfirm'))) return
    busy.value = 'delete'
    pageError.value = ''
    try {
        await api.removeEntry(props.programmeId, line.id)
    } catch (e) {
        pageError.value = extractErrorMessage(e)
    } finally {
        busy.value = ''
        await reload()
    }
}
</script>

<style scoped>
.board {
    display: flex;
    gap: 1rem;
    overflow-x: auto;
    align-items: flex-start;
}

.board-column {
    background: var(--white);
    border: 1.5px solid var(--border);
    border-radius: 10px;
    min-width: 260px;
    max-width: 260px;
    flex-shrink: 0;
}

.board-column-header {
    display: flex;
    align-items: center;
    gap: .5rem;
    padding: .85rem 1rem .5rem;
    border-bottom: 1.5px solid var(--border);
}

.board-column-header h3 {
    margin: 0;
    font-size: .9rem;
    flex: 1;
}

.board-list {
    display: flex;
    flex-direction: column;
    gap: .5rem;
    padding: .75rem;
    min-height: 80px;
    /* an empty day can still receive a drop */
}

.entry-card {
    background: var(--white);
    border: 1.5px solid var(--border);
    border-left: 4px solid var(--navy, #1a2b4a);
    border-radius: 8px;
    padding: .55rem .7rem;
    cursor: grab;
    font-size: .82rem;
}

.entry-card:active {
    cursor: grabbing;
}

.entry-banner {
    border-left-color: var(--gold, #e8b84b);
}

.entry-missing {
    border-left-color: var(--red, #c00);
    opacity: .75;
}

.entry-time {
    font-weight: 700;
    font-size: .78rem;
    color: #2e8b9a;
}

.entry-badges {
    margin-top: .3rem;
}

.badge-sm {
    font-size: .65rem;
    padding: .1rem .45rem;
}

.muted-text {
    color: var(--muted);
    font-size: .78rem;
}

.entry-actions {
    display: flex;
    gap: .4rem;
    margin-top: .45rem;
}
</style>