<template>
  <AuthLayout>
    <h1 class="login-heading">{{ t('auth.login.heading') }}</h1>
    <p class="login-sub">{{ t('auth.login.sub') }}</p>

    <div class="form-group">
      <label class="form-label">{{ t('auth.login.email') }}</label>
      <input class="form-input" :class="{ 'has-error': fieldErrors.email }" type="email" v-model="email"
        placeholder="you@email.sax" @keydown.enter="login" />
      <span v-if="fieldErrors.email" class="field-error">{{ fieldErrors.email }}</span>
    </div>
    <div class="form-group" style="margin-bottom: .6rem">
      <label class="form-label">{{ t('auth.login.password') }}</label>
      <div class="password-input-wrap">
        <input class="form-input" :class="{ 'has-error': fieldErrors.password }"
          :type="showPassword ? 'text' : 'password'" v-model="password" placeholder="••••••••"
          @keydown.enter="login" />
        <button type="button" class="password-toggle" :aria-label="showPassword ? 'Hide password' : 'Show password'"
          @click="showPassword = !showPassword">
          {{ showPassword ? '🙈' : '👁' }}
        </button>
      </div>
      <span v-if="fieldErrors.password" class="field-error">{{ fieldErrors.password }}</span>
    </div>
    <div class="forgot-link">
      <router-link to="/forgot-password">{{ t('auth.login.forgot') }}</router-link>
    </div>
    <div v-if="error" class="error-banner">⚠️ {{ error }}</div>

    <button class="btn btn-primary" style="width:100%; justify-content:center; padding:.85rem;" :disabled="loading"
      @click="login">
      <InlineSpinner v-if="loading" />
      <template v-else>
        {{ t('auth.login.submit') }}
      </template>
    </button>
  </AuthLayout>
</template>
<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useAuthStore } from '../stores/auth.store';
import { useUserProfileStore } from '../stores/user-profile.store';
import { loginSchema } from '../validation/login.schema';
import { zodErrorsToFieldMap } from '../utiles/zod.utiles';
import { useSessionApi } from '../composables/useSessionApi';
import InlineSpinner from '../components/InlineSpinner.vue';
import AuthLayout from '../components/AuthLayout.vue';

const { t, te } = useI18n()

const router = useRouter()
const api = useSessionApi()
const auth = useAuthStore()
const userProfile = useUserProfileStore()
const fieldErrors = ref<Record<string, string>>({})
const email = ref('')
const password = ref('')
const showPassword = ref(false)
const loading = ref(false)
const error = ref('')

async function login() {
  error.value = ''
  fieldErrors.value = {}

  const result = loginSchema.safeParse({ email: email.value, password: password.value })
  if (!result.success) {
    fieldErrors.value = zodErrorsToFieldMap(result.error, t)
    return
  }

  loading.value = true
  try {
    const session = await api.login(email.value, password.value)
    auth.setSession(session)

    // This frontend is Management-only — Staff, Contestants, and any
    // other role have nothing to do here at all (both /staff and
    // /manager require the same Root/Manager access). Reject clearly
    // rather than sending them to a dashboard they can't actually use.
    if (!auth.isManager) {
      await api.logout().catch(() => { })
      auth.clear()
      error.value = t('auth.login.error.noAccess')
      return
    }

    // Fetch full user profile so we know bookingTypeEnum, etc.
    await userProfile.fetch(session.userId)

    router.push('/manager')
  } catch (e: any) {
    if (e?.response?.status === 429) {
      error.value = t('errors.TooManyRequests')
      return
    }
    const code = e?.response?.data?.code
    // te() genuinely checks whether the key exists — t() alone can't be
    // used for this, since it returns the raw key string itself (e.g.
    // "errors.SomeCode") on a miss rather than undefined/empty, which
    // would make this always look "truthy" even when the translation
    // doesn't actually exist.
    error.value = code && te(`errors.${code}`)
      ? t(`errors.${code}`)
      : t('auth.login.error.failed')
  } finally {
    loading.value = false
  }
}
</script>
<style scoped>
/* The frame (card, logo, art panel, heading, error box) lives in AuthLayout.vue */
.password-input-wrap { position: relative; }
.password-input-wrap .form-input { padding-right: 2.6rem; }

.password-toggle {
  position: absolute;
  right: .6rem;
  top: 50%;
  transform: translateY(-50%);
  background: none;
  border: none;
  cursor: pointer;
  font-size: 1.1rem;
  line-height: 1;
  padding: .2rem;
  opacity: .7;
}
.password-toggle:hover { opacity: 1; }

.forgot-link { text-align: right; margin-bottom: 1.5rem; }
.forgot-link a { color: var(--navy); font-weight: 700; font-size: .8rem; text-decoration: none; }
.forgot-link a:hover { text-decoration: underline; }
</style>