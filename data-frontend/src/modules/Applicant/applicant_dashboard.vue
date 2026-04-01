<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import ApplicantNavbar from '@/modules/Applicant/applicant_navbar.vue'
import ApplicantSidebar from '@/modules/Applicant/applicant_sidebar.vue'
import { clearAuthSession, getApplicantApprovalStatus, getStoredAuthUser } from '@/lib/auth'

const router = useRouter()
const activeSection = ref('overview')
const authUser = ref(null)
const banNotice = ref(null)
const isLogoutConfirmOpen = ref(false)
const isLogoutSubmitting = ref(false)
const isDashboardEntering = ref(false)
const APPLICANT_ENTRY_TRANSITION_KEY = 'applicantDashboardEntryTransition'
const APPLICANT_WELCOME_TOAST_KEY = 'applicantWelcomeToastName'
const LOGOUT_TOAST_KEY = 'showLoggedOutToast'
const welcomeToastName = ref('')
let banPollId
let dashboardEntryTimerId
let welcomeToastTimerId

const openHelpCenter = () => {
  router.push('/support/help-center')
}

const openTermsAndPolicies = () => {
  router.push('/support/terms-of-use')
}

const openPersonalization = () => {
  activeSection.value = 'settings'
}

const openUpgradePlan = () => {
  activeSection.value = 'settings'
}

const sidebarItems = [
  { id: 'overview', label: 'Dashboard', icon: 'bi bi-grid' },
  { id: 'find-jobs', label: 'Find Job', icon: 'bi bi-search' },
  { id: 'applications', label: 'My Applications', icon: 'bi bi-file-earmark-text' },
  { id: 'interviews', label: 'Interviews', icon: 'bi bi-calendar-check' },
]

const sidebarSettingsItem = { id: 'settings', label: 'Settings', icon: 'bi bi-sliders2' }
const currentSidebarItem = computed(() => {
  return sidebarItems.find((item) => item.id === activeSection.value) || sidebarSettingsItem
})

const registration = computed(() => authUser.value?.applicant_registration || authUser.value?.applicantRegistration || null)
const applicantFirstName = computed(() => registration.value?.first_name || authUser.value?.name?.split(' ')?.[0] || 'Applicant')
const applicantLastName = computed(() => registration.value?.last_name || authUser.value?.name?.split(' ')?.slice(1).join(' ') || 'User')
const applicantName = computed(() => {
  const profile = registration.value
  if (profile?.first_name || profile?.last_name) {
    return `${profile.first_name || ''} ${profile.last_name || ''}`.trim()
  }

  return authUser.value?.name || 'Applicant'
})
const applicantEmail = computed(() => authUser.value?.email || 'No email available')
const applicantInitials = computed(() => {
  const firstInitial = applicantFirstName.value?.trim()?.charAt(0) || ''
  const lastInitial = applicantLastName.value?.trim()?.charAt(0) || ''
  return `${firstInitial}${lastInitial}`.trim().toUpperCase() || 'AP'
})
const applicantBarangay = computed(() => registration.value?.address_barangay || 'Not set')
const applicantDisability = computed(() => registration.value?.disability_type || 'Not set')
const applicantLanguage = computed(() => registration.value?.preferred_language || 'Not set')
const applicantJoined = computed(() => {
  const raw = authUser.value?.created_at || registration.value?.created_at
  if (!raw) return 'Recently'
  const parsed = new Date(raw)
  if (Number.isNaN(parsed.getTime())) return 'Recently'
  return parsed.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })
})
const applicantAddress = computed(() => {
  const city = registration.value?.address_city || 'Dasmarinas City'
  const province = registration.value?.address_province || 'Cavite'
  const barangay = registration.value?.address_barangay || 'Not set'
  return `${barangay}, ${city}, ${province}`
})
const applicantEmploymentStatus = computed(() => 'Actively Looking')
const applicantWorkSetup = computed(() => 'Remote / Hybrid')
const applicantAssistiveNeeds = computed(() => 'Screen magnifier support, flexible workstation access')
const profileCompletion = computed(() => {
  const profile = registration.value || {}
  const checklist = [
    profile.first_name,
    profile.last_name,
    profile.disability_type,
    profile.address_city,
    profile.address_barangay,
    profile.preferred_language,
    profile.contact_number,
  ]
  const completed = checklist.filter((item) => String(item || '').trim()).length
  return Math.max(40, Math.min(100, Math.round((completed / checklist.length) * 100)))
})
const applicationSummary = computed(() => [
  { id: 'applied', label: 'Total Applied Jobs', value: 18, icon: 'bi bi-send-check', tone: 'navy' },
  { id: 'pending', label: 'Pending Applications', value: 6, icon: 'bi bi-hourglass-split', tone: 'amber' },
  { id: 'interview', label: 'For Interview', value: 3, icon: 'bi bi-calendar2-check', tone: 'green' },
  { id: 'result', label: 'Rejected / Accepted', value: '4 / 5', icon: 'bi bi-clipboard-data', tone: 'slate' },
])
const recommendedJobs = computed(() => [
  {
    id: 1,
    title: 'Administrative Assistant',
    company: 'Inclusive Business Solutions',
    match: 92,
    explanation: 'Based on your skills: Communication, Encoding, Records Handling',
    location: 'Dasmarinas, Cavite',
  },
  {
    id: 2,
    title: 'Customer Support Associate',
    company: 'AccessWorks Contact Center',
    match: 89,
    explanation: 'Strong fit for phone etiquette, empathy, and written communication',
    location: 'Remote',
  },
  {
    id: 3,
    title: 'Data Encoder',
    company: 'Metro South Cooperative',
    match: 86,
    explanation: 'Matches your profile in documentation, detail focus, and computer literacy',
    location: 'Onsite',
  },
  {
    id: 4,
    title: 'Front Desk Coordinator',
    company: 'City Wellness Hub',
    match: 83,
    explanation: 'Good match for scheduling, communication, and public-facing tasks',
    location: 'Dasmarinas, Cavite',
  },
])
const upcomingInterviews = computed(() => [
  {
    id: 1,
    company: 'Inclusive Business Solutions',
    role: 'Administrative Assistant',
    schedule: 'Apr 03, 2026 • 10:00 AM',
    status: 'Confirmed',
  },
  {
    id: 2,
    company: 'AccessWorks Contact Center',
    role: 'Customer Support Associate',
    schedule: 'Apr 05, 2026 • 02:30 PM',
    status: 'Pending',
  },
])
const banDurationLabel = computed(() => {
  const duration = String(banNotice.value?.banDuration || '').trim()
  if (duration === '1_day') return '1 day'
  if (duration === '3_days') return '3 days'
  if (duration === '7_days') return '7 days'
  if (duration === 'permanent') return 'permanent'

  const bannedUntil = String(banNotice.value?.bannedUntil || '').trim()
  if (!bannedUntil) return 'permanent'

  const parsed = new Date(bannedUntil)
  if (Number.isNaN(parsed.getTime())) return 'temporary'

  return parsed.toLocaleString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
})

const notifications = computed(() => [
  {
    id: 1,
    title: 'Your application was viewed',
    copy: 'Inclusive Business Solutions opened your Administrative Assistant application today.',
    tone: 'success',
  },
  {
    id: 2,
    title: 'New job recommendation available',
    copy: 'A new Customer Support role was matched to your current strengths and preferences.',
    tone: 'accent',
  },
  {
    id: 3,
    title: 'Interview scheduled',
    copy: 'AccessWorks Contact Center requested a preliminary interview this week.',
    tone: 'neutral',
  },
])
const quickActions = [
  { id: 'browse', label: 'Browse Jobs', icon: 'bi bi-search', tone: 'primary' },
  { id: 'recommendations', label: 'View Recommendations', icon: 'bi bi-stars', tone: 'secondary' },
  { id: 'profile', label: 'Update Profile', icon: 'bi bi-person-gear', tone: 'ghost' },
  { id: 'applications', label: 'View Applications', icon: 'bi bi-folder2-open', tone: 'ghost' },
]
const skillsInsight = computed(() => ({
  strengths: ['Communication', 'Encoding', 'Customer Service', 'Document Organization'],
  missing: ['Microsoft Excel', 'Calendar Management', 'CRM Familiarity'],
}))
const messagesPreview = computed(() => ({
  unreadCount: 2,
  items: [
    {
      id: 1,
      employer: 'Inclusive Business Solutions',
      message: 'We reviewed your profile and would like to confirm your availability this Friday.',
      time: '10 mins ago',
    },
    {
      id: 2,
      employer: 'City Wellness Hub',
      message: 'Please update your resume file before we proceed to the next screening step.',
      time: '1 hour ago',
    },
  ],
}))

const completeLogout = async () => {
  window.clearInterval(banPollId)
  banPollId = null
  clearAuthSession()
  sessionStorage.setItem(LOGOUT_TOAST_KEY, '1')
  await router.push('/login')
}
const logout = async () => {
  await completeLogout()
}

const requestLogout = () => {
  if (isLogoutSubmitting.value) return
  isLogoutConfirmOpen.value = true
}

const cancelLogout = () => {
  if (isLogoutSubmitting.value) return
  isLogoutConfirmOpen.value = false
}

const confirmLogout = async () => {
  if (isLogoutSubmitting.value) return
  isLogoutConfirmOpen.value = false
  await completeLogout()
}

const checkApplicantBanStatus = async () => {
  if (!applicantEmail.value || applicantEmail.value === 'No email available') return

  try {
    const data = await getApplicantApprovalStatus(applicantEmail.value)
    if (!data) {
      logout()
      return
    }

    if (data?.status === 'banned') {
      banNotice.value = {
        banReason: String(data?.banReason || '').trim(),
        banDuration: String(data?.banDuration || '').trim(),
        bannedUntil: String(data?.bannedUntil || '').trim(),
      }
      return
    }

    if (data?.status !== 'approved') {
      logout()
      return
    }

    banNotice.value = null
  } catch {
    logout()
  }
}

onMounted(() => {
  const user = getStoredAuthUser()
  if (!user) {
    router.replace('/login')
    return
  }

  authUser.value = user

  const storedWelcomeName = String(sessionStorage.getItem(APPLICANT_WELCOME_TOAST_KEY) || '').trim()
  const shouldShowWelcomeToast = Boolean(storedWelcomeName)

  if (!shouldShowWelcomeToast && sessionStorage.getItem(APPLICANT_ENTRY_TRANSITION_KEY) === '1') {
    sessionStorage.removeItem(APPLICANT_ENTRY_TRANSITION_KEY)
    isDashboardEntering.value = true
    dashboardEntryTimerId = window.setTimeout(() => {
      isDashboardEntering.value = false
    }, 720)
  } else {
    sessionStorage.removeItem(APPLICANT_ENTRY_TRANSITION_KEY)
  }

  if (storedWelcomeName) {
    sessionStorage.removeItem(APPLICANT_WELCOME_TOAST_KEY)
    welcomeToastName.value = storedWelcomeName
    welcomeToastTimerId = window.setTimeout(() => {
      welcomeToastName.value = ''
    }, 2600)
  }

  void checkApplicantBanStatus()
  banPollId = window.setInterval(() => {
    void checkApplicantBanStatus()
  }, 10000)
})

onBeforeUnmount(() => {
  window.clearInterval(banPollId)
  window.clearTimeout(dashboardEntryTimerId)
  window.clearTimeout(welcomeToastTimerId)
})
</script>

<template>
  <div class="applicant-app" :class="{ 'applicant-app--entering': isDashboardEntering }">
    <transition name="applicant-welcome-toast">
      <div v-if="welcomeToastName" class="applicant-welcome-toast" role="status" aria-live="polite">
        <div class="applicant-welcome-toast__icon" aria-hidden="true">
          <i class="bi bi-check-circle-fill" />
        </div>
        <div class="applicant-welcome-toast__copy">
          <strong>Welcome back</strong>
          <span>{{ welcomeToastName }}, glad to see you again.</span>
        </div>
        <button type="button" class="applicant-welcome-toast__close" aria-label="Close welcome message" @click="welcomeToastName = ''">
          <i class="bi bi-x-lg" />
        </button>
      </div>
    </transition>

    <transition name="applicant-ban-overlay">
      <div v-if="banNotice" class="applicant-ban-overlay" role="alertdialog" aria-live="assertive" aria-modal="true">
        <div class="applicant-ban-overlay__card">
          <div class="applicant-ban-overlay__icon" aria-hidden="true">
            <i class="bi bi-shield-x" />
          </div>
          <p class="applicant-ban-overlay__eyebrow">Account Update</p>
          <h2>Your account has been banned for {{ banDurationLabel }}.</h2>
          <p class="applicant-ban-overlay__copy">
            You need to log out of your account now.
            {{ banNotice.banReason ? ` Admin reason: ${banNotice.banReason}` : ' Please contact the admin for more details about this account ban.' }}
          </p>

          <button type="button" class="applicant-ban-overlay__action" @click="logout">
            Logout Account
          </button>
        </div>
      </div>
    </transition>

    <transition name="applicant-logout-confirm">
      <div
        v-if="isLogoutConfirmOpen"
        class="applicant-logout-confirm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="applicant-logout-title"
      >
        <div class="applicant-logout-confirm__card">
          <button
            type="button"
            class="applicant-logout-confirm__close"
            aria-label="Close logout confirmation"
            @click="cancelLogout"
          >
            <i class="bi bi-x-lg" />
          </button>
          <div class="applicant-logout-confirm__icon" aria-hidden="true">
            <i class="bi bi-exclamation-triangle" />
          </div>
          <h2 id="applicant-logout-title">Log out of your account?</h2>
          <p>You will leave your current applicant session and return to the login page.</p>
          <div class="applicant-logout-confirm__actions">
            <button type="button" class="applicant-logout-confirm__button applicant-logout-confirm__button--ghost" @click="cancelLogout">
              No
            </button>
            <button type="button" class="applicant-logout-confirm__button applicant-logout-confirm__button--primary" @click="confirmLogout">
              Yes
            </button>
          </div>
        </div>
      </div>
    </transition>

    <ApplicantSidebar
      :active-section="activeSection"
      :sidebar-items="sidebarItems"
      :sidebar-settings-item="sidebarSettingsItem"
      :applicant-name="applicantName"
      :applicant-email="applicantEmail"
      :applicant-initials="applicantInitials"
      :profile-completion="profileCompletion"
      @select-section="activeSection = $event"
      @logout="requestLogout"
    />

    <main class="applicant-main">
      <ApplicantNavbar
        :title="activeSection === 'overview' ? 'Applicant Dashboard' : currentSidebarItem.label"
        :applicant-initials="applicantInitials"
        :applicant-first-name="applicantFirstName"
        :applicant-last-name="applicantLastName"
        :applicant-email="applicantEmail"
        @open-personalization="openPersonalization"
        @open-help-center="openHelpCenter"
        @open-terms="openTermsAndPolicies"
        @open-upgrade-plan="openUpgradePlan"
        @logout="requestLogout"
      />

      <transition name="applicant-page" mode="out-in">
        <section v-if="activeSection === 'overview'" key="overview" class="applicant-grid">
          <section class="applicant-hero">
            <article class="applicant-banner applicant-banner--welcome">
              <div class="applicant-banner__copy">
                <p class="applicant-banner__eyebrow">Applicant Dashboard</p>
                <h2>Welcome, {{ applicantName }}</h2>
                <p>Track your opportunities, review your DSS-based job matches, and stay prepared for employer updates.</p>

                <div class="applicant-banner__meta">
                  <div class="applicant-info-chip">
                    <span>Status</span>
                    <strong>{{ applicantEmploymentStatus }}</strong>
                  </div>
                  <div class="applicant-info-chip">
                    <span>Disability Category</span>
                    <strong>{{ applicantDisability }}</strong>
                  </div>
                  <div class="applicant-info-chip">
                    <span>Preferred Language</span>
                    <strong>{{ applicantLanguage }}</strong>
                  </div>
                </div>
              </div>
            </article>

            <article class="applicant-panel applicant-panel--profile">
              <div class="applicant-panel__head applicant-panel__head--stack">
                <div>
                  <h3>Profile Completion</h3>
                  <span>Complete your profile to improve job matching</span>
                </div>
              </div>

              <div class="applicant-profile-progress">
                <div class="applicant-profile-progress__top">
                  <strong>{{ profileCompletion }}%</strong>
                  <span>Profile readiness</span>
                </div>
                <div class="applicant-progress" role="progressbar" :aria-valuenow="profileCompletion" aria-valuemin="0" aria-valuemax="100">
                  <span class="applicant-progress__bar" :style="{ width: `${profileCompletion}%` }" />
                </div>
                <p>{{ applicantAddress }}</p>
              </div>

              <div class="applicant-accessibility-card">
                <div class="applicant-accessibility-card__row">
                  <span>Preferred Work Setup</span>
                  <strong>{{ applicantWorkSetup }}</strong>
                </div>
                <div class="applicant-accessibility-card__row">
                  <span>Assistive Needs</span>
                  <strong>{{ applicantAssistiveNeeds }}</strong>
                </div>
              </div>
            </article>
          </section>

          <section class="applicant-stats-grid">
            <article
              v-for="item in applicationSummary"
              :key="item.id"
              class="applicant-stat-card applicant-stat-card--summary"
              :class="`applicant-stat-card--${item.tone}`"
            >
              <div class="applicant-stat-card__icon" aria-hidden="true">
                <i :class="item.icon" />
              </div>
              <div>
                <span>{{ item.label }}</span>
                <strong>{{ item.value }}</strong>
              </div>
            </article>
          </section>

          <section class="applicant-content-grid">
            <article class="applicant-panel applicant-panel--recommendations">
              <div class="applicant-panel__head">
                <div>
                  <h3>DSS Job Recommendations</h3>
                  <span>Top opportunities matched from your profile and skills</span>
                </div>
              </div>

              <div class="applicant-recommendation-list">
                <article
                  v-for="job in recommendedJobs"
                  :key="job.id"
                  class="applicant-recommendation-card"
                >
                  <div class="applicant-recommendation-card__top">
                    <div>
                      <h4>{{ job.title }}</h4>
                      <p>{{ job.company }} • {{ job.location }}</p>
                    </div>
                    <span class="applicant-match-badge" :class="job.match >= 90 ? 'applicant-match-badge--high' : 'applicant-match-badge--good'">
                      {{ job.match }}% Match
                    </span>
                  </div>
                  <p class="applicant-recommendation-card__copy">{{ job.explanation }}</p>
                </article>
              </div>
            </article>

            <article class="applicant-side-stack">
              <article class="applicant-panel">
                <div class="applicant-panel__head">
                  <div>
                    <h3>Quick Actions</h3>
                    <span>Move faster through your application tasks</span>
                  </div>
                </div>

                <div class="applicant-actions-grid">
                  <button
                    v-for="action in quickActions"
                    :key="action.id"
                    type="button"
                    class="applicant-action-button"
                    :class="`applicant-action-button--${action.tone}`"
                  >
                    <i :class="action.icon" aria-hidden="true" />
                    <span>{{ action.label }}</span>
                  </button>
                </div>
              </article>

              <article class="applicant-panel">
                <div class="applicant-panel__head">
                  <div>
                    <h3>Notifications</h3>
                    <span>Recent system updates</span>
                  </div>
                </div>

                <div class="applicant-notification-list">
                  <div
                    v-for="item in notifications"
                    :key="item.id"
                    class="applicant-notification-card"
                    :class="`applicant-notification-card--${item.tone}`"
                  >
                    <div class="applicant-notification-card__icon" aria-hidden="true">
                      <i class="bi bi-bell" />
                    </div>
                    <div>
                      <p class="applicant-notification-card__title">{{ item.title }}</p>
                      <p class="applicant-notification-card__copy">{{ item.copy }}</p>
                    </div>
                  </div>
                </div>
              </article>
            </article>
          </section>

          <section class="applicant-lower-grid">
            <article class="applicant-panel">
              <div class="applicant-panel__head">
                <div>
                  <h3>Upcoming Interviews</h3>
                  <span>Scheduled employer sessions</span>
                </div>
              </div>

              <div class="applicant-interview-list">
                <article
                  v-for="interview in upcomingInterviews"
                  :key="interview.id"
                  class="applicant-interview-card"
                >
                  <div>
                    <h4>{{ interview.company }}</h4>
                    <p>{{ interview.role }}</p>
                    <span>{{ interview.schedule }}</span>
                  </div>
                  <span
                    class="applicant-status-pill"
                    :class="interview.status === 'Confirmed' ? 'applicant-status-pill--success' : 'applicant-status-pill--pending'"
                  >
                    {{ interview.status }}
                  </span>
                </article>
              </div>
            </article>

            <article class="applicant-panel">
              <div class="applicant-panel__head">
                <div>
                  <h3>Messages Preview</h3>
                  <span>{{ messagesPreview.unreadCount }} unread message<span v-if="messagesPreview.unreadCount !== 1">s</span></span>
                </div>
              </div>

              <div class="applicant-message-list">
                <article v-for="message in messagesPreview.items" :key="message.id" class="applicant-message-card">
                  <div class="applicant-message-card__badge" aria-hidden="true">
                    <i class="bi bi-envelope-paper" />
                  </div>
                  <div>
                    <h4>{{ message.employer }}</h4>
                    <p>{{ message.message }}</p>
                  </div>
                  <span>{{ message.time }}</span>
                </article>
              </div>
            </article>
          </section>

          <section class="applicant-lower-grid">
            <article class="applicant-panel">
              <div class="applicant-panel__head">
                <div>
                  <h3>Skills & Job Matching Insight</h3>
                  <span>DSS explanation based on your current profile</span>
                </div>
              </div>

              <div class="applicant-skill-grid">
                <div class="applicant-skill-block">
                  <p class="applicant-skill-block__label">Your top skills</p>
                  <div class="applicant-tag-list">
                    <span v-for="skill in skillsInsight.strengths" :key="skill" class="applicant-tag applicant-tag--strength">
                      Strength: {{ skill }}
                    </span>
                  </div>
                </div>

                <div class="applicant-skill-block">
                  <p class="applicant-skill-block__label">Missing skills for higher-match roles</p>
                  <div class="applicant-tag-list">
                    <span v-for="skill in skillsInsight.missing" :key="skill" class="applicant-tag applicant-tag--missing">
                      Missing: {{ skill }}
                    </span>
                  </div>
                </div>
              </div>
            </article>

            <article class="applicant-panel">
              <div class="applicant-panel__head">
                <div>
                  <h3>Accessibility Preferences</h3>
                  <span>Your saved work and support preferences</span>
                </div>
              </div>

              <div class="applicant-accessibility-list">
                <div class="applicant-accessibility-list__item">
                  <span>Preferred Work Setup</span>
                  <strong>{{ applicantWorkSetup }}</strong>
                </div>
                <div class="applicant-accessibility-list__item">
                  <span>Assistive Needs</span>
                  <strong>{{ applicantAssistiveNeeds }}</strong>
                </div>
                <div class="applicant-accessibility-list__item">
                  <span>Member Since</span>
                  <strong>{{ applicantJoined }}</strong>
                </div>
              </div>
            </article>
          </section>
        </section>

        <section v-else :key="activeSection" class="applicant-placeholder">
          <div class="applicant-placeholder__card">
            <i class="bi bi-stars" />
            <h2>{{ currentSidebarItem.label }}</h2>
            <p>This section is ready for your next features. We can build this page next.</p>
          </div>
        </section>
      </transition>
    </main>
  </div>
</template>

<style scoped src="@/components/applicant_dashboard.css"></style>
