<template>
  <AuthLayout>
    <template v-if="!sent">
      <h1 class="login-heading">{{ t('auth.forgotPassword.heading') }}</h1>
      <p class="login-sub">{{ t('auth.forgotPassword.sub') }}</p>

      <div class="form-group" style="margin-bottom: 1.75rem">
        <label class="form-label">{{ t('auth.forgotPassword.email') }}</label>
        <input class="form-input" :class="{ 'has-error': fieldErrors.email }" type="email" v-model="email"
          placeholder="you@email.sax" @keydown.enter="submit" />
        <span v-if="fieldErrors.email" class="field-error">{{ fieldErrors.email }}</span>
      </div>

      <div v-if="error" class="error-banner">⚠️ {{ error }}</div>

      <button class="btn btn-primary" style="width:100%; justify-content:center; padding:.85rem;" :disabled="loading"
        @click="submit">
        {{ loading ? t('auth.forgotPassword.submitting') : t('auth.forgotPassword.submit') }}
      </button>
    </template>

    <template v-else>
      <h1 class="login-heading">{{ t('auth.forgotPassword.success.heading') }}</h1>
      <p class="login-sub">{{ t('auth.forgotPassword.success.message') }}</p>
    </template>

    <div class="back-link">
      <router-link to="/login">{{ t('auth.forgotPassword.backToLogin') }}</router-link>
    </div>
  </AuthLayout>
</template>
<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { usePasswordApi } from '../composables/useSessionApi'
import { forgotPasswordSchema } from '../validation/forgotPassword.schema'
import { zodErrorsToFieldMap } from '../utiles/zod.utiles'
import AuthLayout from '../components/AuthLayout.vue'

const { t } = useI18n()
const api = usePasswordApi()

const email = ref('')
const loading = ref(false)
const error = ref('')
const fieldErrors = ref<Record<string, string>>({})
const sent = ref(false)

async function submit() {
  error.value = ''
  fieldErrors.value = {}

  const result = forgotPasswordSchema.safeParse({ email: email.value })
  if (!result.success) {
    fieldErrors.value = zodErrorsToFieldMap(result.error, t)
    return
  }

  loading.value = true
  try {
    await api.requestReset(email.value.trim().toLowerCase())
    // Always show the same success state, regardless of whether the email
    // matched an account — the backend's toast (if any) already surfaces
    // real errors like rate limiting; we don't want to leak account existence here.
    sent.value = true
  } catch {
    // Global axios interceptor already toasts the real backend error
    // message for this — no local banner needed here, since setting one
    // unconditionally would just duplicate that toast every time rather
    // than serve as a genuine fallback.
  } finally {
    loading.value = false
  }
}
</script>
<style scoped>
/* The frame (card, logo, art panel, heading, error box) lives in AuthLayout.vue */
.back-link { margin-top: 1.75rem; text-align: center; }
.back-link a { color: var(--navy); font-weight: 700; font-size: .85rem; text-decoration: none; }
.back-link a:hover { text-decoration: underline; }
</style>