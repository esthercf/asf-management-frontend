<template>
  <div class="page-header">
    <h1>{{ t('manager.performanceOrder.title') }}</h1>
    <p class="subtitle">{{ t('manager.performanceOrder.subtitle') }}</p>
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

  <div class="section-row">
    <div class="contest-type-toggle">
      <button class="btn" :class="contestType === ContestTypeEnum.SOLO ? 'btn-primary' : 'btn-secondary'"
        @click="switchContestType(ContestTypeEnum.SOLO)">{{ t('manager.performanceOrder.solo') }}</button>
      <button class="btn" :class="contestType === ContestTypeEnum.YOUTH ? 'btn-primary' : 'btn-secondary'"
        @click="switchContestType(ContestTypeEnum.YOUTH)">{{ t('manager.performanceOrder.youth') }}</button>
    </div>

    <select class="form-input filter-select" v-model="selectedRoundName" @change="onRoundOrCategoryChange">
      <option value="" disabled>{{ t('manager.performanceOrder.selectRound') }}</option>
      <option v-for="r in rounds" :key="r.name" :value="r.name">{{ r.name }}</option>
    </select>

    <select v-if="contestType === ContestTypeEnum.YOUTH" class="form-input filter-select" v-model="selectedCategory"
      @change="onRoundOrCategoryChange">
      <option value="" disabled>{{ t('manager.performanceOrder.selectCategory') }}</option>
      <option v-for="c in availableCategoriesForRound" :key="c" :value="c">{{ categoryLabel(c) }}</option>
    </select>
  </div>

  <div v-if="!readyToLoadBoard" class="empty-state">
    <div class="empty-icon">🎯</div>
    <p>{{ t('manager.performanceOrder.selectScopeFirst') }}</p>
  </div>

  <template v-else>
    <div class="section-row" style="margin-bottom:1rem;">
      <div class="legend-row">
        <span class="legend-item"><span class="legend-dot legend-dot-active"></span>{{
          t('manager.performanceOrder.checkedIn') }}</span>
        <span class="legend-item"><span class="legend-dot legend-dot-inactive"></span>{{
          t('manager.performanceOrder.notCheckedIn') }}</span>
        <span class="legend-item"><span class="legend-swatch legend-swatch-overtime"></span>{{
          t('manager.performanceOrder.pastEndTime') }}</span>
      </div>
      <div style="display:flex; gap:.6rem;">
        <button class="btn btn-secondary" :disabled="generating" @click="generateOrder">
          <InlineSpinner v-if="generating" />
          <span v-else>🎲 {{ t('manager.performanceOrder.generate') }}</span>
        </button>
        <button class="btn btn-secondary" :disabled="autoFilling || unassignedEntries.length === 0" @click="doAutoFill">
          <InlineSpinner v-if="autoFilling" />
          <span v-else>📅 {{ t('manager.performanceOrder.autoFill') }}</span>
        </button>
        <button class="btn btn-secondary" :disabled="recalculating" @click="doRecalculate">
          <InlineSpinner v-if="recalculating" />
          <span v-else>🔄 {{ t('manager.performanceOrder.recalculate') }}</span>
        </button>
        <button class="btn btn-secondary" :disabled="checkingCollisions" @click="checkCollisions">
          <InlineSpinner v-if="checkingCollisions" />
          <span v-else>⚠ {{ t('manager.performanceOrder.checkCollisions') }}</span>
        </button>
      </div>
    </div>

    <!-- Collision report (information only: nothing is blocked) -->
    <div v-if="collisions" class="card" style="padding:1rem 1.25rem; margin-bottom:1rem;">
      <p v-if="collisions.length === 0"><strong>✅ {{ t('manager.performanceOrder.noCollisions') }}</strong></p>
      <template v-else>
        <p><strong>⚠ {{ t('manager.performanceOrder.collisionsFound', { count: collisions.length }) }}</strong></p>
        <ul class="collision-list">
          <li v-for="(c, i) in collisions" :key="i">
            <strong>{{ c.studentFullName }}</strong> · {{ c.date }} ·
            {{ t('manager.performanceOrder.collisionPerformance') }} {{ c.performance }} ↔
            <strong>{{ t(`manager.performanceOrder.collisionKinds.${c.otherKind}`) }}</strong>
            <span v-if="c.otherLabel"> ({{ c.otherLabel }})</span> {{ c.other }}
          </li>
        </ul>
      </template>
      <button class="btn btn-secondary btn-sm" @click="collisions = null">{{ t('common.close') }}</button>
    </div>

    <div v-if="loadingBoard" class="empty-state">
      <div class="empty-icon">⏳</div>
      <p>{{ t('common.loading') }}</p>
    </div>

    <div v-else class="board">
      <!-- Unassigned column — never has its own validation state -->
      <div class="board-column">
        <div class="board-column-header">
          <h3>{{ t('manager.performanceOrder.unassigned') }}</h3>
          <span class="badge badge-lav">{{ unassignedEntries.length }}</span>
        </div>
        <VueDraggable v-model="unassignedEntries" class="board-list" :data-day-index="'null'" group="performance-order"
          item-key="id" @end="onDragEnd">
          <div v-for="element in unassignedEntries" :key="element.id" class="entry-card" :class="entryClasses(element)">
            <template v-if="element.rowType === 'performance'">
              <div class="entry-main">
                <strong>
                  <span class="status-dot" :class="element.studentActive ? 'status-dot-active' : 'status-dot-inactive'"
                    :title="element.studentActive ? t('manager.performanceOrder.checkedIn') : t('manager.performanceOrder.notCheckedIn')"></span>
                  {{ element.studentFullName ?? '—' }}
                </strong>
                <span class="muted-text">{{ element.studentCountryCode }}</span>
              </div>
              <div class="entry-times">{{ element.warmUpTime }} → {{ element.readyTime }} → {{ element.stageTime }}
              </div>
            </template>
            <template v-else>
              <div class="entry-main entry-pause-label">⏸ {{ element.label }} · {{ element.stageDurationMinutes ??
                element.durationMinutes }}'</div>
            </template>
            <div class="entry-actions">
              <input class="entry-duration-input" type="number" min="1"
                :value="element.stageDurationMinutes ?? element.durationMinutes"
                @change="onDurationChange(element, $event)" />
              <button class="btn btn-danger btn-sm" @click="removeEntry(element)">✕</button>
            </div>
          </div>
        </VueDraggable>
        <button class="btn btn-secondary btn-sm insert-pause-btn" @click="openInsertPauseModal(null)">
          ⏸ {{ t('manager.performanceOrder.insertPause') }}
        </button>
      </div>

      <!-- One column per configured day -->
      <div v-for="(dayEntries, dayIdx) in dayColumns" :key="dayIdx" class="board-column">
        <div class="board-column-header">
          <h3>{{ dayLabel(dayIdx) }}</h3>
          <span class="badge badge-lav">{{ dayEntries.length }}</span>
          <span class="badge badge-sm" :class="isDayValidated(dayIdx) ? 'badge-green' : 'badge-coral'">
            {{ isDayValidated(dayIdx) ? t('manager.performanceOrder.validated') :
              t('manager.performanceOrder.pendingValidation') }}
          </span>
        </div>
        <div class="board-column-actions">
          <button v-if="!isDayValidated(dayIdx)" class="btn btn-primary btn-sm"
            :disabled="dayEntries.length === 0 || validatingDay === dayIdx" @click="doValidateDay(dayIdx)">
            <InlineSpinner v-if="validatingDay === dayIdx" />
            <span v-else>✓ {{ t('manager.performanceOrder.validate') }}</span>
          </button>
          <button v-else class="btn btn-secondary btn-sm" :disabled="validatingDay === dayIdx"
            @click="doUnvalidateDay(dayIdx)">
            <InlineSpinner v-if="validatingDay === dayIdx" />
            <span v-else>🔓 {{ t('manager.performanceOrder.unvalidate') }}</span>
          </button>
          <button class="btn btn-secondary btn-sm" :disabled="dayEntries.length === 0 || !isDayValidated(dayIdx)"
            :title="!isDayValidated(dayIdx) ? t('manager.performanceOrder.validateBeforeExport') : ''"
            @click="exportDay(dayIdx)">
            📥
          </button>
        </div>
        <VueDraggable v-model="dayColumns[dayIdx]" class="board-list" :data-day-index="String(dayIdx)"
          group="performance-order" :disabled="isDayValidated(dayIdx)" item-key="id" @end="onDragEnd">
          <div v-for="element in dayColumns[dayIdx]" :key="element.id" class="entry-card"
            :class="entryClasses(element)">
            <template v-if="element.rowType === 'performance'">
              <div class="entry-main">
                <strong>
                  <span class="status-dot" :class="element.studentActive ? 'status-dot-active' : 'status-dot-inactive'"
                    :title="element.studentActive ? t('manager.performanceOrder.checkedIn') : t('manager.performanceOrder.notCheckedIn')"></span>
                  {{ element.studentFullName ?? '—' }}
                </strong>
                <span class="muted-text">{{ element.studentCountryCode }}</span>
              </div>
              <div class="entry-times">{{ element.warmUpTime }} → {{ element.readyTime }} → {{ element.stageTime }}
              </div>
            </template>
            <template v-else>
              <div class="entry-main entry-pause-label">⏸ {{ element.label }} · {{ element.stageDurationMinutes ??
                element.durationMinutes }}'</div>
            </template>
            <div class="entry-actions">
              <button v-if="element.rowType === 'performance'" class="btn btn-secondary btn-sm"
                :disabled="isDayValidated(dayIdx)" :title="t('manager.performanceOrder.pianistChange')"
                @click="openPianistModal(element)">
                🎹 {{ element.accompanistFullName || '—' }}<span v-if="element.accompanistManual"> ✎</span>
              </button>
              <input class="entry-duration-input" type="number" min="1"
                :value="element.stageDurationMinutes ?? element.durationMinutes" :disabled="isDayValidated(dayIdx)"
                @change="onDurationChange(element, $event)" />
              <button class="btn btn-danger btn-sm" :disabled="isDayValidated(dayIdx)"
                @click="removeEntry(element)">✕</button>
            </div>
          </div>
        </VueDraggable>
        <div class="column-footer-actions">
          <button class="btn btn-secondary btn-sm insert-pause-btn" :disabled="isDayValidated(dayIdx)"
            @click="openInsertPauseModal(dayIdx)">
            ⏸ {{ t('manager.performanceOrder.insertPause') }}
          </button>
          <button class="btn btn-secondary btn-sm insert-pause-btn" :disabled="isDayValidated(dayIdx)"
            @click="openMissingStudentModal(dayIdx)">
            🔍 {{ t('manager.performanceOrder.addMissingStudent') }}
          </button>
        </div>
      </div>
    </div>
  </template>

  <!-- Insert Pause Modal -->
  <Teleport to="body">
    <div v-if="pauseModalOpen" class="modal-overlay" @click.self="pauseModalOpen = false">
      <div class="modal">
        <h2 class="modal-title">{{ t('manager.performanceOrder.insertPause') }}</h2>
        <div class="form-group">
          <label class="form-label">{{ t('manager.performanceOrder.pauseType') }}</label>
          <select class="form-input" v-model="pauseForm.rowType">
            <option value="pause">{{ t('manager.performanceOrder.pause') }}</option>
            <option value="lunch">{{ t('manager.performanceOrder.lunch') }}</option>
          </select>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">{{ t('manager.performanceOrder.pauseDuration') }}</label>
            <input class="form-input" :class="{ 'has-error': pauseFieldErrors.durationMinutes }" type="number" min="1"
              v-model.number="pauseForm.durationMinutes" />
            <span v-if="pauseFieldErrors.durationMinutes" class="field-error">{{ pauseFieldErrors.durationMinutes
            }}</span>
          </div>
          <div class="form-group">
            <label class="form-label">{{ t('manager.performanceOrder.pauseLabel') }}</label>
            <input class="form-input" v-model="pauseForm.label" />
          </div>
        </div>
        <p class="muted-text">{{ t('manager.performanceOrder.pauseAppendsHint') }}</p>
        <div v-if="pauseFormError" class="error-banner">⚠️ {{ pauseFormError }}</div>
        <div class="modal-footer">
          <button class="btn btn-secondary" @click="pauseModalOpen = false">{{ t('common.cancel') }}</button>
          <button class="btn btn-primary" :disabled="insertingPause" @click="submitInsertPause">
            <InlineSpinner v-if="insertingPause" />
            <span v-else>{{ t('common.save') }}</span>
          </button>
        </div>
      </div>
    </div>
  </Teleport>

  <!-- Add Missing Student Modal -->
  <Teleport to="body">
    <div v-if="missingStudentModalOpen" class="modal-overlay" @click.self="missingStudentModalOpen = false">
      <div class="modal">
        <h2 class="modal-title">{{ t('manager.performanceOrder.addMissingStudent') }}</h2>
        <div class="form-group">
          <label class="form-label">{{ t('manager.performanceOrder.studentSearchPlaceholder') }}</label>
          <input class="form-input" v-model="missingSearchText" @input="debouncedMissingSearch"
            :placeholder="t('manager.performanceOrder.studentSearchPlaceholder')" />
        </div>
        <div v-if="searchingMissing" class="empty-state" style="padding:1.5rem 0;">
          <InlineSpinner />
        </div>
        <div v-else-if="missingCandidates.length === 0" class="muted-text" style="padding:.5rem 0;">
          {{ t('manager.performanceOrder.noMissingStudentsFound') }}
        </div>
        <div v-else class="missing-candidates-list">
          <div v-for="c in missingCandidates" :key="c._id" class="missing-candidate-row">
            <span>{{ c.firstnames }} {{ c.surnames }} <span class="muted-text">({{ c.email }})</span></span>
            <button class="btn btn-primary btn-sm" :disabled="addingMissingId === c._id"
              @click="confirmAddMissing(c._id)">
              <InlineSpinner v-if="addingMissingId === c._id" />
              <span v-else>{{ t('common.add') }}</span>
            </button>
          </div>
        </div>
        <div v-if="missingStudentError" class="error-banner">⚠️ {{ missingStudentError }}</div>
        <div class="modal-footer">
          <button class="btn btn-secondary" @click="missingStudentModalOpen = false">{{ t('common.close') }}</button>
        </div>
      </div>
    </div>
  </Teleport>

  <!-- The pianist of one performance: the day's, one from the list, or a typed name -->
  <Teleport to="body">
    <div v-if="pianistModalOpen" class="modal-overlay" @click.self="pianistModalOpen = false">
      <div class="modal">
        <h2 class="modal-title">{{ t('manager.performanceOrder.pianistTitle') }}</h2>
        <p class="muted-text">{{ pianistEntry?.studentFullName }}</p>

        <div class="form-group">
          <label class="checkbox-row" style="display:flex; align-items:center; gap:.5rem; cursor:pointer;">
            <input type="radio" value="day" v-model="pianistForm.choice" style="width:auto;" />
            {{ t('manager.performanceOrder.pianistDay') }}
          </label>
          <label class="checkbox-row" style="display:flex; align-items:center; gap:.5rem; cursor:pointer;">
            <input type="radio" value="user" v-model="pianistForm.choice" style="width:auto;" />
            {{ t('manager.performanceOrder.pianistUser') }}
          </label>
          <select v-if="pianistForm.choice === 'user'" class="form-input"
            :class="{ 'has-error': pianistFieldErrors.userId }" v-model="pianistForm.userId">
            <option value="">{{ t('manager.performanceOrder.pianistUserPlaceholder') }}</option>
            <option v-for="p in pianists" :key="p._id" :value="p._id">{{ p.firstnames }} {{ p.surnames }}</option>
          </select>
          <span v-if="pianistFieldErrors.userId" class="field-error">{{ pianistFieldErrors.userId }}</span>
          <label class="checkbox-row" style="display:flex; align-items:center; gap:.5rem; cursor:pointer;">
            <input type="radio" value="name" v-model="pianistForm.choice" style="width:auto;" />
            {{ t('manager.performanceOrder.pianistName') }}
          </label>
          <input v-if="pianistForm.choice === 'name'" class="form-input"
            :class="{ 'has-error': pianistFieldErrors.name }" v-model="pianistForm.name" maxlength="100" />
          <span v-if="pianistFieldErrors.name" class="field-error">{{ pianistFieldErrors.name }}</span>
        </div>

        <div v-if="pianistError" class="error-banner">⚠️ {{ pianistError }}</div>
        <div class="modal-footer">
          <button class="btn btn-secondary" @click="pianistModalOpen = false">{{ t('common.cancel') }}</button>
          <button class="btn btn-primary" :disabled="savingPianist" @click="savePianist">
            <InlineSpinner v-if="savingPianist" />
            <span v-else>{{ t('common.save') }}</span>
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { VueDraggable } from 'vue-draggable-plus'
import { usePerformanceOrderApi, type PerformanceOrderEntryDto, type OrderScope, type MissingCandidateDto, PerformanceCollisionDto } from '../composables/usePerformanceOrderApi'
import { useContestSettingsApi, ContestTypeEnum, type ContestRoundDto, type PianistDto } from '../composables/useContestSettingsApi'
import { extractErrorMessage } from '../utiles/error.utiles'
import InlineSpinner from './InlineSpinner.vue'
import { zodErrorsToFieldMap } from '../utiles/zod.utiles'
import { pauseFormSchema, entryDurationSchema, pianistChoiceSchema } from '../validation/performanceOrder.schema'
import { useModalScrollLock } from '../composables/useModalScrollLock'
import { shortDayLabel } from '../utiles/date-label'
import { useCategoryLabel } from '../composables/useCategoryLabel'
const { categoryLabel } = useCategoryLabel()

const { t, locale } = useI18n()
const api = usePerformanceOrderApi()
const settingsApi = useContestSettingsApi()

const pageError = ref('')
const infoMessage = ref('')

const contestType = ref<ContestTypeEnum>(ContestTypeEnum.SOLO)
const rounds = ref<ContestRoundDto[]>([])
const selectedRoundName = ref('')
const selectedCategory = ref('')

const generating = ref(false)
const autoFilling = ref(false)
const loadingBoard = ref(false)
const validatingDay = ref<number | null>(null)

const unassignedEntries = ref<PerformanceOrderEntryDto[]>([])
const dayColumns = ref<PerformanceOrderEntryDto[][]>([])

async function switchContestType(type: ContestTypeEnum) {
  infoMessage.value = ''
  collisions.value = null
  contestType.value = type
  selectedRoundName.value = ''
  selectedCategory.value = ''
  unassignedEntries.value = []
  dayColumns.value = []
  await loadRounds()
}

async function loadRounds() {
  try {
    const settings = await settingsApi.getOrCreate(contestType.value, '')
    rounds.value = settings.rounds
  } catch (e) {
    pageError.value = extractErrorMessage(e)
  }
}

const recalculating = ref(false)

// ── Collision check: performances overlapping something else of the same student ──
const collisions = ref<PerformanceCollisionDto[] | null>(null)
const checkingCollisions = ref(false)

async function checkCollisions() {
  checkingCollisions.value = true
  pageError.value = ''
  try {
    collisions.value = await api.getCollisions(currentScope.value)
  } catch (e) {
    pageError.value = extractErrorMessage(e)
  } finally {
    checkingCollisions.value = false
  }
}

async function doRecalculate() {
  recalculating.value = true
  pageError.value = ''
  try {
    await api.recalculate(currentScope.value)
    await loadBoard()
  } catch (e) {
    pageError.value = extractErrorMessage(e)
  } finally {
    recalculating.value = false
  }
}

const availableCategoriesForRound = computed(() => {
  const round = rounds.value.find(r => r.name === selectedRoundName.value)
  return round?.categoryConfigs.map(c => c.category).filter((c): c is string => !!c) ?? []
})


const readyToLoadBoard = computed(() => {
  if (!selectedRoundName.value) return false
  if (contestType.value === ContestTypeEnum.YOUTH && !selectedCategory.value) return false
  return true
})

const currentScope = computed<OrderScope>(() => ({
  contestType: contestType.value,
  round: selectedRoundName.value,
  category: contestType.value === ContestTypeEnum.YOUTH ? selectedCategory.value : null,
}))

/** The days of this round and category (Contest Settings) */
const configuredDays = computed(() => {
  const round = rounds.value.find(r => r.name === selectedRoundName.value)
  const config = round?.categoryConfigs.find(c => c.category === (currentScope.value.category || null))
  return config?.days ?? []
})
const configuredDayCount = computed(() => configuredDays.value.length)

/** A day column's title: its real date ("SAT 20-03"), or "Day 1" if the date is missing */
function dayLabel(dayIdx: number): string {
  const date = configuredDays.value[dayIdx]?.date
  return date ? shortDayLabel(date, locale.value) : `${t('manager.performanceOrder.day')} ${dayIdx + 1}`
}

function isDayValidated(dayIdx: number): boolean {
  const entries = dayColumns.value[dayIdx]
  return !!entries && entries.length > 0 && entries.every(e => e.status === 'validated')
}

function entryClasses(element: PerformanceOrderEntryDto) {
  return {
    'entry-conflict': element.hasConflict,
    'entry-pause': element.rowType !== 'performance',
    'entry-inactive': element.rowType === 'performance' && !element.studentActive,
    'entry-overtime': element.rowType === 'performance' && element.pastEndTime,
  }
}

function onRoundOrCategoryChange() {
  infoMessage.value = ''
  if (readyToLoadBoard.value) loadBoard()
}

async function loadBoard() {
  loadingBoard.value = true
  collisions.value = null
  pageError.value = ''
  try {
    const scope = currentScope.value
    const [unassigned, ...days] = await Promise.all([
      api.getFiltered(scope, null),
      ...Array.from({ length: configuredDayCount.value }, (_, i) => api.getFiltered(scope, i)),
    ])
    unassignedEntries.value = unassigned
    dayColumns.value = days
  } catch (e) {
    pageError.value = extractErrorMessage(e)
  } finally {
    loadingBoard.value = false
  }
}

async function generateOrder() {
  // An order arranged by hand (e.g. the raffle order) would be lost: ask more clearly
  const arrangedByHand = [...unassignedEntries.value, ...dayColumns.value.flat()].some(e => e.movedByHand)
  const question = arrangedByHand ? t('manager.performanceOrder.generateConfirmManual') : t('manager.performanceOrder.generateConfirm')
  if (!confirm(question)) return
  generating.value = true
  pageError.value = ''
  infoMessage.value = ''
  try {
    const entries = await api.generate(currentScope.value)
    const students = entries.filter(e => e.rowType === 'performance').length
    infoMessage.value = t('manager.performanceOrder.generated', { count: students })
    await loadBoard()
  } catch (e) {
    pageError.value = extractErrorMessage(e)
  } finally {
    generating.value = false
  }
}

async function doAutoFill() {
  autoFilling.value = true
  pageError.value = ''
  try {
    await api.autoFillDays(currentScope.value)
    await loadBoard()
  } catch (e) {
    pageError.value = extractErrorMessage(e)
  } finally {
    autoFilling.value = false
  }
}

async function doValidateDay(dayIdx: number) {
  validatingDay.value = dayIdx
  try {
    await api.validate(currentScope.value, dayIdx)
    await loadBoard()
  } catch (e) {
    pageError.value = extractErrorMessage(e)
  } finally {
    validatingDay.value = null
  }
}

async function doUnvalidateDay(dayIdx: number) {
  validatingDay.value = dayIdx
  try {
    await api.unvalidate(currentScope.value, dayIdx)
    await loadBoard()
  } catch (e) {
    pageError.value = extractErrorMessage(e)
  } finally {
    validatingDay.value = null
  }
}

/**
 * VueDraggable already mutates the local v-model arrays for us on
 * drop (moving the item between arrays when dragged across columns,
 * sharing the group). This just reads where it actually landed and
 * tells the backend, then reloads to pick up the server's own
 * recalculated times/conflict flags for every affected row.
 */
async function onDragEnd(evt: { to: HTMLElement; newIndex?: number }) {
  if (evt.newIndex === undefined) return // SortableJS can omit this on a cancelled/no-op drag

  const dayIndexAttr = evt.to.dataset.dayIndex
  const targetDayIndex = dayIndexAttr === 'null' ? null : Number(dayIndexAttr)
  const targetList = targetDayIndex === null ? unassignedEntries.value : dayColumns.value[targetDayIndex]
  const moved = targetList[evt.newIndex]
  if (!moved) return

  try {
    await api.moveEntry(moved.id, targetDayIndex, evt.newIndex)
  } catch (e) {
    pageError.value = extractErrorMessage(e)
  } finally {
    await loadBoard()
  }
}

async function onDurationChange(entry: PerformanceOrderEntryDto, event: Event) {
  const input = event.target as HTMLInputElement
  const raw = input.value.trim()
  const result = entryDurationSchema.safeParse(raw === '' ? '' : Number(raw))
  if (!result.success) {
    // Say why, and put the real value back in the box instead of leaving the wrong one there
    pageError.value = t(result.error.issues[0].message)
    input.value = String(entry.stageDurationMinutes ?? entry.durationMinutes)
    return
  }
  const minutes = result.data
  try {
    await api.updateDuration(entry.id, minutes)
    await loadBoard()
  } catch (e) {
    pageError.value = extractErrorMessage(e)
  }
}

async function removeEntry(entry: PerformanceOrderEntryDto) {
  if (!confirm(t('manager.performanceOrder.removeConfirm'))) return
  try {
    await api.removeEntry(entry.id)
    await loadBoard()
  } catch (e) {
    pageError.value = extractErrorMessage(e)
  }
}

async function exportDay(dayIndex: number) {
  try {
    await api.exportDay(currentScope.value, dayIndex, `${contestType.value}-${selectedRoundName.value}-day${dayIndex + 1}.xlsx`)
  } catch (e) {
    pageError.value = extractErrorMessage(e)
  }
}

// ── Manual pause/lunch insertion ────────────────────────────────────────
const pauseModalOpen = ref(false)
const pauseModalTargetDayIndex = ref<number | null>(null)
const insertingPause = ref(false)
const pauseFormError = ref('')
const pauseForm = ref({ rowType: 'pause' as 'pause' | 'lunch', durationMinutes: 15, label: '' })

// ── Field messages of the zod validation ──
const pauseFieldErrors = ref<Record<string, string>>({})
// Once a message is showing, re-check on every change so it goes away as soon as the field is fixed.
// (Registered BEFORE the watcher below, so that opening the window ends with a clean slate.)
watch(pauseForm, () => {
  if (Object.keys(pauseFieldErrors.value).length === 0) return
  const result = pauseFormSchema.safeParse(pauseForm.value)
  pauseFieldErrors.value = result.success ? {} : zodErrorsToFieldMap(result.error, t)
}, { deep: true })

watch(pauseModalOpen, () => {
  pauseFieldErrors.value = {}
})

function openInsertPauseModal(dayIndex: number | null) {
  pauseModalTargetDayIndex.value = dayIndex
  pauseForm.value = { rowType: 'pause', durationMinutes: 15, label: '' }
  pauseFormError.value = ''
  pauseModalOpen.value = true
}

async function submitInsertPause() {
  pauseFormError.value = ''
  const result = pauseFormSchema.safeParse(pauseForm.value)
  if (!result.success) {
    pauseFieldErrors.value = zodErrorsToFieldMap(result.error, t)
    return
  }
  pauseFieldErrors.value = {}
  pauseForm.value.label = result.data.label // trimmed

  insertingPause.value = true
  try {
    const targetList = pauseModalTargetDayIndex.value === null ? unassignedEntries.value : dayColumns.value[pauseModalTargetDayIndex.value]
    const label = pauseForm.value.label || (pauseForm.value.rowType === 'lunch' ? 'LUNCH' : `PAUSE ${pauseForm.value.durationMinutes} min`)
    await api.insertPause(
      currentScope.value,
      pauseModalTargetDayIndex.value,
      targetList.length,
      pauseForm.value.durationMinutes,
      label,
      pauseForm.value.rowType,
    )
    pauseModalOpen.value = false
    await loadBoard()
  } catch (e) {
    pauseFormError.value = extractErrorMessage(e)
  } finally {
    insertingPause.value = false
  }
}

// ── Missing student search + re-add ─────────────────────────────────────
const missingStudentModalOpen = ref(false)
const missingStudentTargetDayIndex = ref<number | null>(null)
const missingSearchText = ref('')
const missingCandidates = ref<MissingCandidateDto[]>([])
const searchingMissing = ref(false)
const addingMissingId = ref<string | null>(null)
const missingStudentError = ref('')


// ── The pianist of one performance, chosen by hand ──
const pianists = ref<PianistDto[]>([])
const pianistModalOpen = ref(false)
const pianistEntry = ref<PerformanceOrderEntryDto | null>(null)
const pianistForm = ref({ choice: 'day' as 'day' | 'user' | 'name', userId: '', name: '' })
const pianistFieldErrors = ref<Record<string, string>>({})
const pianistError = ref('')
const savingPianist = ref(false)

async function openPianistModal(entry: PerformanceOrderEntryDto) {
  pianistEntry.value = entry
  pianistForm.value = {
    choice: !entry.accompanistManual ? 'day' : entry.accompanistId ? 'user' : 'name',
    userId: entry.accompanistManual ? entry.accompanistId ?? '' : '',
    name: entry.accompanistName ?? '',
  }
  pianistFieldErrors.value = {}
  pianistError.value = ''
  pianistModalOpen.value = true
  if (pianists.value.length === 0) {
    try {
      pianists.value = await settingsApi.getPianists()
    } catch (e) {
      pianistError.value = extractErrorMessage(e)
    }
  }
}

async function savePianist() {
  const entry = pianistEntry.value
  if (!entry) return
  const result = pianistChoiceSchema.safeParse(pianistForm.value)
  if (!result.success) {
    pianistFieldErrors.value = zodErrorsToFieldMap(result.error, t)
    return
  }
  pianistFieldErrors.value = {}
  const f = result.data
  savingPianist.value = true
  pianistError.value = ''
  try {
    await api.setAccompanist(
      entry.id,
      f.choice === 'user' ? { accompanistId: f.userId } : f.choice === 'name' ? { accompanistName: f.name } : {},
    )
    pianistModalOpen.value = false
    await loadBoard()
  } catch (e) {
    pianistError.value = extractErrorMessage(e)
  } finally {
    savingPianist.value = false
  }
}

// Once a message is showing, re-check on every change so it goes away as soon as it's fixed
watch(pianistForm, () => {
  if (Object.keys(pianistFieldErrors.value).length === 0) return
  const result = pianistChoiceSchema.safeParse(pianistForm.value)
  pianistFieldErrors.value = result.success ? {} : zodErrorsToFieldMap(result.error, t)
}, { deep: true })

// The page behind an open window (pause/lunch, missing student, or pianist) must not scroll
useModalScrollLock(pauseModalOpen, missingStudentModalOpen, pianistModalOpen)

function openMissingStudentModal(dayIndex: number) {
  missingStudentTargetDayIndex.value = dayIndex
  missingSearchText.value = ''
  missingCandidates.value = []
  missingStudentError.value = ''
  missingStudentModalOpen.value = true
  runMissingSearch()
}

let missingSearchDebounce: ReturnType<typeof setTimeout> | undefined
function debouncedMissingSearch() {
  if (missingSearchDebounce) clearTimeout(missingSearchDebounce)
  missingSearchDebounce = setTimeout(runMissingSearch, 350)
}

async function runMissingSearch() {
  searchingMissing.value = true
  try {
    missingCandidates.value = await api.searchMissingCandidates(currentScope.value, missingSearchText.value || undefined)
  } catch (e) {
    missingStudentError.value = extractErrorMessage(e)
  } finally {
    searchingMissing.value = false
  }
}

async function confirmAddMissing(studentId: string) {
  if (missingStudentTargetDayIndex.value === null) return
  addingMissingId.value = studentId
  missingStudentError.value = ''
  try {
    await api.addMissingStudent(currentScope.value, missingStudentTargetDayIndex.value, studentId)
    missingStudentModalOpen.value = false
    await loadBoard()
  } catch (e) {
    missingStudentError.value = extractErrorMessage(e)
  } finally {
    addingMissingId.value = null
  }
}

loadRounds()
</script>

<style scoped>
.contest-type-toggle {
  display: flex;
  gap: .5rem;
}

.filter-select {
  max-width: 220px;
}

.legend-row {
  display: flex;
  gap: 1rem;
  flex-wrap: wrap;
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: .35rem;
  font-size: .75rem;
  color: var(--muted);
  font-weight: 600;
}

.legend-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  display: inline-block;
}

.legend-dot-active {
  background: #4caf50;
}

.legend-dot-inactive {
  background: #d0d0d0;
}

.legend-swatch {
  width: 12px;
  height: 12px;
  border-radius: 3px;
  display: inline-block;
}

.legend-swatch-overtime {
  background: #ffcc80;
  border: 1px solid #e65100;
}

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
  min-width: 290px;
  max-width: 290px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  max-height: 78vh;
}

.board-column-header {
  display: flex;
  align-items: center;
  gap: .5rem;
  padding: .85rem 1rem .5rem;
  flex-wrap: wrap;
}

.board-column-header h3 {
  margin: 0;
  font-size: .9rem;
  flex: 1;
}

.badge-sm {
  font-size: .65rem;
  padding: .1rem .45rem;
}

.board-column-actions {
  display: flex;
  gap: .4rem;
  padding: 0 1rem .75rem;
  border-bottom: 1.5px solid var(--border);
}

.column-footer-actions {
  display: flex;
  flex-direction: column;
  gap: .4rem;
  padding: 0 .75rem .75rem;
}

.board-list {
  padding: .75rem;
  display: flex;
  flex-direction: column;
  gap: .6rem;
  overflow-y: auto;
  min-height: 60px;
}

.insert-pause-btn {
  justify-content: center;
}

.entry-card {
  background: var(--white);
  border: 1.5px solid var(--border);
  border-left: 4px solid var(--navy, #1a2b4a);
  border-radius: 8px;
  padding: .6rem .7rem;
  cursor: grab;
  font-size: .82rem;
}

.entry-card:active {
  cursor: grabbing;
}

.entry-pause {
  background: var(--gold-50, #fdf8ee);
  border: 1.5px dashed var(--gold, #e8b84b);
  border-left: 1.5px dashed var(--gold, #e8b84b);
  text-align: center;
}

.entry-pause-label {
  font-weight: 800;
  letter-spacing: .03em;
  text-transform: uppercase;
  font-size: .75rem;
  color: #9a6b00;
  justify-content: center;
}

.entry-conflict {
  background: #ffe1e1;
  border-color: #e57373;
  border-left-color: #c62828;
}

.entry-overtime {
  background: #fff3e0;
  border-color: #ffb74d;
  border-left-color: #e65100;
}

.entry-inactive {
  opacity: .6;
}

.entry-inactive:hover {
  opacity: .85;
}

.status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
  margin-right: .1rem;
}

.status-dot-active {
  background: #4caf50;
}

.status-dot-inactive {
  background: #b0b0b0;
}

.entry-main {
  display: flex;
  align-items: center;
  gap: .4rem;
  justify-content: space-between;
}

.entry-main strong {
  display: flex;
  align-items: center;
  gap: .35rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.entry-times {
  font-size: .74rem;
  color: var(--muted);
  margin-top: .2rem;
}

.entry-actions {
  display: flex;
  align-items: center;
  gap: .4rem;
  margin-top: .4rem;
}

.entry-duration-input {
  width: 52px;
  padding: .2rem .3rem;
  font-size: .75rem;
  border: 1px solid var(--border);
  border-radius: 4px;
}

.muted-text {
  color: var(--muted);
  font-size: .75rem;
}

.missing-candidates-list {
  display: flex;
  flex-direction: column;
  gap: .5rem;
  max-height: 260px;
  overflow-y: auto;
  margin: .75rem 0;
}

.missing-candidate-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: .5rem .7rem;
  border: 1.5px solid var(--border);
  border-radius: 8px;
  font-size: .85rem;
}

.collision-list {
  margin: .75rem 0;
  padding-left: 1.25rem;
  font-size: .85rem;
  color: var(--red, #c00);
}
</style>