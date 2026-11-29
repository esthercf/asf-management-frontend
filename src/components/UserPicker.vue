<template>
  <div class="student-picker">
    <div v-if="modelValue" class="picked-chip">
      <span>
        {{ fullName(modelValue) }} — {{ modelValue.email }}
        <span v-if="modelValue.folderCode"> ({{ modelValue.folderCode }})</span>
      </span>
      <button v-if="!disabled" class="clear-btn" type="button" :title="t('common.delete')"
        @click="emit('update:modelValue', null)">✕</button>
    </div>
    <div v-else class="search-wrap">
      <input class="form-input" :class="{ 'has-error': hasError }" :disabled="disabled" v-model="query"
        maxlength="100" :placeholder="placeholder" @input="onInput" @focus="open = true" @blur="onBlur" />
      <div v-if="open && results.length > 0" class="results-dropdown">
        <button v-for="u in results" :key="u.id" type="button" class="result-row" @mousedown.prevent="pick(u)">
          {{ fullName(u) }} — {{ u.email }} <span v-if="u.folderCode">({{ u.folderCode }})</span>
        </button>
      </div>
      <div v-else-if="open && searched && results.length === 0" class="no-results">{{ t('common.noResults') }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useManagerUserApi } from '../composables/useManagerUserApi'
import { RoleType } from '../enums/roles.enum'

/** A user as the picker shows and returns them */
export interface PickedUser {
  id: string
  email: string
  firstnames: string
  surnames: string
  folderCode?: string | null
}

const props = defineProps<{
  modelValue: PickedUser | null
  /** Only users with one of these roles are listed (e.g. contestants, or artists and jury) */
  roles: RoleType[]
  placeholder?: string
  disabled?: boolean
  hasError?: boolean
}>()

const emit = defineEmits<{ 'update:modelValue': [value: PickedUser | null] }>()

const { t } = useI18n()
const userApi = useManagerUserApi()

const MIN_CHARS = 2
const DEBOUNCE_MS = 300
const MAX_RESULTS = 10

const query = ref('')
const results = ref<PickedUser[]>([])
const open = ref(false)
const searched = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined
/** Each search gets a number: only the answer of the latest one is shown */
let latestSearch = 0

const fullName = (u: PickedUser) => `${u.firstnames} ${u.surnames}`.trim()

function onInput() {
  if (timer) clearTimeout(timer)
  timer = setTimeout(search, DEBOUNCE_MS)
}

async function search() {
  const text = query.value.trim()
  const mine = ++latestSearch
  if (text.length < MIN_CHARS) {
    results.value = []
    searched.value = false
    return
  }
  try {
    const page = await userApi.getUsers({ page: 1, limit: MAX_RESULTS, textFilter: text, roleType:props.roles })
    if (mine !== latestSearch) return // an older search answering late: ignored
    results.value = (page?.data ?? []).map(u => ({
      id: u.id, email: u.email, firstnames: u.firstnames, surnames: u.surnames, folderCode: u.folderCode ?? null,
    }))
    searched.value = true
  } catch {
    if (mine === latestSearch) results.value = []
  }
}

function pick(u: PickedUser) {
  emit('update:modelValue', u)
  query.value = ''
  results.value = []
  searched.value = false
  open.value = false
}

/** Closes the list after a click on a result had time to register */
function onBlur() {
  setTimeout(() => { open.value = false }, 150)
}

onBeforeUnmount(() => { if (timer) clearTimeout(timer) })
</script>

<style scoped>
.student-picker {
  position: relative;
}

.search-wrap {
  position: relative;
}

.results-dropdown {
  position: absolute;
  z-index: 20;
  left: 0;
  right: 0;
  top: calc(100% + 2px);
  max-height: 240px;
  overflow-y: auto;
  background: var(--white);
  border: 1.5px solid var(--border);
  border-radius: 8px;
  box-shadow: 0 6px 18px rgba(0, 0, 0, .08);
}

.result-row {
  display: block;
  width: 100%;
  text-align: left;
  padding: .45rem .7rem;
  border: none;
  background: none;
  font-size: .85rem;
  cursor: pointer;
}

.result-row:hover {
  background: var(--cream, #f5efe2);
}

.no-results {
  font-size: .8rem;
  color: var(--muted);
  padding: .35rem .2rem;
}

.picked-chip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: .5rem;
  padding: .45rem .7rem;
  border: 1.5px solid var(--border);
  border-radius: 8px;
  font-size: .85rem;
}

.clear-btn {
  border: none;
  background: none;
  cursor: pointer;
  font-size: .9rem;
}
</style>