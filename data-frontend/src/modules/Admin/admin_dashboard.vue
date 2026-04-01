<script setup>
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { doc, getDoc } from 'firebase/firestore'
import { useRouter } from 'vue-router'
import AppLoader from '@/components/AppLoader.vue'
import AdminCreateUser from '@/modules/Admin/admin-create-user.vue'
import AdminApplicantList from '@/modules/Admin/admin-applicantlist.vue'
import AdminDeletionHistory from '@/modules/Admin/admin-deletion-history.vue'
import AdminEmployeeList from '@/modules/Admin/admin-employeelist.vue'
import AdminNavbar from '@/modules/Admin/adminnavbar.vue'
import { subscribeToAdminProfiles, subscribeToDeletedUserHistory } from '@/lib/auth'
import { getPublicJobs } from '@/lib/jobs'
import { auth, db } from '@/firebase'

const router = useRouter()
const primaryItems = [
  { label: 'Dashboard', icon: 'bi bi-grid' },
]

const userManagementItems = [
  { key: 'create-user', label: 'Create User', icon: 'bi bi-person-plus' },
  { key: 'applicant-list', label: 'Applicant List', icon: 'bi bi-person-lines-fill' },
  { key: 'employee-list', label: 'Employee List', icon: 'bi bi-people' },
  { key: 'history-delection-user', label: 'History Delection User', icon: 'bi bi-clock-history' },
]

const paymentManagementItems = [
  { key: 'create-plan', label: 'Create Plan', icon: 'bi bi-plus-square' },
  { key: 'preview-plan', label: 'Preview Plan', icon: 'bi bi-card-checklist' },
  { key: 'payment-history', label: 'Payment History', icon: 'bi bi-credit-card-2-front' },
]

const secondaryItems = [
  { label: 'Preferences', icon: 'bi bi-sliders' },
  { label: 'Dark mode', icon: 'bi bi-moon' },
  { label: 'Themes', icon: 'bi bi-palette' },
  { label: 'Help', icon: 'bi bi-question-circle' },
]

const isPrimaryItemActive = (item) => item.label === 'Dashboard' && activeAdminView.value === 'dashboard'

const isUserManagementItemActive = (item) => activeAdminView.value === item.key

const isPaymentManagementItemActive = (item) => activeAdminView.value === item.key

const isUserManagementGroupActive = computed(() =>
  userManagementItems.some((item) => item.key === activeAdminView.value),
)

const isPaymentManagementGroupActive = computed(() =>
  paymentManagementItems.some((item) => item.key === activeAdminView.value),
)

const trendMonths = Array.from({ length: 6 }, (_, index) => {
  const date = new Date()
  date.setMonth(date.getMonth() - (5 - index))
  return date.toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
  })
})

const ADMIN_NOTIFICATION_STORAGE_KEY = 'adminDashboardNotifications'
const ADMIN_SEEN_APPLICANT_IDS_STORAGE_KEY = 'adminSeenApplicantIds'
const ADMIN_NOTIFICATION_LIMIT = 12

const profileMenuOpen = ref(false)
const notificationMenuOpen = ref(false)
const userManagementOpen = ref(true)
const paymentManagementOpen = ref(true)
const activeAdminView = ref('dashboard')
const currentUser = ref(null)
const adminProfiles = ref({
  applicants: [],
  employers: [],
})
const deletedUserHistory = ref([])
const adminNotifications = ref([])
const adminToast = ref(null)
const publicJobs = ref([])
const isSidebarLoading = ref(false)
const sidebarLoadingProgress = ref(0)
let stopAuthWatcher = () => {}
let stopAdminProfiles = () => {}
let stopDeletedHistory = () => {}
let notificationToastTimer = 0
let sidebarLoaderInterval = 0
let sidebarLoaderTimeout = 0
let seenApplicantIds = new Set()
let hasHydratedAdminNotificationState = false
let shouldSeedSeenApplicantIdsOnFirstSnapshot = true

const allAdminProfiles = computed(() => [
  ...(Array.isArray(adminProfiles.value.applicants) ? adminProfiles.value.applicants : []),
  ...(Array.isArray(adminProfiles.value.employers) ? adminProfiles.value.employers : []),
])

const normalizeStatusValue = (value) => String(value || '').trim().toLowerCase()

const isExplicitlyActive = (record) => {
  const status = normalizeStatusValue(record?.status || record?.account_status || record?.plan_status)
  if (status) return status === 'active'
  if (typeof record?.is_active === 'boolean') return record.is_active
  if (typeof record?.active === 'boolean') return record.active
  return normalizeStatusValue(record?.approval_status) === 'approved'
}

const isExplicitlyInactive = (record) => {
  const status = normalizeStatusValue(record?.status || record?.account_status || record?.plan_status)
  if (status) return status === 'inactive'
  if (typeof record?.is_active === 'boolean') return record.is_active === false
  if (typeof record?.active === 'boolean') return record.active === false
  const approvalStatus = normalizeStatusValue(record?.approval_status)
  return approvalStatus === 'rejected' || approvalStatus === 'banned'
}

const dashboardMetrics = computed(() => {
  const profiles = allAdminProfiles.value

  return {
    applicantCount: Array.isArray(adminProfiles.value.applicants) ? adminProfiles.value.applicants.length : 0,
    companyCount: Array.isArray(adminProfiles.value.employers) ? adminProfiles.value.employers.length : 0,
    jobsCount: Array.isArray(publicJobs.value) ? publicJobs.value.length : 0,
    pendingCount: profiles.filter((record) => normalizeStatusValue(record?.approval_status) === 'pending').length,
    approvedCount: profiles.filter((record) => normalizeStatusValue(record?.approval_status) === 'approved').length,
    rejectedCount: profiles.filter((record) => normalizeStatusValue(record?.approval_status) === 'rejected').length,
    activeCount: profiles.filter(isExplicitlyActive).length,
    inactiveCount: profiles.filter(isExplicitlyInactive).length,
  }
})

const approvalStatusChart = computed(() => {
  const { pendingCount, approvedCount, rejectedCount } = dashboardMetrics.value
  const total = pendingCount + approvedCount + rejectedCount
  const segments = [
    { label: 'Pending', count: pendingCount, color: '#d9a441' },
    { label: 'Approved', count: approvedCount, color: '#1ca56f' },
    { label: 'Rejected', count: rejectedCount, color: '#df7386' },
  ].map((item) => ({
    ...item,
    percentage: total ? Math.round((item.count / total) * 100) : 0,
  }))

  let currentStop = 0
  const gradientStops = []

  segments.forEach((item) => {
    if (!total || item.count <= 0) return
    const nextStop = currentStop + ((item.count / total) * 100)
    gradientStops.push(`${item.color} ${currentStop}% ${nextStop}%`)
    currentStop = nextStop
  })

  if (!gradientStops.length) {
    gradientStops.push('#dbe7e0 0 100%')
  } else if (currentStop < 100) {
    gradientStops.push(`#dbe7e0 ${currentStop}% 100%`)
  }

  return {
    centerValue: String(total),
    centerLabel: total === 1 ? 'Profile synced' : 'Profiles synced',
    legend: segments,
    ringStyle: {
      background: `conic-gradient(${gradientStops.join(', ')})`,
    },
  }
})

const dashboardSummaryCards = computed(() => {
  const {
    applicantCount,
    companyCount,
    jobsCount,
    pendingCount,
    approvedCount,
    rejectedCount,
    activeCount,
    inactiveCount,
  } = dashboardMetrics.value

  return [
    {
      label: 'Applicant',
      value: String(applicantCount),
      change: `${applicantCount}`,
      note: 'Applicant accounts currently stored in Firebase.',
      trend: applicantCount > 0 ? 'up' : 'neutral',
      icon: 'bi bi-person-badge',
      tone: 'emerald',
    },
    {
      label: 'Company',
      value: String(companyCount),
      change: `${companyCount}`,
      note: 'Employer or company accounts synced from Firebase.',
      trend: companyCount > 0 ? 'up' : 'neutral',
      icon: 'bi bi-buildings',
      tone: 'sky',
    },
    {
      label: 'Jobs',
      value: String(jobsCount),
      change: `${jobsCount}`,
      note: 'Published job posts available in the platform.',
      trend: jobsCount > 0 ? 'up' : 'neutral',
      icon: 'bi bi-briefcase',
      tone: 'violet',
    },
    {
      label: 'Pending',
      value: String(pendingCount),
      change: `${pendingCount}`,
      note: 'Accounts waiting for admin review.',
      trend: pendingCount > 0 ? 'neutral' : 'up',
      icon: 'bi bi-hourglass-split',
      tone: 'amber',
    },
    {
      label: 'Approved',
      value: String(approvedCount),
      change: `${approvedCount}`,
      note: 'Approved records synced from Firebase.',
      trend: approvedCount > 0 ? 'up' : 'neutral',
      icon: 'bi bi-patch-check',
      tone: 'mint',
    },
    {
      label: 'Rejected',
      value: String(rejectedCount),
      change: `${rejectedCount}`,
      note: 'Rejected accounts needing follow-up review.',
      trend: rejectedCount > 0 ? 'down' : 'neutral',
      icon: 'bi bi-x-circle',
      tone: 'rose',
    },
    {
      label: 'Active',
      value: String(activeCount),
      change: `${activeCount}`,
      note: 'Currently active records in Firebase.',
      trend: activeCount > 0 ? 'up' : 'neutral',
      icon: 'bi bi-check-circle',
      tone: 'green',
    },
    {
      label: 'Inactive',
      value: String(inactiveCount),
      change: `${inactiveCount}`,
      note: 'Inactive records synced from Firebase.',
      trend: inactiveCount > 0 ? 'down' : 'neutral',
      icon: 'bi bi-slash-circle',
      tone: 'slate',
    },
  ]
})

const dashboardStaggerStyle = (index, baseDelay = 0) => ({
  '--dashboard-enter-delay': `${baseDelay + (index * 90)}ms`,
})

const approvedAccountName = (record) =>
  String(
    record?.name
    || record?.company_name
    || record?.user?.name
    || `${record?.first_name || ''} ${record?.last_name || ''}`.trim()
    || 'Approved Account',
  ).trim()

const approvedAccountEmail = (record) =>
  String(record?.email || record?.user?.email || 'No email on file').trim() || 'No email on file'

const approvedAccountRole = (record) => {
  const normalizedRole = String(record?.role || record?.user?.role || '').trim().toLowerCase()
  if (normalizedRole === 'applicant') return 'Applicant'
  if (normalizedRole === 'employer') return 'Company'
  if (normalizedRole === 'admin') return 'Admin'
  return 'Account'
}

const formatRecordCount = (value) => {
  const count = Number(value) || 0
  return `${count} ${count === 1 ? 'record' : 'records'}`
}

const recentApprovedAccounts = computed(() =>
  allAdminProfiles.value
    .filter((record) => normalizeStatusValue(record?.approval_status) === 'approved')
    .sort((left, right) => {
      const leftTime = Date.parse(left?.reviewed_at || left?.created_at || '') || 0
      const rightTime = Date.parse(right?.reviewed_at || right?.created_at || '') || 0
      return rightTime - leftTime
    })
    .slice(0, 5)
    .map((record) => ({
      id: String(record?.id || ''),
      name: approvedAccountName(record),
      email: approvedAccountEmail(record),
      role: approvedAccountRole(record),
      approvedAt: String(record?.reviewed_at || record?.created_at || '').trim(),
    })),
)

const recentApprovedPanelLabel = computed(() => {
  const total = Number(dashboardMetrics.value.approvedCount) || 0
  const visible = recentApprovedAccounts.value.length

  if (visible >= total) return formatRecordCount(total)
  return `${formatRecordCount(visible)} of ${formatRecordCount(total)}`
})

const currentViewTitle = computed(() => {
  if (activeAdminView.value === 'create-user') return 'Create User'
  if (activeAdminView.value === 'applicant-list') return 'Applicant List'
  if (activeAdminView.value === 'employee-list') return 'Employee List'
  if (activeAdminView.value === 'history-delection-user') return 'History Delection User'
  return 'Dashboard'
})

const currentViewParent = computed(() =>
  ['create-user', 'applicant-list', 'employee-list', 'history-delection-user'].includes(activeAdminView.value) ? 'User Management' : 'Dashboard',
)

const currentViewSubtitle = computed(() => {
  if (activeAdminView.value === 'create-user') return 'Create business or applicant accounts'
  if (activeAdminView.value === 'applicant-list') return 'Applicant management'
  if (activeAdminView.value === 'employee-list') return 'Employee management'
  if (activeAdminView.value === 'history-delection-user') return 'Deleted users history and restore tools'
  return 'Admin navigation'
})

const unreadNotificationCount = computed(() =>
  adminNotifications.value.filter((notification) => notification.read !== true).length,
)

const recentAdminNotifications = computed(() =>
  adminNotifications.value.slice(0, 6),
)

const formatNotificationBadge = (value) => {
  const count = Number(value) || 0
  return count > 99 ? '99+' : String(count)
}

const topLinks = computed(() => [
  { label: 'Inbox', icon: 'bi bi-inbox', badge: '12' },
  {
    label: 'Notifications',
    icon: 'bi bi-bell',
    badge: unreadNotificationCount.value > 0 ? formatNotificationBadge(unreadNotificationCount.value) : '',
  },
])

const formatRecentApprovedDate = (value) => {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Recently approved'
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  })
}

const profileName = computed(() => {
  const user = currentUser.value || {}
  return String(user.name || user.company_name || 'Admin User').trim() || 'Admin User'
})

const profileEmail = computed(() => {
  const user = currentUser.value || {}
  return String(user.email || 'admin@gmail.com').trim() || 'admin@gmail.com'
})

const profileInitials = computed(() =>
  profileName.value
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('') || 'BS',
)

const closeProfileMenu = () => {
  profileMenuOpen.value = false
}

const closeNotificationMenu = () => {
  notificationMenuOpen.value = false
}

const clearAdminToastTimer = () => {
  if (typeof window === 'undefined' || !notificationToastTimer) return
  window.clearTimeout(notificationToastTimer)
  notificationToastTimer = 0
}

const clearSidebarLoaderTimers = () => {
  if (typeof window !== 'undefined' && sidebarLoaderInterval) {
    window.clearInterval(sidebarLoaderInterval)
    sidebarLoaderInterval = 0
  }

  if (typeof window !== 'undefined' && sidebarLoaderTimeout) {
    window.clearTimeout(sidebarLoaderTimeout)
    sidebarLoaderTimeout = 0
  }
}

const dismissAdminToast = () => {
  clearAdminToastTimer()
  adminToast.value = null
}

const toggleProfileMenu = () => {
  closeNotificationMenu()
  profileMenuOpen.value = !profileMenuOpen.value
}

const toggleUserManagement = () => {
  userManagementOpen.value = !userManagementOpen.value
}

const togglePaymentManagement = () => {
  paymentManagementOpen.value = !paymentManagementOpen.value
}

const setAdminView = (viewKey) => {
  if (!viewKey || activeAdminView.value === viewKey || isSidebarLoading.value) return

  sidebarLoadingProgress.value = 14
  isSidebarLoading.value = true
  clearSidebarLoaderTimers()

  if (typeof window !== 'undefined') {
    sidebarLoaderInterval = window.setInterval(() => {
      sidebarLoadingProgress.value = Math.min(sidebarLoadingProgress.value + 17, 88)
    }, 90)

    sidebarLoaderTimeout = window.setTimeout(() => {
      activeAdminView.value = viewKey
      sidebarLoadingProgress.value = 100
      clearSidebarLoaderTimers()

      window.setTimeout(() => {
        isSidebarLoading.value = false
        sidebarLoadingProgress.value = 0
      }, 120)
    }, 520)
    return
  }

  activeAdminView.value = viewKey
}

const handleAdminManagedAccountCreated = (payload) => {
  const nextView = String(payload?.accountType || '').trim().toLowerCase() === 'business'
    ? 'employee-list'
    : 'applicant-list'

  setAdminView(nextView)
}

const readLocalJson = (key, fallback) => {
  if (typeof window === 'undefined') return fallback

  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return fallback
    const parsed = JSON.parse(raw)
    return parsed ?? fallback
  } catch {
    return fallback
  }
}

const writeLocalJson = (key, value) => {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(key, JSON.stringify(value))
}

const persistAdminNotifications = () => {
  writeLocalJson(ADMIN_NOTIFICATION_STORAGE_KEY, adminNotifications.value.slice(0, ADMIN_NOTIFICATION_LIMIT))
}

const persistSeenApplicantIds = () => {
  writeLocalJson(ADMIN_SEEN_APPLICANT_IDS_STORAGE_KEY, [...seenApplicantIds])
}

const applicantNotificationName = (record) =>
  String(
    `${record?.first_name || ''} ${record?.last_name || ''}`.trim()
    || record?.user?.name
    || record?.email
    || 'A new applicant',
  ).trim()

const hydrateAdminNotificationState = () => {
  if (hasHydratedAdminNotificationState) return

  const storedNotifications = readLocalJson(ADMIN_NOTIFICATION_STORAGE_KEY, [])
  adminNotifications.value = Array.isArray(storedNotifications)
    ? storedNotifications
      .filter((entry) => entry && typeof entry === 'object')
      .map((entry) => ({
        id: String(entry.id || `notification-${Date.now()}`),
        kind: String(entry.kind || 'applicant'),
        title: String(entry.title || 'Notification'),
        message: String(entry.message || '').trim(),
        createdAt: String(entry.createdAt || ''),
        applicantId: String(entry.applicantId || ''),
        read: entry.read === true,
      }))
      .filter((entry) => entry.message)
      .slice(0, ADMIN_NOTIFICATION_LIMIT)
    : []

  const storedApplicantIds = readLocalJson(ADMIN_SEEN_APPLICANT_IDS_STORAGE_KEY, [])
  if (Array.isArray(storedApplicantIds) && storedApplicantIds.length) {
    seenApplicantIds = new Set(
      storedApplicantIds
        .map((value) => String(value || '').trim())
        .filter(Boolean),
    )
    shouldSeedSeenApplicantIdsOnFirstSnapshot = false
  } else {
    seenApplicantIds = new Set()
    shouldSeedSeenApplicantIdsOnFirstSnapshot = true
  }

  hasHydratedAdminNotificationState = true
}

const markAllNotificationsAsRead = () => {
  if (!unreadNotificationCount.value) return

  adminNotifications.value = adminNotifications.value.map((notification) => (
    notification.read ? notification : { ...notification, read: true }
  ))
  persistAdminNotifications()
}

const toggleNotificationMenu = () => {
  closeProfileMenu()
  notificationMenuOpen.value = !notificationMenuOpen.value

  if (notificationMenuOpen.value) {
    markAllNotificationsAsRead()
  }
}

const openApplicantNotifications = async () => {
  markAllNotificationsAsRead()
  dismissAdminToast()
  closeNotificationMenu()
  setAdminView('applicant-list')
}

const openNotification = (notificationId) => {
  adminNotifications.value = adminNotifications.value.map((notification) => (
    notification.id === notificationId ? { ...notification, read: true } : notification
  ))
  persistAdminNotifications()
  openApplicantNotifications()
}

const announceNewApplicants = (newApplicants) => {
  if (!newApplicants.length) return

  const now = new Date().toISOString()
  const nextNotifications = newApplicants.map((applicant) => ({
    id: `applicant-${String(applicant?.id || Date.now())}-${String(applicant?.created_at || applicant?.submitted_at || now)}`,
    kind: 'applicant',
    title: 'New applicant account',
    message: `${applicantNotificationName(applicant)} created an account. Check your Applicant List.`,
    createdAt: String(applicant?.created_at || applicant?.submitted_at || now),
    applicantId: String(applicant?.id || ''),
    read: false,
  }))

  adminNotifications.value = [
    ...nextNotifications,
    ...adminNotifications.value,
  ].slice(0, ADMIN_NOTIFICATION_LIMIT)
  persistAdminNotifications()

  adminToast.value = newApplicants.length === 1
    ? {
        title: 'New applicant',
        message: `${applicantNotificationName(newApplicants[0])} just created an account. Check your Applicant List.`,
      }
    : {
        title: 'New applicants',
        message: `${newApplicants.length} new applicants just created accounts. Check your Applicant List.`,
      }

  clearAdminToastTimer()
  if (typeof window !== 'undefined') {
    notificationToastTimer = window.setTimeout(() => {
      adminToast.value = null
    }, 7000)
  }
}

const reconcileApplicantNotifications = (applicants) => {
  hydrateAdminNotificationState()

  const currentIds = new Set(
    applicants
      .map((applicant) => String(applicant?.id || '').trim())
      .filter(Boolean),
  )

  if (shouldSeedSeenApplicantIdsOnFirstSnapshot) {
    seenApplicantIds = currentIds
    persistSeenApplicantIds()
    shouldSeedSeenApplicantIdsOnFirstSnapshot = false
    return
  }

  const newApplicants = applicants.filter((applicant) => {
    const applicantId = String(applicant?.id || '').trim()
    return applicantId && !seenApplicantIds.has(applicantId)
  })

  if (newApplicants.length) {
    announceNewApplicants(newApplicants)
  }

  seenApplicantIds = currentIds
  persistSeenApplicantIds()
}

const syncCurrentUser = async (firebaseUser) => {
  if (!firebaseUser?.uid) {
    currentUser.value = null
    return
  }

  const fallbackUser = {
    uid: firebaseUser.uid,
    name: firebaseUser.displayName || '',
    email: firebaseUser.email || '',
  }

  try {
    const snapshot = await getDoc(doc(db, 'users', firebaseUser.uid))
    if (snapshot.exists()) {
      currentUser.value = {
        uid: firebaseUser.uid,
        ...snapshot.data(),
        email: snapshot.data()?.email || fallbackUser.email,
        name: snapshot.data()?.name || fallbackUser.name,
      }
      return
    }
  } catch {
    // Keep the Firebase Auth profile as a safe fallback when Firestore is unavailable.
  }

  currentUser.value = fallbackUser
}

const onDocumentClick = (event) => {
  const target = event.target
  if (!(target instanceof Element)) return
  if (!target.closest('.admin-user-menu')) {
    closeProfileMenu()
  }
  if (!target.closest('.admin-navbar__notification-wrap')) {
    closeNotificationMenu()
  }
}

const handleLogout = async () => {
  closeProfileMenu()
  closeNotificationMenu()
  dismissAdminToast()
  await signOut(auth).catch(() => {})
  await router.push('/login')
}

onMounted(() => {
  hydrateAdminNotificationState()

  stopAuthWatcher = onAuthStateChanged(auth, (firebaseUser) => {
    void syncCurrentUser(firebaseUser)
  })

  void getPublicJobs()
    .then((jobs) => {
      publicJobs.value = Array.isArray(jobs) ? jobs : []
    })
    .catch(() => {
      publicJobs.value = []
    })

  stopAdminProfiles = subscribeToAdminProfiles(
    (nextProfiles) => {
      const nextApplicants = Array.isArray(nextProfiles?.applicants) ? nextProfiles.applicants : []
      const nextEmployers = Array.isArray(nextProfiles?.employers) ? nextProfiles.employers : []

      adminProfiles.value = {
        applicants: nextApplicants,
        employers: nextEmployers,
      }
      reconcileApplicantNotifications(nextApplicants)
    },
    () => {
      adminProfiles.value = {
        applicants: [],
        employers: [],
      }
    },
  )

  stopDeletedHistory = subscribeToDeletedUserHistory(
    (nextHistory) => {
      deletedUserHistory.value = Array.isArray(nextHistory) ? nextHistory : []
    },
    () => {
      deletedUserHistory.value = []
    },
  )

  document.addEventListener('click', onDocumentClick)
})

onBeforeUnmount(() => {
  stopAuthWatcher()
  stopAdminProfiles()
  stopDeletedHistory()
  clearAdminToastTimer()
  clearSidebarLoaderTimers()
  document.removeEventListener('click', onDocumentClick)
})
</script>

<template>
  <section class="admin-shell">
    <aside class="admin-sidebar" aria-label="Admin sidebar">
      <div class="admin-brand-row">
        <div class="admin-brand">
          <span class="admin-brand__mark">
            <i class="bi bi-asterisk" aria-hidden="true" />
          </span>
          <span class="admin-brand__text">Pointsale</span>
        </div>
        <button class="admin-icon-button" type="button" aria-label="Toggle sidebar">
          <i class="bi bi-layout-sidebar-inset" aria-hidden="true" />
        </button>
      </div>

      <nav class="admin-link-group" aria-label="Primary utility links">
        <button
          v-for="item in topLinks"
          :key="item.label"
          class="admin-nav-button admin-nav-button--utility"
          type="button"
        >
          <span class="admin-nav-button__left">
            <i :class="item.icon" aria-hidden="true" />
            <span>{{ item.label }}</span>
          </span>
          <span v-if="item.badge" class="admin-nav-button__badge">{{ item.badge }}</span>
        </button>
      </nav>

      <div class="admin-section-label">Menu</div>

      <nav class="admin-link-group" aria-label="Main navigation">
        <button
          v-for="(item, index) in primaryItems"
          :key="item.label"
          class="admin-nav-button"
          :class="{ 'is-active': isPrimaryItemActive(item) && index === 0 }"
          type="button"
          @click="setAdminView('dashboard')"
        >
          <span class="admin-nav-button__left">
            <i :class="item.icon" aria-hidden="true" />
            <span>{{ item.label }}</span>
          </span>
        </button>

        <div class="admin-dropdown-group">
          <button
            class="admin-nav-button admin-nav-button--dropdown"
            :class="{ 'is-active-soft': isUserManagementGroupActive }"
            type="button"
            :aria-expanded="userManagementOpen ? 'true' : 'false'"
            @click="toggleUserManagement"
          >
            <span class="admin-nav-button__left">
              <i class="bi bi-people-fill" aria-hidden="true" />
              <span>User Management</span>
            </span>
            <span class="admin-nav-button__chevron" :class="{ 'is-open': userManagementOpen }">
              <i class="bi bi-chevron-down" aria-hidden="true" />
            </span>
          </button>

          <div v-if="userManagementOpen" class="admin-submenu" aria-label="User management submenu">
            <button
              v-for="item in userManagementItems"
              :key="item.label"
              class="admin-submenu__item"
              :class="{ 'is-active': isUserManagementItemActive(item) }"
              type="button"
              @click="setAdminView(item.key)"
            >
              <span class="admin-nav-button__left">
                <i :class="item.icon" aria-hidden="true" />
                <span>{{ item.label }}</span>
              </span>
            </button>
          </div>
        </div>

        <div class="admin-dropdown-group">
          <button
            class="admin-nav-button admin-nav-button--dropdown"
            :class="{ 'is-active-soft': isPaymentManagementGroupActive }"
            type="button"
            :aria-expanded="paymentManagementOpen ? 'true' : 'false'"
            @click="togglePaymentManagement"
          >
            <span class="admin-nav-button__left">
              <i class="bi bi-wallet2" aria-hidden="true" />
              <span>Payment Management</span>
            </span>
            <span class="admin-nav-button__chevron" :class="{ 'is-open': paymentManagementOpen }">
              <i class="bi bi-chevron-down" aria-hidden="true" />
            </span>
          </button>

          <div v-if="paymentManagementOpen" class="admin-submenu" aria-label="Payment management submenu">
            <button
              v-for="item in paymentManagementItems"
              :key="item.label"
              class="admin-submenu__item"
              :class="{ 'is-active': isPaymentManagementItemActive(item) }"
              type="button"
              @click="setAdminView(item.key)"
            >
              <span class="admin-nav-button__left">
                <i :class="item.icon" aria-hidden="true" />
                <span>{{ item.label }}</span>
              </span>
            </button>
          </div>
        </div>
      </nav>

      <div class="admin-sidebar__spacer" />

      <nav class="admin-link-group admin-link-group--secondary" aria-label="Secondary navigation">
        <button
          v-for="item in secondaryItems"
          :key="item.label"
          class="admin-nav-button"
          type="button"
        >
          <span class="admin-nav-button__left">
            <i :class="item.icon" aria-hidden="true" />
            <span>{{ item.label }}</span>
          </span>
        </button>
      </nav>

      <section class="admin-sidebar-profile" aria-label="Sidebar profile">
        <div class="admin-sidebar-profile__avatar">{{ profileInitials }}</div>
        <div class="admin-sidebar-profile__meta">
          <strong>{{ profileName }}</strong>
          <span>{{ profileEmail }}</span>
        </div>
      </section>

    </aside>

    <main class="admin-content" :class="{ 'is-loading': isSidebarLoading }" aria-label="Admin content area">
      <AppLoader v-if="isSidebarLoading" :progress="sidebarLoadingProgress" :fullscreen="false" />

      <section class="dashboard-page">
        <AdminNavbar
          :title="currentViewTitle"
          :subtitle="currentViewSubtitle"
          :breadcrumb-parent="currentViewParent"
          :breadcrumb-current="currentViewTitle"
          :notifications="recentAdminNotifications"
          :notification-count="unreadNotificationCount"
          :notification-menu-open="notificationMenuOpen"
          :profile-name="profileName"
          :profile-email="profileEmail"
          :profile-initials="profileInitials"
          :profile-menu-open="profileMenuOpen"
          @toggle-notifications="toggleNotificationMenu"
          @open-notification="openNotification"
          @toggle-profile="toggleProfileMenu"
          @logout="handleLogout"
        />

        <transition name="admin-toast">
          <div v-if="adminToast" class="admin-toast" role="status" aria-live="polite">
            <div class="admin-toast__icon" aria-hidden="true">
              <i class="bi bi-bell-fill" />
            </div>

            <div class="admin-toast__copy">
              <strong>{{ adminToast.title }}</strong>
              <span>{{ adminToast.message }}</span>
            </div>

            <div class="admin-toast__actions">
              <button
                type="button"
                class="admin-toast__action"
                @click="openApplicantNotifications"
              >
                Check Applicant List
              </button>
              <button type="button" class="admin-toast__close" aria-label="Close notification" @click="dismissAdminToast">
                <i class="bi bi-x-lg" aria-hidden="true" />
              </button>
            </div>
          </div>
        </transition>

        <transition name="admin-view" mode="out-in">
          <div :key="activeAdminView">
            <template v-if="activeAdminView === 'dashboard'">
              <section class="dashboard-summary-grid" aria-label="Dashboard summary">
                <article
                  v-for="(card, cardIndex) in dashboardSummaryCards"
                  :key="card.label"
                  class="dashboard-summary-card dashboard-summary-card--enter"
                  :class="`dashboard-summary-card--${card.tone}`"
                  :style="dashboardStaggerStyle(cardIndex)"
                >
                  <div class="dashboard-summary-card__top">
                    <div>
                      <span class="dashboard-summary-card__label">{{ card.label }}</span>
                    </div>
                    <div class="dashboard-summary-card__right">
                      <span class="dashboard-summary-card__trend" :class="`is-${card.trend}`">
                        <i
                          :class="card.trend === 'down' ? 'bi bi-graph-down-arrow' : (card.trend === 'up' ? 'bi bi-graph-up-arrow' : 'bi bi-dash-lg')"
                          aria-hidden="true"
                        />
                        {{ card.change }}
                      </span>
                      <span class="dashboard-summary-card__icon" aria-hidden="true">
                        <i :class="card.icon" />
                      </span>
                    </div>
                  </div>
                  <strong class="dashboard-summary-card__value">{{ card.value }}</strong>
                  <div class="dashboard-summary-card__meta">
                    <p>{{ card.note }}</p>
                  </div>
                </article>
              </section>

              <section class="dashboard-analytics-grid">
                <article
                  class="dashboard-panel dashboard-panel--enter dashboard-chart-panel"
                  :style="dashboardStaggerStyle(0, 320)"
                >
                  <div class="dashboard-panel__head">
                    <div>
                      <h2>Account Trends</h2>
                      <p class="dashboard-panel__subcopy">Monthly account activity and approval movement</p>
                    </div>
                    <span class="dashboard-panel__pill">6 months</span>
                  </div>

                  <div class="dashboard-line-chart">
                    <div class="dashboard-line-chart__grid" />
                    <div class="dashboard-line-chart__area" />
                    <div class="dashboard-line-chart__curve" />
                    <div class="dashboard-line-chart__curve-glow" />
                    <div class="dashboard-line-chart__labels">
                      <span v-for="month in trendMonths" :key="month">{{ month }}</span>
                    </div>
                  </div>
                </article>

                <article
                  class="dashboard-panel dashboard-panel--enter dashboard-distribution-panel"
                  :style="dashboardStaggerStyle(1, 320)"
                >
                  <div class="dashboard-panel__head">
                    <div>
                      <h2>Approval Status Distribution</h2>
                      <p class="dashboard-panel__subcopy">Pending, approved, and rejected accounts synced from Firebase</p>
                    </div>
                    <span class="dashboard-panel__pill">Live</span>
                  </div>

                  <div class="dashboard-donut">
                    <div class="dashboard-donut__chart">
                      <div class="dashboard-donut__ring" :style="approvalStatusChart.ringStyle" />
                      <div class="dashboard-donut__center">
                        <strong>{{ approvalStatusChart.centerValue }}</strong>
                        <span>{{ approvalStatusChart.centerLabel }}</span>
                      </div>
                    </div>

                    <div class="dashboard-donut__legend">
                      <div
                        v-for="item in approvalStatusChart.legend"
                        :key="item.label"
                        class="dashboard-donut__legend-item"
                      >
                        <span class="dashboard-donut__swatch" :style="{ background: item.color }" />
                        <span>{{ item.label }}: {{ item.count }} ({{ item.percentage }}%)</span>
                      </div>
                    </div>
                  </div>
                </article>
              </section>

              <section class="dashboard-approved-grid">
                <article
                  class="dashboard-panel dashboard-panel--enter"
                  :style="dashboardStaggerStyle(2, 320)"
                >
                  <div class="dashboard-panel__head">
                    <div>
                      <h2>Recent Approved</h2>
                      <p class="dashboard-panel__subcopy">Latest approved accounts synced from Firebase</p>
                    </div>
                    <span class="dashboard-panel__pill">{{ recentApprovedPanelLabel }}</span>
                  </div>

                  <div v-if="recentApprovedAccounts.length" class="dashboard-approved-list">
                    <article
                      v-for="account in recentApprovedAccounts"
                      :key="account.id || `${account.email}-${account.name}`"
                      class="dashboard-approved-item"
                    >
                      <div class="dashboard-approved-item__avatar">
                        {{
                          account.name
                            .split(/\s+/)
                            .filter(Boolean)
                            .slice(0, 2)
                            .map((part) => part.charAt(0).toUpperCase())
                            .join('') || 'AC'
                        }}
                      </div>

                      <div class="dashboard-approved-item__meta">
                        <strong>{{ account.name }}</strong>
                        <span>{{ account.email }}</span>
                      </div>

                      <div class="dashboard-approved-item__side">
                        <span class="dashboard-approved-item__role">{{ account.role }}</span>
                        <span class="dashboard-approved-item__date">{{ formatRecentApprovedDate(account.approvedAt) }}</span>
                      </div>
                    </article>
                  </div>

                  <div v-else class="dashboard-approved-empty">
                    No approved accounts yet.
                  </div>
                </article>
              </section>
            </template>

            <AdminCreateUser
              v-else-if="activeAdminView === 'create-user'"
              @created="handleAdminManagedAccountCreated"
            />

            <AdminApplicantList
              v-else-if="activeAdminView === 'applicant-list'"
              :applicants="adminProfiles.applicants"
            />

            <AdminEmployeeList
              v-else-if="activeAdminView === 'employee-list'"
              :employees="adminProfiles.employers"
            />

            <AdminDeletionHistory
              v-else-if="activeAdminView === 'history-delection-user'"
              :records="deletedUserHistory"
            />
          </div>
        </transition>
      </section>
    </main>
  </section>
</template>

<style scoped>
.admin-shell {
  min-height: 100vh;
  display: grid;
  grid-template-columns: 258px 1fr;
  font-family: "Inter", "Segoe UI", sans-serif;
  background:
    radial-gradient(circle at top right, rgba(63, 166, 122, 0.14), transparent 28%),
    linear-gradient(180deg, #eef8f2 0%, #f8fcf9 48%, #ffffff 100%);
}

.admin-sidebar {
  position: sticky;
  top: 0;
  height: 100vh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  gap: 0.62rem;
  padding: 0.55rem 0.5rem 0.5rem;
  background:
    linear-gradient(180deg, #f7f8fb 0%, #edf1f7 100%);
  border-right: 1px solid rgba(96, 108, 128, 0.1);
  box-shadow: inset -1px 0 0 rgba(255, 255, 255, 0.46);
  backdrop-filter: blur(10px);
}

.admin-brand-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.55rem;
}

.admin-brand {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  min-width: 0;
}

.admin-brand__mark {
  width: 1.55rem;
  height: 1.55rem;
  border-radius: 999px;
  display: grid;
  place-items: center;
  color: #4a67d6;
  background: rgba(74, 103, 214, 0.14);
  font-size: 0.76rem;
}

.admin-brand__text {
  color: #3a4559;
  font-size: 0.94rem;
  font-weight: 700;
  letter-spacing: -0.03em;
}

.admin-icon-button {
  width: 2rem;
  height: 2rem;
  border: 0;
  border-radius: 0.7rem;
  display: grid;
  place-items: center;
  color: #677188;
  background: transparent;
  cursor: pointer;
  transition:
    background-color 0.22s ease,
    color 0.22s ease,
    transform 0.22s ease;
}

.admin-icon-button:hover {
  color: #3f4b61;
  background: rgba(255, 255, 255, 0.58);
  transform: translateY(-1px);
}

.admin-icon-button--small {
  width: 1.8rem;
  height: 1.8rem;
}

.admin-link-group {
  display: grid;
  gap: 0.18rem;
  padding: 0.18rem 0;
  border-top: 1px solid rgba(116, 126, 143, 0.1);
}

.admin-link-group:first-of-type {
  padding-top: 0;
  border-top: 0;
}

.admin-link-group--secondary {
  padding-top: 0.55rem;
}

.admin-section-label {
  padding: 0.05rem 0.4rem 0;
  color: #6f7787;
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.admin-nav-button {
  min-height: 2.18rem;
  border: 1px solid transparent;
  border-radius: 0.72rem;
  padding: 0.54rem 0.65rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.58rem;
  background: transparent;
  color: #3f4654;
  font-size: 0.86rem;
  font-weight: 500;
  letter-spacing: -0.01em;
  cursor: pointer;
  transition:
    background-color 0.24s ease,
    border-color 0.24s ease,
    box-shadow 0.24s ease,
    color 0.24s ease,
    transform 0.24s ease;
}

.admin-nav-button:hover {
  background: rgba(86, 99, 126, 0.08);
  box-shadow: 0 8px 16px rgba(117, 128, 147, 0.08);
  transform: translateX(2px);
}

.admin-nav-button.is-active {
  border-color: rgba(28, 143, 98, 0.14);
  background: linear-gradient(135deg, rgba(28, 143, 98, 0.16) 0%, rgba(225, 247, 234, 0.94) 100%);
  box-shadow: 0 8px 16px rgba(28, 143, 98, 0.1);
  color: #1d4f39;
  transform: translateX(0);
}

.admin-nav-button.is-active .admin-nav-button__left i,
.admin-nav-button.is-active .admin-nav-button__left span {
  color: #1d4f39;
}

.admin-nav-button.is-active-soft {
  background: rgba(39, 145, 98, 0.08);
  color: #245641;
}

.admin-nav-button.is-active-soft .admin-nav-button__left i,
.admin-nav-button.is-active-soft .admin-nav-button__left span,
.admin-nav-button.is-active-soft .admin-nav-button__chevron {
  color: #245641;
}

.admin-nav-button--utility {
  border-radius: 0;
  padding-left: 0.35rem;
  padding-right: 0.35rem;
}

.admin-nav-button--dropdown {
  width: 100%;
}

.admin-nav-button__left {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
}

.admin-nav-button__left i {
  font-size: 0.82rem;
  color: #677188;
}

.admin-nav-button__badge {
  color: #616b7f;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: -0.01em;
}

.admin-nav-button__chevron {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #7a8393;
  transition: transform 0.2s ease;
}

.admin-nav-button__chevron.is-open {
  transform: rotate(180deg);
}

.admin-dropdown-group {
  display: grid;
  gap: 0.14rem;
}

.admin-submenu {
  display: grid;
  gap: 0.06rem;
  padding-left: 0.95rem;
  transform-origin: top;
  animation: admin-submenu-in 0.24s cubic-bezier(0.22, 1, 0.36, 1);
}

.admin-submenu__item {
  min-height: 1.98rem;
  border: 0;
  border-radius: 0.62rem;
  padding: 0.42rem 0.56rem 0.42rem 0.64rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: transparent;
  color: #455063;
  font-size: 0.82rem;
  font-weight: 500;
  letter-spacing: -0.01em;
  cursor: pointer;
  transition:
    background-color 0.24s ease,
    color 0.24s ease,
    transform 0.24s ease,
    box-shadow 0.24s ease;
  box-shadow: none;
}

.admin-submenu__item:hover {
  background: rgba(29, 79, 57, 0.05);
  color: #1d4f39;
  transform: translateX(2px);
  box-shadow: none;
}

.admin-submenu__item.is-active {
  background: rgba(29, 79, 57, 0.07);
  color: #1d4f39;
  box-shadow: none;
}

.admin-submenu__item.is-active .admin-nav-button__left i,
.admin-submenu__item.is-active .admin-nav-button__left span {
  color: #1d4f39;
}

.admin-submenu__item .admin-nav-button__left i {
  font-size: 0.82rem;
}

.admin-submenu__item:hover .admin-nav-button__left i,
.admin-submenu__item:hover .admin-nav-button__left span {
  color: #273246;
}

.admin-sidebar__spacer {
  flex: 1 1 auto;
  min-height: 1.25rem;
}

.admin-sidebar-profile {
  display: flex;
  align-items: center;
  gap: 0.58rem;
  margin-top: 0;
  padding: 0.55rem 0.4rem 0.05rem;
  border-top: 1px solid rgba(116, 126, 143, 0.1);
}

.admin-sidebar-profile__avatar {
  width: 2.2rem;
  height: 2.2rem;
  border-radius: 999px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  background: linear-gradient(135deg, #2d3952 0%, #5a74b0 100%);
  color: #fff;
  font-size: 0.84rem;
  font-weight: 700;
  box-shadow: 0 12px 22px rgba(45, 57, 82, 0.18);
}

.admin-sidebar-profile__meta {
  min-width: 0;
  display: grid;
  gap: 0.12rem;
}

.admin-sidebar-profile__meta strong {
  color: #214133;
  font-size: 0.82rem;
  font-weight: 700;
  letter-spacing: -0.02em;
}

.admin-sidebar-profile__meta span {
  color: #759081;
  font-size: 0.7rem;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

@keyframes admin-submenu-in {
  from {
    opacity: 0;
    transform: translateY(-6px) scaleY(0.96);
  }

  to {
    opacity: 1;
    transform: translateY(0) scaleY(1);
  }
}

@keyframes admin-dropdown-in {
  from {
    opacity: 0;
    transform: translateY(8px) scale(0.98);
  }

  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.admin-view-enter-active,
.admin-view-leave-active {
  transition:
    opacity 0.28s cubic-bezier(0.22, 1, 0.36, 1),
    transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}

.admin-view-enter-from,
.admin-view-leave-to {
  opacity: 0;
  transform: translateY(14px);
}

.admin-view-enter-to,
.admin-view-leave-from {
  opacity: 1;
  transform: translateY(0);
}

.admin-content {
  position: relative;
  min-width: 0;
  padding: 1.5rem;
  background:
    radial-gradient(circle at top left, rgba(46, 154, 104, 0.08), transparent 22%),
    linear-gradient(180deg, rgba(248, 252, 249, 0.92) 0%, rgba(255, 255, 255, 0.96) 100%);
}

.admin-content.is-loading {
  overflow: hidden;
}

.admin-toast {
  position: fixed;
  top: 5.5rem;
  right: 1.5rem;
  z-index: 1400;
  width: min(28rem, calc(100vw - 2rem));
  padding: 0.95rem 1rem;
  border: 1px solid rgba(92, 150, 112, 0.24);
  border-radius: 1rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  background: linear-gradient(135deg, rgba(233, 247, 238, 0.98) 0%, rgba(255, 255, 255, 0.98) 100%);
  box-shadow: 0 14px 30px rgba(82, 120, 95, 0.12);
}

.admin-toast__icon {
  width: 2.6rem;
  height: 2.6rem;
  border-radius: 0.9rem;
  display: grid;
  place-items: center;
  background: rgba(44, 138, 98, 0.12);
  color: #21704f;
  flex-shrink: 0;
}

.admin-toast__icon i {
  font-size: 1rem;
}

.admin-toast__copy {
  min-width: 0;
  flex: 1;
  display: grid;
  gap: 0.18rem;
}

.admin-toast__copy strong {
  color: #224131;
  font-size: 0.92rem;
  font-weight: 700;
}

.admin-toast__copy span {
  color: #527060;
  font-size: 0.82rem;
  line-height: 1.45;
}

.admin-toast__actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-shrink: 0;
}

.admin-toast__action,
.admin-toast__close {
  border: 0;
  cursor: pointer;
}

.admin-toast__action {
  min-height: 2.45rem;
  padding: 0 0.9rem;
  border-radius: 0.75rem;
  background: #2c8a62;
  color: #fff;
  font-size: 0.8rem;
  font-weight: 700;
}

.admin-toast__close {
  width: 2.45rem;
  height: 2.45rem;
  border-radius: 0.75rem;
  display: grid;
  place-items: center;
  background: rgba(44, 138, 98, 0.08);
  color: #446556;
}

.admin-toast__close:hover {
  background: rgba(44, 138, 98, 0.14);
}

.admin-toast-enter-active,
.admin-toast-leave-active {
  transition:
    opacity 0.22s ease,
    transform 0.22s ease;
}

.admin-toast-enter-from,
.admin-toast-leave-to {
  opacity: 0;
  transform: translate3d(0, -12px, 0);
}


.dashboard-page {
  display: grid;
  gap: 1.5rem;
  padding-top: 0.2rem;
  padding-bottom: 1rem;
}

.dashboard-panel,
.dashboard-summary-card {
  border: 1px solid rgba(112, 168, 136, 0.16);
  border-radius: 1.12rem;
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.96) 0%, rgba(244, 251, 247, 0.92) 100%);
  box-shadow:
    0 16px 36px rgba(79, 129, 102, 0.08),
    inset 0 1px 0 rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(10px);
}

.dashboard-summary-card--enter,
.dashboard-panel--enter {
  opacity: 0;
  transform: translateY(22px);
  animation: dashboard-fade-up 720ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
  animation-delay: var(--dashboard-enter-delay, 0ms);
  will-change: transform, opacity;
}

.dashboard-eyebrow,
.dashboard-panel__eyebrow {
  margin: 0 0 0.35rem;
  color: #4e7b63;
  font-size: 0.77rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

.dashboard-panel h2 {
  margin: 0;
  color: #1f3a2d;
  letter-spacing: -0.03em;
}

.dashboard-summary-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  align-items: stretch;
  column-gap: 1.15rem;
  row-gap: 1.25rem;
  margin-bottom: 0.8rem;
}

.dashboard-summary-card {
  padding: 0.82rem 0.9rem;
  display: grid;
  gap: 0.48rem;
  min-height: 9.2rem;
  width: 100%;
}

.dashboard-summary-card--emerald {
  background: linear-gradient(180deg, rgba(244, 255, 248, 0.98) 0%, rgba(225, 247, 234, 0.95) 100%);
}

.dashboard-summary-card--sky {
  background: linear-gradient(180deg, rgba(246, 251, 255, 0.98) 0%, rgba(228, 240, 251, 0.95) 100%);
}

.dashboard-summary-card--violet {
  background: linear-gradient(180deg, rgba(251, 247, 255, 0.98) 0%, rgba(238, 231, 251, 0.95) 100%);
}

.dashboard-summary-card--amber {
  background: linear-gradient(180deg, rgba(255, 250, 242, 0.98) 0%, rgba(249, 239, 218, 0.95) 100%);
}

.dashboard-summary-card--mint {
  background: linear-gradient(180deg, rgba(242, 255, 249, 0.98) 0%, rgba(226, 248, 236, 0.95) 100%);
}

.dashboard-summary-card--rose {
  background: linear-gradient(180deg, rgba(255, 245, 246, 0.98) 0%, rgba(250, 229, 232, 0.95) 100%);
}

.dashboard-summary-card--green {
  background: linear-gradient(180deg, rgba(243, 255, 246, 0.98) 0%, rgba(226, 246, 232, 0.95) 100%);
}

.dashboard-summary-card--slate {
  background: linear-gradient(180deg, rgba(249, 251, 252, 0.98) 0%, rgba(234, 239, 243, 0.95) 100%);
}

.dashboard-summary-card__top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
}

.dashboard-summary-card__right {
  display: grid;
  justify-items: end;
  gap: 0.32rem;
}

.dashboard-summary-card__label {
  color: #6f8578;
  font-size: 0.72rem;
  font-weight: 500;
}

.dashboard-summary-card__trend {
  display: inline-flex;
  align-items: center;
  gap: 0.24rem;
  padding: 0.18rem 0.42rem;
  border-radius: 999px;
  font-size: 0.64rem;
  font-weight: 700;
  line-height: 1;
}

.dashboard-summary-card__icon {
  display: grid;
  place-items: center;
  color: rgba(28, 143, 98, 0.12);
  font-size: 2.4rem;
  line-height: 1;
  filter: blur(0.15px);
  transform: translateY(0.1rem);
}

.dashboard-summary-card__trend.is-up {
  color: #178358;
  background: rgba(23, 131, 88, 0.08);
}

.dashboard-summary-card__trend.is-down {
  color: #c96654;
  background: rgba(201, 102, 84, 0.08);
}

.dashboard-summary-card__trend.is-neutral {
  color: #678170;
  background: rgba(103, 129, 112, 0.08);
}

.dashboard-summary-card__value {
  color: #1d3a2e;
  font-size: 1.48rem;
  font-weight: 700;
  letter-spacing: -0.04em;
}

.dashboard-summary-card__meta {
  display: grid;
}

.dashboard-summary-card__meta p {
  margin: 0;
  color: #708775;
  font-size: 0.73rem;
  line-height: 1.45;
}

.dashboard-analytics-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(320px, 0.9fr);
  gap: 1rem;
  margin-top: 0.2rem;
  margin-bottom: 1rem;
}

.dashboard-approved-grid {
  display: grid;
  grid-template-columns: 1fr;
  margin-top: 0.1rem;
}

.dashboard-panel {
  padding: 1.08rem;
}

.dashboard-panel__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1rem;
}

.dashboard-panel__subcopy {
  margin: 0.22rem 0 0;
  color: #79907d;
  font-size: 0.73rem;
}

.dashboard-panel__pill {
  border-radius: 999px;
  padding: 0.34rem 0.62rem;
  background: rgba(56, 143, 101, 0.08);
  color: #3d6d57;
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.01em;
}

.dashboard-line-chart {
  position: relative;
  border-radius: 1rem;
  padding: 0.82rem 0.9rem 1rem;
  min-height: 17.35rem;
  border: 1px solid rgba(126, 180, 146, 0.14);
  background:
    radial-gradient(circle at top right, rgba(70, 164, 118, 0.09), transparent 26%),
    linear-gradient(180deg, rgba(252, 255, 253, 0.98) 0%, rgba(246, 252, 248, 0.92) 100%);
  overflow: hidden;
}

.dashboard-line-chart__grid {
  position: absolute;
  inset: 0.8rem 0.9rem 2rem;
  background-image:
    linear-gradient(rgba(92, 138, 112, 0.12) 1px, transparent 1px);
  background-size: 100% 25%;
}

.dashboard-line-chart__curve {
  position: absolute;
  left: 1rem;
  right: 1rem;
  bottom: 2rem;
  height: 11rem;
  border-bottom: 2px solid rgba(42, 99, 73, 0.7);
  border-right: 2px solid rgba(42, 99, 73, 0.58);
  border-top-right-radius: 100% 100%;
  clip-path: polygon(0 100%, 82% 100%, 88% 96%, 92% 86%, 95% 70%, 97% 45%, 100% 0, 100% 100%);
}

.dashboard-line-chart__curve-glow {
  position: absolute;
  left: 0.95rem;
  right: 0.95rem;
  bottom: 1.95rem;
  height: 11.1rem;
  border-bottom: 4px solid rgba(77, 165, 119, 0.14);
  border-right: 4px solid rgba(77, 165, 119, 0.1);
  border-top-right-radius: 100% 100%;
  filter: blur(3px);
  clip-path: polygon(0 100%, 82% 100%, 88% 96%, 92% 86%, 95% 70%, 97% 45%, 100% 0, 100% 100%);
}

.dashboard-line-chart__area {
  position: absolute;
  left: 1rem;
  right: 1rem;
  bottom: 2rem;
  height: 11rem;
  background: linear-gradient(180deg, rgba(42, 99, 73, 0.2) 0%, rgba(42, 99, 73, 0.02) 100%);
  clip-path: polygon(0 100%, 82% 100%, 88% 96%, 92% 86%, 95% 70%, 97% 45%, 100% 0, 100% 100%);
}

.dashboard-line-chart__labels {
  position: relative;
  z-index: 1;
  margin-top: 12.6rem;
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  color: #78907d;
  font-size: 0.75rem;
  font-weight: 600;
  text-align: center;
}

.dashboard-donut {
  min-height: 18rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1rem;
}

.dashboard-donut__chart {
  position: relative;
  display: grid;
  place-items: center;
}

.dashboard-donut__ring {
  width: 9.5rem;
  height: 9.5rem;
  border-radius: 999px;
  background: conic-gradient(#1ca56f 0 71%, #94d3af 71% 100%);
  position: relative;
  box-shadow: 0 16px 28px rgba(71, 139, 102, 0.12);
}

.dashboard-donut__ring::after {
  content: "";
  position: absolute;
  inset: 1.05rem;
  border-radius: 999px;
  background: #ffffff;
}

.dashboard-donut__center {
  position: absolute;
  display: grid;
  place-items: center;
  text-align: center;
  z-index: 1;
}

.dashboard-donut__center strong {
  color: #214133;
  font-size: 1.15rem;
  line-height: 1;
}

.dashboard-donut__center span {
  margin-top: 0.18rem;
  color: #74907d;
  font-size: 0.72rem;
  font-weight: 600;
}

.dashboard-donut__legend {
  width: 100%;
  display: grid;
  gap: 0.48rem;
}

.dashboard-donut__legend-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  justify-content: center;
  color: #6a8573;
  font-size: 0.78rem;
  font-weight: 600;
}

.dashboard-donut__swatch {
  width: 0.6rem;
  height: 0.6rem;
  border-radius: 999px;
}

.dashboard-approved-list {
  display: grid;
  gap: 0.75rem;
}

.dashboard-approved-item {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.85rem;
  padding: 0.85rem 0.9rem;
  border: 1px solid rgba(125, 178, 145, 0.12);
  border-radius: 1rem;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.94) 0%, rgba(245, 251, 247, 0.92) 100%);
}

.dashboard-approved-item__avatar {
  width: 2.65rem;
  height: 2.65rem;
  border-radius: 999px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  background: linear-gradient(135deg, #1c8f62 0%, #94d3af 100%);
  color: #fff;
  font-size: 0.83rem;
  font-weight: 700;
  box-shadow: 0 12px 22px rgba(71, 139, 102, 0.14);
}

.dashboard-approved-item__meta {
  min-width: 0;
  display: grid;
  gap: 0.16rem;
}

.dashboard-approved-item__meta strong {
  color: #214133;
  font-size: 0.92rem;
  font-weight: 700;
  letter-spacing: -0.02em;
}

.dashboard-approved-item__meta span {
  color: #74907d;
  font-size: 0.78rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.dashboard-approved-item__side {
  display: grid;
  justify-items: end;
  gap: 0.18rem;
  text-align: right;
}

.dashboard-approved-item__role {
  border-radius: 999px;
  padding: 0.24rem 0.52rem;
  background: rgba(28, 143, 98, 0.08);
  color: #2e6a52;
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: capitalize;
}

.dashboard-approved-item__date {
  color: #88a090;
  font-size: 0.74rem;
  font-weight: 600;
}

.dashboard-approved-empty {
  padding: 1rem;
  border-radius: 1rem;
  background: rgba(247, 251, 248, 0.92);
  color: #6e8578;
  font-size: 0.86rem;
}

@keyframes dashboard-fade-up {
  0% {
    opacity: 0;
    transform: translateY(22px) scale(0.985);
  }

  100% {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@media (max-width: 1380px) {
  .dashboard-summary-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 1120px) {
  .dashboard-summary-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 900px) {
  .admin-shell {
    grid-template-columns: 1fr;
  }

  .admin-sidebar {
    position: static;
    height: auto;
    overflow-y: visible;
    min-height: 100vh;
    border-right: 0;
  }

  .admin-content {
    display: block;
    padding: 1rem;
  }

  .admin-toast {
    top: auto;
    right: 1rem;
    bottom: 1rem;
    width: calc(100vw - 2rem);
    align-items: flex-start;
    flex-wrap: wrap;
  }

  .admin-toast__actions {
    width: 100%;
    justify-content: space-between;
  }

  .dashboard-panel__head {
    flex-direction: column;
    align-items: flex-start;
  }

  .dashboard-summary-grid,
  .dashboard-analytics-grid {
    grid-template-columns: 1fr;
  }

  .dashboard-approved-item {
    grid-template-columns: auto 1fr;
  }

  .dashboard-approved-item__side {
    grid-column: 2;
    justify-items: start;
    text-align: left;
  }
}
</style>
