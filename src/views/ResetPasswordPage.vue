<template>
  <AuthLayout>
    <template v-if="!linkValid">
      <h1 class="login-heading">{{ t('auth.resetPassword.invalidLink.heading') }}</h1>
      <p class="login-sub">{{ t('auth.resetPassword.invalidLink.message') }}</p>
      <router-link to="/forgot-password" class="btn btn-primary"
        style="width:100%; justify-content:center; padding:.85rem; text-decoration:none;">
        {{ t('auth.resetPassword.invalidLink.cta') }}
      </router-link>
    </template>

    <template v-else-if="!done">
      <h1 class="login-heading">{{ t('auth.resetPassword.heading') }}</h1>
      <p class="login-sub">{{ t('auth.resetPassword.sub') }}</p>

      <div class="form-group">
        <div class="field-label-row">
          <label class="form-label">{{ t('auth.resetPassword.newPassword') }}</label>
          <button type="button" class="generate-link" @click="suggestPassword">
            {{ t('auth.resetPassword.generate') }}
          </button>
        </div>
        <div class="password-field-wrapper">
          <input class="form-input" :class="{ 'has-error': fieldErrors.password }"
            :type="showPassword ? 'text' : 'password'" v-model="password" placeholder="••••••••"
            @keydown.enter="submit" />
          <button type="button" class="toggle-visibility" @click="showPassword = !showPassword"
            :aria-label="showPassword ? 'Hide password' : 'Show password'">
            {{ showPassword ? '🙈' : '👁' }}
          </button>
        </div>
        <span v-if="fieldErrors.password" class="field-error">{{ fieldErrors.password }}</span>
      </div>
      <div class="form-group" style="margin-bottom: 1.75rem">
        <label class="form-label">{{ t('auth.resetPassword.confirmPassword') }}</label>
        <div class="password-field-wrapper">
          <input class="form-input" :class="{ 'has-error': fieldErrors.confirmPassword }"
            :type="showConfirmPassword ? 'text' : 'password'" v-model="confirmPassword" placeholder="••••••••"
            @keydown.enter="submit" />
          <button type="button" class="toggle-visibility" @click="showConfirmPassword = !showConfirmPassword"
            :aria-label="showConfirmPassword ? 'Hide password' : 'Show password'">
            {{ showConfirmPassword ? '🙈' : '👁' }}
          </button>
        </div>
        <span v-if="fieldErrors.confirmPassword" class="field-error">{{ fieldErrors.confirmPassword }}</span>
      </div>

      <div v-if="error" class="error-banner">⚠️ {{ error }}</div>

      <button class="btn btn-primary" style="width:100%; justify-content:center; padding:.85rem;" :disabled="loading"
        @click="submit">
        {{ loading ? t('auth.resetPassword.submitting') : t('auth.resetPassword.submit') }}
      </button>
    </template>

    <template v-else>
      <h1 class="login-heading">{{ t('auth.resetPassword.success.heading') }}</h1>
      <p class="login-sub">{{ t('auth.resetPassword.success.message') }}</p>
      <router-link to="/login" class="btn btn-primary"
        style="width:100%; justify-content:center; padding:.85rem; text-decoration:none;">
        {{ t('auth.resetPassword.goToLogin') }}
      </router-link>
    </template>
  </AuthLayout>
</template>
<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { usePasswordApi } from '../composables/useSessionApi'
import { generateStrongPassword } from '../utiles/generateStrongPassword'
import { resetPasswordSchema } from '../validation/resetPassword.schema'
import { zodErrorsToFieldMap } from '../utiles/zod.utiles'
import AuthLayout from '../components/AuthLayout.vue'

const { t } = useI18n()
const route = useRoute()
const api = usePasswordApi()

const token = ref('')
const email = ref('')
const linkValid = ref(true)

const password = ref('')
const confirmPassword = ref('')
const showPassword = ref(false)
const showConfirmPassword = ref(false)
const loading = ref(false)
const error = ref('')
const fieldErrors = ref<Record<string, string>>({})
const done = ref(false)

onMounted(() => {
  const rawToken = route.query.t
  const rawEmail = route.query.u
  token.value = typeof rawToken === 'string' ? rawToken : ''
  email.value = typeof rawEmail === 'string' ? rawEmail : ''

  if (!token.value || !email.value) {
    linkValid.value = false
  }
})
function suggestPassword() {
  const generated = generateStrongPassword()
  password.value = generated
  confirmPassword.value = generated
  showPassword.value = true
  showConfirmPassword.value = true
  error.value = ''
  fieldErrors.value = {}
}
async function submit() {
  error.value = ''
  fieldErrors.value = {}

  const result = resetPasswordSchema.safeParse({
    password: password.value,
    confirmPassword: confirmPassword.value,
  })
  if (!result.success) {
    fieldErrors.value = zodErrorsToFieldMap(result.error, t)
    return
  }

  loading.value = true
  try {
    await api.updateAnonymous(email.value, token.value, password.value)
    done.value = true
  } catch (e: any) {
    // Global axios interceptor already toasts backend error messages
    // (e.g. expired/invalid token, token already used).
    error.value = e?.message ?? t('common.error')
  } finally {
    loading.value = false
  }
}
</script>
<style scoped>
/* The frame (card, logo, art panel, heading, error box) lives in AuthLayout.vue */
.field-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.generate-link {
  background: none;
  border: none;
  padding: 0;
  cursor: pointer;
  color: var(--navy);
  font-weight: 700;
  font-size: .75rem;
  text-transform: uppercase;
  letter-spacing: .03em;
}

.generate-link:hover {
  text-decoration: underline;
}

.password-field-wrapper {
  position: relative;
}

.password-field-wrapper .form-input {
  padding-right: 2.6rem;
}

.toggle-visibility {
  position: absolute;
  right: .5rem;
  top: 50%;
  transform: translateY(-50%);
  background: none;
  border: none;
  cursor: pointer;
  font-size: 1.05rem;
  line-height: 1;
  padding: .25rem;
  opacity: .7;
}

.toggle-visibility:hover {
  opacity: 1;
}
</style>