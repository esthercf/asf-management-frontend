<template>
  <div class="page">
    <aside class="sidebar">
      <a href="https://www.andorrasaxfest.com/" target="_blank" rel="noopener" class="sidebar-logo"
        :title="t('common.visitOfficialSite')">
        <img :src="logoUrl" alt="Andorra Sax Fest" class="sidebar-logo-image" />
        <div>
          <div class="logo-text">SaxFest</div>
          <div class="logo-sub">{{ t('manager.panel') }}</div>
        </div>
      </a>

      <div class="nav-item" :class="{ active: view === 'home' }" @click="view = 'home'">
        <span class="nav-icon">📊</span> {{ t('manager.home.nav') }}
      </div>
      <span class="nav-section-label">{{ t('manager.manage') }}</span>
      <div class="nav-item" :class="{ active: view === 'users' }" @click="view = 'users'">
        <span class="nav-icon">👥</span> {{ t('manager.nav.users') }}
      </div>
      <div class="nav-item" :class="{ active: view === 'festivalEvents' }" @click="view = 'festivalEvents'">
        <span class="nav-icon">📅</span> {{ t('manager.nav.festivalEvents') }}
      </div>
      <div class="nav-item" :class="{ active: view === 'eventStyles' }" @click="view = 'eventStyles'">
        <span class="nav-icon">🎨</span> {{ t('manager.nav.eventStyles') }}
      </div>
      <div class="nav-item" :class="{ active: view === 'activities' }" @click="view = 'activities'">
        <span class="nav-icon">🎓</span> {{ t('manager.nav.activities') }}
      </div>
      <div class="nav-item" :class="{ active: view === 'purchases' }" @click="view = 'purchases'">
        <span class="nav-icon">🎫</span> {{ t('manager.nav.purchases') }}
      </div>
      <div class="nav-item" :class="{ active: view === 'scheduleGen' }" @click="view = 'scheduleGen'">
        <span class="nav-icon">📄</span> {{ t('manager.nav.scheduleGen') }}
      </div>
      <div class="nav-item" :class="{ active: view === 'programme' }" @click="view = 'programme'">
        <span class="nav-icon">🗒️</span> {{ t('manager.nav.programme') }}
      </div>
      <div class="nav-item" :class="{ active: view === 'bookingLimits' }" @click="view = 'bookingLimits'">
        <span class="nav-icon">⚖️</span> {{ t('manager.nav.bookingLimits') }}
      </div>
      <div class="nav-item" :class="{ active: view === 'faq' }" @click="view = 'faq'">
        <span class="nav-icon">📋</span> {{ t('manager.nav.faq') }}
      </div>
      <div class="nav-item" :class="{ active: view === 'diplomas' }" @click="view = 'diplomas'">
        <span class="nav-icon">🎓</span> {{ t('manager.nav.diplomas') }}
      </div>
      <div class="nav-item" :class="{ active: view === 'rehearsals' }" @click="view = 'rehearsals'">
        <span class="nav-icon">🎻</span> {{ t('manager.nav.rehearsals') }}
      </div>
      <div class="nav-item" :class="{ active: view === 'contestSettings' }" @click="view = 'contestSettings'">
        <span class="nav-icon">🎼</span> {{ t('manager.nav.contestSettings') }}
      </div>
      <div class="nav-item" :class="{ active: view === 'performanceOrder' }" @click="view = 'performanceOrder'">
        <span class="nav-icon">🎲</span> {{ t('manager.nav.performanceOrder') }}
      </div>
      <div class="nav-item" :class="{ active: view === 'documents' }" @click="view = 'documents'">
        <span class="nav-icon">🗂️</span> {{ t('manager.nav.documents') }}
      </div>
      <div class="nav-item" :class="{ active: view === 'daySchedules' }" @click="view = 'daySchedules'">
        <span class="nav-icon">🗓️</span> {{ t('manager.nav.daySchedules') }}
      </div>
      <span class="nav-section-label">{{ t('manager.nav.bookingSection') }}</span>
      <div class="nav-item" @click="router.push('/staff')">
        <span class="nav-icon">🏠</span> {{ t('manager.nav.bookingOversight') }}
      </div>

      <!-- Future sections: masterclass purchases, role management —
           not built yet, left out deliberately rather than added as
           non-functional stubs. -->

      <div class="sidebar-footer">
        <div v-if="auth.displayName" class="user-chip">
          <div class="avatar avatar-sage">{{ auth.initials }}</div>
          <div class="user-chip-info">
            <div class="name">{{ auth.displayName }}</div>
          </div>
        </div>
        <button class="btn btn-secondary btn-sm" style="width:100%; margin-top:.75rem; justify-content:center;"
          @click="logout">
          {{ t('auth.logout') }}
        </button>
      </div>
    </aside>

    <main class="main">
      <ManagerHomeView v-if="view === 'home'" />
      <ManagerUsersView v-if="view === 'users'" />
      <ManagerFestivalEventsView v-if="view === 'festivalEvents'" />
      <ManagerEventStylesView v-if="view === 'eventStyles'" />
      <ManagerActivitiesView v-if="view === 'activities'" />
      <ManagerMasterclassPurchasesView v-if="view === 'purchases'" />
      <ManagerScheduleGenerationView v-if="view === 'scheduleGen'" />
      <ManagerProgrammeView v-if="view === 'programme'" />
      <ManagerBookingLimitsView v-if="view === 'bookingLimits'" />
      <ManagerFaqView v-if="view === 'faq'" />
      <ManagerDiplomasView v-if="view === 'diplomas'" />
      <ManagerRehearsalOrderView v-if="view === 'rehearsals'" />
      <ManagerContestSettingsView v-if="view === 'contestSettings'" />
      <ManagerPerformanceOrderView v-if="view === 'performanceOrder'" />
      <ManagerDaySchedulesView v-if="view === 'daySchedules'" />
      <ManagerDocumentsView v-if="view === 'documents'" />
    </main>
  </div>
</template>

<script setup lang="ts">
import ManagerProgrammeView from '../components/ManagerProgrammeView.vue'
import { ref, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth.store'
import { useSessionApi } from '../composables/useSessionApi'
import ManagerHomeView from '../components/ManagerHomeView.vue'
import ManagerUsersView from '../components/ManagerUsersView.vue'
import ManagerFestivalEventsView from '../components/ManagerFestivalEventsView.vue'
import ManagerEventStylesView from '../components/ManagerEventStylesView.vue'
import ManagerActivitiesView from '../components/ManagerActivitiesView.vue'
import ManagerMasterclassPurchasesView from '../components/ManagerMasterclassPurchasesView.vue'
import ManagerScheduleGenerationView from '../components/ManagerScheduleGenerationView.vue'
import ManagerBookingLimitsView from '../components/ManagerBookingLimitsView.vue'
import logoUrl from '../assets/logo.jpg'
import ManagerDiplomasView from '../components/ManagerDiplomasView.vue'
import ManagerRehearsalOrderView from '../components/ManagerRehearsalOrderView.vue'
import ManagerContestSettingsView from '../components/ManagerContestSettingsView.vue'
import ManagerPerformanceOrderView from '../components/ManagerPerformanceOrderView.vue'
import ManagerDaySchedulesView from '../components/ManagerDaySchedulesView.vue'
import ManagerFaqView from '../components/ManagerFaqView.vue'
import ManagerDocumentsView from '../components/ManagerDocumentsView.vue'

const { t } = useI18n()
const router = useRouter()
const auth = useAuthStore()
const sessionApi = useSessionApi()

type ViewName = 'home' | 'users' | 'festivalEvents' | 'eventStyles' | 'activities' | 'scheduleGen' | 'bookingLimits' | 'faq' | 'purchases' | 'diplomas' | 'rehearsals' | 'contestSettings' | 'performanceOrder' | 'daySchedules' | 'programme' | 'documents'
const view = ref<ViewName>('home')

async function logout() {
  try { await sessionApi.logout() } finally {
    auth.clear()
    router.push('/login')
  }
}
onMounted(() => {
  void auth.loadDisplayName()
})
</script>