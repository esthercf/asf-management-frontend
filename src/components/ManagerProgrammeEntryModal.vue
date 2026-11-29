<template>
  <Teleport to="body">
    <div class="modal-overlay" @click.self="emit('close')">
      <div class="modal">
        <h2 class="modal-title">{{ entry ? t('manager.programme.editLine') : t('manager.programme.addLine') }}</h2>
        <p v-if="entry && entry.sourceEventIds.length > 0 && !entry.editedByHand" class="muted-text">
          {{ t('manager.programme.editKeepsHint') }}
        </p>

        <div v-if="!entry" class="form-group">
          <label class="form-label">{{ t('manager.programme.date') }}</label>
          <input class="form-input" type="date" :min="`${year}-01-01`" :max="`${year}-12-31`"
            :class="{ 'has-error': errors.date }" v-model="form.date" />
          <span v-if="errors.date" class="field-error">{{ errors.date }}</span>
        </div>

        <div class="form-group">
          <label class="form-label">{{ t('manager.programme.lineTitle') }}</label>
          <input class="form-input" maxlength="200" :class="{ 'has-error': errors.title }" v-model="form.title" />
          <span v-if="errors.title" class="field-error">{{ errors.title }}</span>
        </div>

        <div class="form-group">
          <label class="form-label">{{ t('manager.programme.timeText') }}</label>
          <input class="form-input" maxlength="60" :class="{ 'has-error': errors.timeText }" v-model="form.timeText"
            :placeholder="t('manager.programme.timeTextPlaceholder')" />
          <span v-if="errors.timeText" class="field-error">{{ errors.timeText }}</span>
        </div>

        <div class="form-group">
          <label class="form-label">{{ t('manager.programme.details') }}</label>
          <textarea class="form-input" rows="2" maxlength="500" :class="{ 'has-error': errors.details }"
            v-model="form.details"></textarea>
          <span v-if="errors.details" class="field-error">{{ errors.details }}</span>
        </div>

        <div class="form-group">
          <label class="form-label">{{ t('manager.programme.place') }}</label>
          <textarea class="form-input" rows="2" maxlength="150" :class="{ 'has-error': errors.place }"
            v-model="form.place"></textarea>
          <span v-if="errors.place" class="field-error">{{ errors.place }}</span>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label class="check-row">
              <input type="checkbox" v-model="form.hasColour" /> {{ t('manager.programme.titleColour') }}
            </label>
            <input v-if="form.hasColour" type="color" class="colour-input" v-model="form.colorHex" />
            <span v-if="errors.colorHex" class="field-error">{{ errors.colorHex }}</span>
          </div>
          <div class="form-group">
            <label class="check-row">
              <input type="checkbox" v-model="form.isDayBanner" /> {{ t('manager.programme.dayBanner') }}
            </label>
          </div>
        </div>

        <div v-if="error" class="error-banner">⚠️ {{ error }}</div>
        <div class="modal-footer">
          <button v-if="entry" class="btn btn-danger" :disabled="saving" @click="removeLine">{{ t('common.delete') }}</button>
          <div style="flex:1"></div>
          <button class="btn btn-secondary" @click="emit('close')">{{ t('common.cancel') }}</button>
          <button class="btn btn-primary" :disabled="saving" @click="save">
            <InlineSpinner v-if="saving" />
            <span v-else>{{ t('common.save') }}</span>
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import InlineSpinner from './InlineSpinner.vue'
import { extractErrorMessage } from '../utiles/error.utiles'
import { zodErrorsToFieldMap } from '../utiles/zod.utiles'
import { useModalScrollLock } from '../composables/useModalScrollLock'
import { useManagerProgrammeApi } from '../composables/useManagerProgrammeApi'
import { programmeEntryFormSchema } from '../validation/programme.schema'
import type { ProgrammeEntryDto } from '../types/manager-programme.types'

const props = defineProps<{
  programmeId: string
  year: number
  entry: ProgrammeEntryDto | null // null = a new line
  defaultDate: string // for a new line
}>()
const emit = defineEmits<{ close: []; saved: [] }>()

const { t } = useI18n()
const api = useManagerProgrammeApi()
const schema = computed(() => programmeEntryFormSchema(props.year))

const e = props.entry
const form = ref({
  date: e?.date ?? props.defaultDate,
  title: e?.title ?? '',
  timeText: e?.timeText ?? '',
  details: e?.details ?? '',
  place: e?.place ?? '',
  hasColour: !!e?.colorHex,
  colorHex: e?.colorHex ? `#${e.colorHex.toLowerCase()}` : '#000000', // the picker works with '#rrggbb'
  isDayBanner: e?.isDayBanner ?? false,
})
const errors = ref<Record<string, string>>({})
const error = ref('')
const saving = ref(false)

// Once a message is showing, re-check on every change so it goes away as soon as the field is fixed
watch(form, () => {
  if (Object.keys(errors.value).length === 0) return
  const result = schema.value.safeParse(form.value)
  errors.value = result.success ? {} : zodErrorsToFieldMap(result.error, t)
}, { deep: true })

async function save() {
  const result = schema.value.safeParse(form.value)
  if (!result.success) {
    errors.value = zodErrorsToFieldMap(result.error, t)
    return
  }
  errors.value = {}
  error.value = ''
  const f = result.data
  const content = {
    title: f.title,
    timeText: f.timeText || null,
    details: f.details || null,
    place: f.place || null,
    colorHex: f.hasColour ? f.colorHex.replace('#', '').toUpperCase() : null,
    isDayBanner: f.isDayBanner,
  }
  saving.value = true
  try {
    if (props.entry) await api.updateEntry(props.programmeId, props.entry.id, content)
    else await api.addEntry(props.programmeId, { date: f.date, ...content })
    emit('saved')
  } catch (err) {
    error.value = extractErrorMessage(err)
  } finally {
    saving.value = false
  }
}

async function removeLine() {
  if (!props.entry || !confirm(t('manager.programme.deleteLineConfirm'))) return
  saving.value = true
  error.value = ''
  try {
    await api.removeEntry(props.programmeId, props.entry.id)
    emit('saved')
  } catch (err) {
    error.value = extractErrorMessage(err)
  } finally {
    saving.value = false
  }
}

// The page behind the window must not scroll while it is open
useModalScrollLock(ref(true))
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

.colour-input {
  width: 60px;
  height: 32px;
  padding: 0;
  border: 1.5px solid var(--border);
  border-radius: 6px;
}
</style>