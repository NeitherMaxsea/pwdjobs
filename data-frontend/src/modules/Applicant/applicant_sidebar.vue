<script setup>
import { computed } from 'vue'
import mathLogo from '@/assets/math.png'

const props = defineProps({
  activeSection: {
    type: String,
    required: true,
  },
  sidebarItems: {
    type: Array,
    required: true,
  },
  sidebarSettingsItem: {
    type: Object,
    required: true,
  },
  applicantName: {
    type: String,
    default: 'Applicant Workspace',
  },
  applicantEmail: {
    type: String,
    default: 'applicant@workspace.local',
  },
  applicantInitials: {
    type: String,
    default: 'AP',
  },
  profileCompletion: {
    type: Number,
    default: 72,
  },
})

const emit = defineEmits(['select-section', 'logout'])

const sectionDescriptions = {
  overview: 'Progress, updates, and your current activity',
  'find-jobs': 'Fresh opportunities matched to your profile',
  applications: 'Track where you are in each application',
  interviews: 'Prepare for upcoming employer conversations',
  settings: 'Preferences, support, and account controls',
}

const navigationCountLabel = computed(() => `${props.sidebarItems.length + 1} views`)
const normalizedProfileCompletion = computed(() => Math.max(0, Math.min(100, props.profileCompletion)))
const profileCompletionWidth = computed(() => `${normalizedProfileCompletion.value}%`)
const profileCompletionLabel = computed(() => `${normalizedProfileCompletion.value}% profile ready`)

const selectSection = (sectionId) => {
  emit('select-section', sectionId)
}

const handleLogout = () => {
  emit('logout')
}
</script>

<template>
  <aside class="applicant-sidebar">
    <div class="applicant-sidebar__ambient applicant-sidebar__ambient--top" aria-hidden="true" />
    <div class="applicant-sidebar__ambient applicant-sidebar__ambient--bottom" aria-hidden="true" />

    <div class="applicant-sidebar__brand">
      <div class="applicant-sidebar__brand-mark">
        <img :src="mathLogo" alt="Applicant sidebar logo" class="applicant-sidebar__brand-logo" />
      </div>
      <div class="applicant-sidebar__brand-copy">
        <span>PWD Platform</span>
        <strong>Applicant Workspace</strong>
      </div>
    </div>

    <section class="applicant-sidebar__profile-card" aria-label="Applicant profile summary">
      <div class="applicant-sidebar__profile-top">
        <div class="applicant-sidebar__avatar">{{ applicantInitials }}</div>
        <div class="applicant-sidebar__profile-copy">
          <span class="applicant-sidebar__eyebrow">Career Hub</span>
          <strong>{{ applicantName }}</strong>
          <p>{{ applicantEmail }}</p>
        </div>
      </div>

      <div class="applicant-sidebar__progress-card">
        <div class="applicant-sidebar__progress-copy">
          <span>Profile strength</span>
          <strong>{{ profileCompletionLabel }}</strong>
        </div>
        <div
          class="applicant-sidebar__progress-track"
          role="progressbar"
          :aria-valuenow="normalizedProfileCompletion"
          aria-valuemin="0"
          aria-valuemax="100"
        >
          <span class="applicant-sidebar__progress-fill" :style="{ width: profileCompletionWidth }" />
        </div>
      </div>
    </section>

    <nav class="applicant-sidebar__nav">
      <div class="applicant-sidebar__nav-head">
        <p class="applicant-sidebar__nav-title">Navigation</p>
        <span class="applicant-sidebar__nav-count">{{ navigationCountLabel }}</span>
      </div>

      <button
        v-for="item in sidebarItems"
        :key="item.id"
        type="button"
        class="applicant-sidebar__link"
        :class="{ 'is-active': activeSection === item.id }"
        :aria-current="activeSection === item.id ? 'page' : undefined"
        @click="selectSection(item.id)"
      >
        <span class="applicant-sidebar__link-glow" aria-hidden="true" />
        <span class="applicant-sidebar__link-icon" aria-hidden="true">
          <i :class="item.icon" />
        </span>
        <span class="applicant-sidebar__link-copy">
          <span class="applicant-sidebar__link-label">{{ item.label }}</span>
          <span class="applicant-sidebar__link-description">{{ sectionDescriptions[item.id] }}</span>
        </span>
        <span class="applicant-sidebar__link-rail" aria-hidden="true">{{ activeSection === item.id ? 'Open' : '' }}</span>
      </button>
    </nav>

    <div class="applicant-sidebar__divider" aria-hidden="true" />

    <div class="applicant-sidebar__footer">
      <p class="applicant-sidebar__footer-title">Account</p>

      <button
        type="button"
        class="applicant-sidebar__footer-link"
        :class="{ 'is-active': activeSection === 'profile' }"
        @click="selectSection('profile')"
      >
        <i class="bi bi-person-circle" aria-hidden="true" />
        <span>Edit Profile</span>
      </button>

      <button
        type="button"
        class="applicant-sidebar__footer-link"
        :class="{ 'is-active': activeSection === sidebarSettingsItem.id }"
        :aria-current="activeSection === sidebarSettingsItem.id ? 'page' : undefined"
        @click="selectSection(sidebarSettingsItem.id)"
      >
        <i :class="sidebarSettingsItem.icon" aria-hidden="true" />
        <span>{{ sidebarSettingsItem.label }}</span>
      </button>

      <button type="button" class="applicant-sidebar__footer-link applicant-sidebar__footer-link--logout" @click="handleLogout">
        <i class="bi bi-box-arrow-right" aria-hidden="true" />
        <span>Log Out</span>
      </button>
    </div>
  </aside>
</template>

<style scoped src="@/components/applicant_sidebar.css"></style>
