<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import pwdLogo from '@/assets/logo-pwd.png'
import gcashPaymentLogo from '@/assets/gcash-payment.png'
import masterCardLogo from '@/assets/master-card.png'
import { clearAuthSession, getAccountApprovalStatus, getStoredAuthUser } from '@/lib/auth'
import {
  ADMIN_PLAN_CATALOG_STORAGE_KEY,
  DEFAULT_PREMIUM_MODULE_ACCESS,
  normalizePlanRecord,
  resolvePremiumPlanRecord,
} from '@/lib/business_plan_access'
import 'flag-icons/css/flag-icons.min.css'

const router = useRouter()
const MOCK_PAYMENT_MESSAGE_TYPE = 'business-mock-payment-complete'
const BUSINESS_PAYMENT_HISTORY_STORAGE_KEY = 'businessPaymentHistory'
const ADMIN_PAYMENT_HISTORY_STORAGE_KEY = 'adminPaymentHistory'
const BUSINESS_SUBSCRIPTION_STATE_STORAGE_KEY = 'businessSubscriptionState'
const BUSINESS_PREMIUM_NAV_SEEN_STORAGE_KEY = 'businessPremiumNavSeen'
const BUSINESS_PROFILE_STATE_STORAGE_KEY = 'businessProfileState'
const PREMIUM_SUBSCRIPTION_AMOUNT = 'PHP 1,400.00'
const PHONE_COUNTRIES = [
  { code: 'PH', dial: '+63', name: 'Philippines' },
  { code: 'AU', dial: '+61', name: 'Australia' },
  { code: 'CA', dial: '+1', name: 'Canada' },
  { code: 'CN', dial: '+86', name: 'China' },
  { code: 'DE', dial: '+49', name: 'Germany' },
  { code: 'FR', dial: '+33', name: 'France' },
  { code: 'GB', dial: '+44', name: 'United Kingdom' },
  { code: 'HK', dial: '+852', name: 'Hong Kong' },
  { code: 'IN', dial: '+91', name: 'India' },
  { code: 'IT', dial: '+39', name: 'Italy' },
  { code: 'JP', dial: '+81', name: 'Japan' },
  { code: 'KR', dial: '+82', name: 'South Korea' },
  { code: 'MY', dial: '+60', name: 'Malaysia' },
  { code: 'NZ', dial: '+64', name: 'New Zealand' },
  { code: 'SA', dial: '+966', name: 'Saudi Arabia' },
  { code: 'SG', dial: '+65', name: 'Singapore' },
  { code: 'TH', dial: '+66', name: 'Thailand' },
  { code: 'TW', dial: '+886', name: 'Taiwan' },
  { code: 'AE', dial: '+971', name: 'United Arab Emirates' },
  { code: 'US', dial: '+1', name: 'United States' },
  { code: 'VN', dial: '+84', name: 'Vietnam' },
]
const authUser = ref(null)
const activeSection = ref('subscriptions')
const isProfileMenuOpen = ref(false)
const isLogoutSubmitting = ref(false)
const isLogoutConfirmOpen = ref(false)
const isHelpCenterModalOpen = ref(false)
const isTrialConfirmationOpen = ref(false)
const isCancelPaymentModalOpen = ref(false)
const isProceedingToPayment = ref(false)
const isAdvancingPaymentStep = ref(false)
const isProcessingTestModePayment = ref(false)
const isAwaitingExternalPayment = ref(false)
const activeSubscriptionPlan = ref('free')
const activeSubscriptionMode = ref('none')
const premiumTrialStartedAt = ref(null)
const premiumPaidStartedAt = ref(null)
const adminPlanCatalog = ref([])
const paymentHistoryEntries = ref([])
const subscriptionView = ref('plans')
const selectedCheckoutPlanId = ref('free-trial')
const selectedPaymentMethod = ref('gcash')
const paymentStep = ref(1)
const paymentToast = ref({
  visible: false,
  title: '',
  message: '',
  tone: 'error',
})
const paymentContactCountryCode = ref('PH')
const isPaymentContactCountryDropdownOpen = ref(false)
const paymentContactCountryDropdownRef = ref(null)
const proceedToPaymentTimeoutId = ref(null)
const advancePaymentTimeoutId = ref(null)
const paymentToastTimeoutId = ref(null)
const paymentSuccessRedirectSeconds = ref(5)
const paymentForm = ref({
  fullName: '',
  businessEmail: '',
  contactNumber: '',
})
const profileForm = ref({
  companyName: '',
  email: '',
  category: '',
  location: '',
  contactPerson: '',
  avatar: '',
})
const profileAvatarInputRef = ref(null)
const seenPremiumNavItems = ref([])
const sidebarLinkRefs = ref({})
const jobPostUnlimitedHighlightRef = ref(null)
const pendingPremiumWelcomeGuideMode = ref('')
const isPremiumWelcomeGuideVisible = ref(false)
const premiumWelcomeGuideStep = ref(0)
const premiumWelcomeGuideMode = ref('paid')
const premiumGuideTargetRect = ref(null)
const activeSidebarGroup = ref('dashboard')

const premiumAssessmentItems = [
  { id: 'training-templates', label: 'Training Templates', icon: 'bi bi-journal-text' },
  { id: 'assessment-templates', label: 'Assessment Templates', icon: 'bi bi-ui-checks-grid' },
]
const premiumCelebrationPieces = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight']

const readAdminPlanCatalog = () => {
  try {
    const rawCatalog = JSON.parse(localStorage.getItem(ADMIN_PLAN_CATALOG_STORAGE_KEY) || '[]')
    return Array.isArray(rawCatalog) ? rawCatalog.map((plan) => normalizePlanRecord(plan)) : []
  } catch {
    return []
  }
}

const restoreAdminPlanCatalog = () => {
  adminPlanCatalog.value = readAdminPlanCatalog()
}

const activePremiumPlanRecord = computed(() => resolvePremiumPlanRecord(adminPlanCatalog.value))
const allowedPremiumModuleIds = computed(() => {
  if (activeSubscriptionPlan.value !== 'premium') return []
  if (!activePremiumPlanRecord.value) return [...DEFAULT_PREMIUM_MODULE_ACCESS]
  return activePremiumPlanRecord.value.moduleAccess
})

const isBusinessModuleAllowed = (moduleId) => allowedPremiumModuleIds.value.includes(moduleId)

const premiumSidebarGroups = computed(() => {
  const visibleAssessmentItems = premiumAssessmentItems.filter((item) => isBusinessModuleAllowed(item.id))

  return [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: 'bi bi-grid-1x2-fill',
      items: [
        { id: 'dashboard', label: 'Dashboard' },
      ],
    },
    {
      id: 'user-management',
      label: 'User Management',
      icon: 'bi bi-people-fill',
      items: [
        { id: 'user-management', label: 'User Management' },
        { id: 'create-employee', label: 'Create Employee' },
      ],
    },
    {
      id: 'permission-rules',
      label: 'Permission Rules',
      icon: 'bi bi-shield-lock-fill',
      items: [
        { id: 'permission-rules', label: 'Permission Rules' },
        { id: 'role-access', label: 'Role Access' },
      ],
    },
    {
      id: 'attendance-monitoring',
      label: 'Attendance Monitoring',
      icon: 'bi bi-clipboard-data-fill',
      items: [
        { id: 'attendance-monitoring', label: 'Attendance Monitoring' },
        { id: 'attendance-reports', label: 'Attendance Reports' },
      ],
    },
    {
      id: 'assessment',
      label: 'Assessment',
      icon: 'bi bi-ui-checks-grid',
      isNew: visibleAssessmentItems.some((assessmentItem) => !seenPremiumNavItems.value.includes(assessmentItem.id)),
      items: visibleAssessmentItems.map((item) => ({
        id: item.id,
        label: item.label,
        isNew: !seenPremiumNavItems.value.includes(item.id),
      })),
    },
  ]
    .map((group) => ({
      ...group,
      items: (group.items || []).filter((item) => isBusinessModuleAllowed(item.id)),
    }))
    .filter((group) => group.items.length > 0)
})

const sidebarGroups = computed(() => {
  if (activeSubscriptionPlan.value !== 'premium') {
    return [
      {
        id: 'subscriptions',
        label: 'Subscriptions',
        icon: 'bi bi-credit-card-2-front-fill',
        items: [{ id: 'subscriptions', label: 'Subscriptions' }],
      },
    ]
  }

  if (!premiumSidebarGroups.value.length) {
    return [
      {
        id: 'subscriptions',
        label: 'Subscriptions',
        icon: 'bi bi-credit-card-2-front-fill',
        items: [{ id: 'subscriptions', label: 'Subscriptions' }],
      },
    ]
  }

  return premiumSidebarGroups.value
})

const currentSidebarGroup = computed(() =>
  sidebarGroups.value.find((group) => group.id === activeSidebarGroup.value) || sidebarGroups.value[0],
)

const currentSidebarItems = computed(() => currentSidebarGroup.value?.items || [])
const showBusinessSidebar = computed(() => activeSubscriptionPlan.value === 'premium')
const availablePremiumSectionIds = computed(() =>
  premiumSidebarGroups.value.flatMap((group) => group.items.map((item) => item.id)),
)

watch(sidebarGroups, (groups) => {
  if (!groups.length) return
  if (!groups.some((group) => group.id === activeSidebarGroup.value)) {
    activeSidebarGroup.value = groups[0].id
  }
}, { immediate: true })

watch(activeSection, (nextSection) => {
  const matchingGroup = sidebarGroups.value.find((group) => group.items.some((item) => item.id === nextSection))
  if (matchingGroup) {
    activeSidebarGroup.value = matchingGroup.id
  }
}, { immediate: true })

const setSidebarLinkRef = (id, element) => {
  if (element) {
    sidebarLinkRefs.value[id] = element
    return
  }

  delete sidebarLinkRefs.value[id]
}

const setJobPostUnlimitedHighlightRef = (element) => {
  jobPostUnlimitedHighlightRef.value = element || null
}

const businessName = computed(() =>
  authUser.value?.company_name || authUser.value?.name || 'Business Workspace',
)
const businessEmail = computed(() =>
  authUser.value?.business_contact_email || authUser.value?.email || 'business@workspace.local',
)
const businessCategory = computed(() => authUser.value?.company_category || 'Wholesale / Distribution')
const businessLocation = computed(() => authUser.value?.company_location || 'Dasmarinas, Cavite')
const businessInitials = computed(() => {
  const parts = businessName.value.split(/\s+/).filter(Boolean)
  return parts.slice(0, 2).map((part) => part.charAt(0)).join('').toUpperCase() || 'BW'
})
const businessAvatar = computed(() =>
  authUser.value?.business_avatar
  || authUser.value?.avatar
  || authUser.value?.profile_image
  || '',
)
const selectedPaymentPhoneCountry = computed(() =>
  PHONE_COUNTRIES.find((country) => country.code === paymentContactCountryCode.value) || PHONE_COUNTRIES[0],
)

const currentSection = computed(() => {
  if (activeSection.value === 'profile') {
    return {
      title: 'Edit Profile',
      description: 'Update your business account details, company information, and workspace contact data.',
      cards: [],
    }
  }

  if (activeSection.value === 'job-post') {
    return {
      title: 'Job Post',
      description: 'Create and manage business job listings with a cleaner workspace flow.',
      cards: [
        { title: 'Create New Listing', copy: 'Prepare a new opening with role details, setup, and qualification notes.' },
        { title: 'Manage Active Posts', copy: 'Review running vacancies and keep your listings updated for applicants.' },
        { title: 'Post Performance', copy: 'Track how your business posts are performing and what needs attention next.' },
      ],
    }
  }

  if (activeSection.value === 'user-management') {
    return {
      title: 'User Management',
      description: 'Review candidate flow, shortlist strong matches, and follow interview-ready applicants.',
      cards: [
        { title: 'New Applicants', copy: 'Open the newest candidate submissions and review their fit for your roles.' },
        { title: 'Shortlist Queue', copy: 'Keep promising applicants organized so the next steps are easier to manage.' },
        { title: 'Interview Tracking', copy: 'Monitor who is ready for interview and what follow-up is still pending.' },
      ],
    }
  }

  if (activeSection.value === 'create-employee') {
    return {
      title: 'Create Employee',
      description: 'Add a new employee profile, prepare access details, and keep your internal team setup organized.',
      cards: [
        { title: 'Employee Profile', copy: 'Create the employee record with complete business and contact details.' },
        { title: 'Access Setup', copy: 'Choose what the employee can access before sending their account details.' },
        { title: 'Team Onboarding', copy: 'Keep new employee setup simple before assigning tools and permissions.' },
      ],
    }
  }

  if (activeSection.value === 'permission-rules') {
    return {
      title: 'Permission Rules',
      description: 'Set clear approval rules, access rules, and hiring workflow rules for your business team.',
      cards: [
        { title: 'Approval Rules', copy: 'Control which applicant actions need approval before the next hiring step.' },
        { title: 'Role Access', copy: 'Keep permissions clear for recruiters, managers, and business account members.' },
        { title: 'Workflow Rules', copy: 'Standardize how reviews, assessments, and interview steps move forward.' },
      ],
    }
  }

  if (activeSection.value === 'role-access') {
    return {
      title: 'Role Access',
      description: 'Review role-based access for each employee and decide which tools are available in the workspace.',
      cards: [
        { title: 'Access Levels', copy: 'Control who can view, edit, and manage workspace tools.' },
        { title: 'Role Assignment', copy: 'Keep employee roles matched to the right responsibilities.' },
        { title: 'Security Review', copy: 'Check permissions before saving role updates for your team.' },
      ],
    }
  }

  if (activeSection.value === 'attendance-monitoring') {
    return {
      title: 'Attendance Monitoring',
      description: 'Track attendance summaries, review monitoring activity, and keep employee time records organized.',
      cards: [
        { title: 'Daily Monitoring', copy: 'Review the latest attendance updates and watch missing or late logs.' },
        { title: 'Shift Records', copy: 'Keep employee time-in and time-out records in one simpler workspace.' },
        { title: 'Attendance Reports', copy: 'Check summaries faster before exporting or using them for review.' },
      ],
    }
  }

  if (activeSection.value === 'attendance-reports') {
    return {
      title: 'Attendance Reports',
      description: 'Review summary reports, prepare attendance exports, and track employee attendance history.',
      cards: [
        { title: 'Daily Summary', copy: 'Open daily attendance summaries and check missing logs faster.' },
        { title: 'Monthly Reports', copy: 'Prepare monthly attendance reporting for internal review.' },
        { title: 'Export Ready', copy: 'Keep attendance records organized before export or payroll review.' },
      ],
    }
  }

  if (activeSection.value === 'assessment') {
    return {
      title: 'Assessment',
      description: 'Open your available assessment tools from the sidebar and manage reusable templates for hiring.',
      cards: [
        { title: 'Training Templates', copy: 'Build guided template flows for onboarding, training, and skill checks.' },
        { title: 'Assessment Templates', copy: 'Create reusable assessment sets for role-based screening and ranking.' },
        { title: 'Template Workspace', copy: 'Choose a tool from the sidebar submenu to continue working.' },
      ],
    }
  }

  if (activeSection.value === 'subscriptions') {
    return {
      title: 'Subscriptions',
      description: 'Review your current pricing, start a free trial with saved billing, or activate premium immediately.',
      cards: [],
    }
  }

  if (activeSection.value === 'training-templates') {
    return {
      title: 'Training Templates',
      description: 'Premium template tools for preparing reusable training flows for your team and applicants.',
      cards: [
        { title: 'Reusable Modules', copy: 'Prepare starter training templates you can reuse across roles and departments.' },
        { title: 'Assigned Learning', copy: 'Organize which templates should be assigned to the right people at the right time.' },
        { title: 'Premium Ready', copy: 'This premium area is now unlocked for your active trial period.' },
      ],
    }
  }

  if (activeSection.value === 'assessment-templates') {
    return {
      title: 'Assessment Templates',
      description: 'Premium assessment tools for building reusable evaluation templates for screening and ranking applicants.',
      cards: [
        { title: 'Build Assessments', copy: 'Create reusable template sets for role-based hiring checks and scoring.' },
        { title: 'Standardize Reviews', copy: 'Keep evaluations more consistent across recruiters and hiring stages.' },
        { title: 'Template Library', copy: 'Your premium workspace now includes quick access to assessment template setup.' },
      ],
    }
  }

  return {
    title: 'Dashboard',
    description: 'Welcome to your business workspace with a simpler sidebar, top navbar, and cleaner light theme.',
    cards: [
      { title: 'Business Workspace', copy: 'Use this dashboard as your main business control center for hiring activity.' },
      { title: 'Quick Overview', copy: 'See job posts, applicant activity, and account actions from one place.' },
      { title: 'Clean Layout', copy: 'This updated business page removes the old plan-focused view and keeps the theme consistent.' },
    ],
  }
})

const summaryCards = computed(() => [
  { label: 'Business Type', value: 'Business' },
  { label: 'Category', value: businessCategory.value },
  { label: 'Location', value: businessLocation.value },
])

const dashboardProgressCards = computed(() => [
  { label: 'Hiring Cycle', value: '60%', copy: 'Applicants screened and moved to the next stage.' },
  { label: 'Interview Rate', value: '46%', copy: 'Candidates scheduled for interview this month.' },
  { label: 'Workspace Health', value: '90%', copy: 'Premium tools and team workflow are active.' },
])

const dashboardTrendMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const dashboardBarSeries = [
  { label: 'Job Post', value: '18%', width: '18%' },
  { label: 'Screening', value: '52%', width: '52%' },
  { label: 'Interview', value: '71%', width: '71%' },
  { label: 'Review', value: '63%', width: '63%' },
  { label: 'Offer', value: '43%', width: '43%' },
]
const dashboardDonutLegend = [
  { label: 'Applicants', value: '15%', color: '#29b4ff' },
  { label: 'Interviews', value: '17%', color: '#5568ff' },
  { label: 'Shortlist', value: '13%', color: '#7b4bff' },
  { label: 'Training', value: '10%', color: '#d44bff' },
  { label: 'Hired', value: '14%', color: '#ff5f8f' },
  { label: 'Archive', value: '10%', color: '#ff8c42' },
]

const jobPostHighlights = computed(() => [
  {
    label: activeSubscriptionPlan.value === 'premium' ? 'Active Posts' : 'Active Posts Limit',
    value: activeSubscriptionPlan.value === 'premium' ? 'Unlimited' : '3 / 3',
  },
  { label: 'Draft Listings', value: '2' },
  { label: 'Ready To Publish', value: '1' },
])

const jobPostActions = [
  {
    title: 'Create New Job Post',
    copy: 'Start a new listing with role details, responsibilities, and application setup.',
    icon: 'bi bi-plus-square-fill',
  },
  {
    title: 'Manage Active Posts',
    copy: 'Keep live vacancies updated and make sure each post stays clear for applicants.',
    icon: 'bi bi-briefcase-fill',
  },
  {
    title: 'Track Post Performance',
    copy: 'Review which posts need attention, stronger copy, or faster follow-up from your team.',
    icon: 'bi bi-graph-up-arrow',
  },
]

const jobPostChecklist = [
  'Use clear role titles so applicants immediately understand the opening.',
  'Add qualification notes and shift details before publishing a new post.',
  'Review active listings weekly to close filled roles and keep the page updated.',
]
const businessApplicantHighlights = [
  { label: 'New Applicants', value: '0' },
  { label: 'Shortlisted', value: '0' },
  { label: 'Interview Ready', value: '0' },
]
const trainingQuestionTypeOptions = [
  { value: 'short-text', label: 'Short answer', icon: 'bi bi-input-cursor-text' },
  { value: 'paragraph', label: 'Paragraph', icon: 'bi bi-text-paragraph' },
  { value: 'multiple-choice', label: 'Multiple choice', icon: 'bi bi-ui-radios-grid' },
  { value: 'checkboxes', label: 'Checkboxes', icon: 'bi bi-ui-checks' },
  { value: 'rating', label: 'Rating scale', icon: 'bi bi-star-half' },
]
const selectedTrainingQuestionType = ref('multiple-choice')
let trainingTemplateQuestionId = 1

const createTrainingTemplateQuestion = (type) => {
  const optionPresets = {
    'multiple-choice': ['', '', ''],
    checkboxes: ['', '', ''],
    rating: ['1', '2', '3', '4', '5'],
  }

  return {
    id: `question-${trainingTemplateQuestionId++}`,
    type,
    label: '',
    helpText: '',
    required: false,
    options: optionPresets[type] ? [...optionPresets[type]] : [],
  }
}

const trainingTemplateDraft = ref({
  title: '',
  description: '',
  questions: [
    createTrainingTemplateQuestion('multiple-choice'),
  ],
})

const addTrainingTemplateQuestion = () => {
  trainingTemplateDraft.value.questions.push(createTrainingTemplateQuestion(selectedTrainingQuestionType.value))
}

const removeTrainingTemplateQuestion = (questionId) => {
  trainingTemplateDraft.value.questions = trainingTemplateDraft.value.questions.filter((question) => question.id !== questionId)
}

const resolveTrainingQuestionTypeMeta = (type) =>
  trainingQuestionTypeOptions.find((item) => item.value === type) || trainingQuestionTypeOptions[0]

const syncProfileFormFromAuthUser = () => {
  profileForm.value = {
    companyName: authUser.value?.company_name || authUser.value?.name || '',
    email: authUser.value?.business_contact_email || authUser.value?.email || '',
    category: authUser.value?.company_category || '',
    location: authUser.value?.company_location || '',
    contactPerson: authUser.value?.name || '',
    avatar: businessAvatar.value,
  }
}

const subscriptionPlans = computed(() => {
  const isPremiumActive = activeSubscriptionPlan.value === 'premium'
  const isTrialActive = activeSubscriptionMode.value === 'trial'
  const isPaidPremiumActive = activeSubscriptionMode.value === 'paid'

  return [
    {
      id: 'free-trial',
      title: 'Free Trial',
      badge: isTrialActive ? 'Current' : isPaidPremiumActive ? 'Unavailable' : 'New',
      subtitle: 'Use premium tools for 30 days first, then continue with automatic billing after the trial period.',
      tone: 'trial',
      features: [
        '30 days of premium employer access',
        'No immediate charge today',
        'Requires GCash or Credit Card for automatic billing after the trial',
      ],
      cta: isTrialActive ? 'Current Trial' : isPaidPremiumActive ? 'Unavailable' : 'Start Free Trial',
      trialNote:
        isTrialActive
          ? 'Your free trial is already active on this account'
          : isPaidPremiumActive
            ? 'This account already has premium subscription access'
            : 'Billing starts automatically after the 30-day trial unless cancelled',
      isDisabled: isPremiumActive,
    },
    {
      id: 'premium',
      title: 'Premium Subscription',
      badge: isPaidPremiumActive ? 'Current' : isTrialActive ? 'Premium Active' : 'Available',
      subtitle: 'Pay the first billing cycle now and activate the full premium subscription immediately.',
      tone: 'premium',
      features: [
        'DSS (Decision Support System)',
        'Applicant ranking (auto match)',
        'Advanced filters (skills, disability type, etc.)',
        'Training templates',
        'Assign templates',
        'Interview scheduling system',
        'Attendance Monitoring',
        'Resume analytics',
        'Unlimited job posts',
        'Bulk actions',
      ],
      cta: isPaidPremiumActive ? 'Current Plan' : isTrialActive ? 'Premium Active' : 'Get Started',
      trialNote:
        isPaidPremiumActive
          ? 'Premium subscription is currently active'
          : isTrialActive
            ? 'Trial access is already active on this account'
            : 'Requires immediate payment for the subscription billing cycle',
      isDisabled: isPremiumActive,
    },
  ]
})

const isFreeTrialCheckout = computed(() => selectedCheckoutPlanId.value === 'free-trial')

const currentCheckoutFlow = computed(() => {
  if (!isFreeTrialCheckout.value) {
    return {
      headerTitle: 'Premium Payment',
      headerDescription: 'Complete the first billing payment now to activate your premium subscription immediately.',
      stepOneTitle: 'Billing Contact',
      stepOneDescription: 'Enter the main billing contact details before continuing to payment for the premium subscription.',
      stepTwoTitle: 'Choose Payment Method',
      stepTwoDescription: 'Select the payment option you want to use for the immediate premium subscription charge.',
      gcashTitle: 'Ready for Payment',
      gcashDescription: 'Complete the sample GCash payment in the new tab to activate your premium subscription immediately.',
      gcashStatusTitle: 'GCash payment tab',
      gcashStatusWaiting: 'Waiting to reopen payment tab',
      gcashStatusOpened: 'Opened in a new tab',
      gcashStatusHelp: 'Return here after completing the payment in the sample payment page.',
      cardTitle: 'Confirm Payment',
      cardDescription: 'Review your selected payment method and confirm the immediate payment for the premium subscription.',
      cardStatusTitle: 'Selected Payment Method',
      cardStatusHelp: 'The first billing cycle will be charged now.',
      processingText: 'Processing your premium subscription payment. Please wait a moment.',
      reopenAction: 'Open Payment Tab Again',
      confirmAction: 'Pay Now',
      modalTitle: 'Proceed to payment?',
      modalDescription: 'Continue to payment and pay now to activate your premium subscription.',
      modalNote: 'Your selected method will be charged immediately for the first billing cycle.',
      successTitle: 'Premium Subscription Activated',
      successDescription: 'Your premium subscription is active now and the first billing payment has been completed.',
      successStatusTitle: 'Payment received successfully',
      successStatusDescription: 'Your business account now has premium subscription access.',
      summaryNotePending: 'Your premium subscription payment is ready.',
      summaryNoteSuccess: 'Premium subscription activated successfully.',
      summaryItemTitle: 'Premium Subscription',
      summaryItemDescription: 'Immediate access to premium employer tools',
      subtotal: PREMIUM_SUBSCRIPTION_AMOUNT,
      discount: '',
      vat: 'PHP 0.00',
      total: PREMIUM_SUBSCRIPTION_AMOUNT,
      summaryMetaLabel: 'Charged today',
      summaryMetaValue: PREMIUM_SUBSCRIPTION_AMOUNT,
      popupBadge: 'Immediate payment',
      popupTitle: 'GCash payment page',
      popupDescription: 'This is a sample payment screen. Click the button below to simulate paying for the premium subscription now.',
      popupAction: 'I already paid',
      popupAmount: PREMIUM_SUBSCRIPTION_AMOUNT,
      historyPlan: 'Premium Subscription',
      historyAmount: PREMIUM_SUBSCRIPTION_AMOUNT,
      historyStatus: 'Completed',
      historyBillingNote: 'Immediate subscription payment completed.',
    }
  }

  return {
    headerTitle: 'Billing Setup',
    headerDescription: 'Save a payment method for automatic billing after your 30-day premium free trial.',
    stepOneTitle: 'Billing Contact',
    stepOneDescription: 'Enter the main billing contact details before continuing to the payment method setup for your free trial.',
    stepTwoTitle: 'Choose Billing Method',
    stepTwoDescription: 'Choose the payment method that will be used automatically after the 30-day premium trial.',
    gcashTitle: 'Ready for Billing Authorization',
    gcashDescription: 'Open the sample GCash tab to authorize automatic billing for after your 30-day trial. No charge is collected today.',
    gcashStatusTitle: 'GCash authorization tab',
    gcashStatusWaiting: 'Waiting to reopen authorization tab',
    gcashStatusOpened: 'Opened in a new tab',
    gcashStatusHelp: 'Return here after authorizing the billing setup in the sample payment page.',
    cardTitle: 'Confirm Billing Setup',
    cardDescription: 'Review your selected payment method and confirm the saved billing setup for automatic renewal after the trial.',
    cardStatusTitle: 'Selected Billing Method',
    cardStatusHelp: 'No charge will be made today.',
    processingText: 'Saving your billing setup. Please wait a moment.',
    reopenAction: 'Open Authorization Tab Again',
    confirmAction: 'Confirm Billing Setup',
    modalTitle: 'Start free trial setup?',
    modalDescription: 'Continue and save a billing method for automatic billing after your 30-day premium trial.',
    modalNote: 'No charge today. Billing starts automatically after the 30-day trial unless cancelled.',
    successTitle: 'Free Trial Activated',
    successDescription: 'Your premium free trial is active for 30 days. The selected billing method will be used automatically after the trial unless cancelled.',
    successStatusTitle: 'Billing method saved successfully',
    successStatusDescription: 'Your business account now has premium trial access.',
    summaryNotePending: 'Your premium free trial setup is ready.',
    summaryNoteSuccess: 'Free trial activated successfully.',
    summaryItemTitle: 'Premium Plan Free Trial',
    summaryItemDescription: '30-day access with billing starting after the trial',
    subtotal: PREMIUM_SUBSCRIPTION_AMOUNT,
    discount: `- ${PREMIUM_SUBSCRIPTION_AMOUNT}`,
    vat: 'PHP 0.00',
    total: 'PHP 0.00',
    summaryMetaLabel: 'Automatic billing starts',
    summaryMetaValue: 'After 30 days',
    popupBadge: 'Billing authorization',
    popupTitle: 'GCash billing setup',
    popupDescription: 'This sample screen lets you authorize automatic billing after the 30-day premium trial. No payment is collected today.',
    popupAction: 'Authorize Automatic Billing',
    popupAmount: 'PHP 0.00 today',
    historyPlan: 'Premium Free Trial',
    historyAmount: 'PHP 0.00',
    historyStatus: 'Trial Active',
    historyBillingNote: 'Automatic billing starts after the 30-day trial.',
  }
})

const paymentMethods = [
  {
    id: 'gcash',
    title: 'GCash',
    copy: 'Pay through your GCash wallet for a faster checkout.',
    image: gcashPaymentLogo,
    badge: 'E-Wallet',
    accent: 'gcash',
    meta: 'Instant wallet payment',
  },
  {
    id: 'card',
    title: 'Credit Card',
    copy: 'Use Visa, Mastercard, or other supported cards.',
    image: masterCardLogo,
    badge: 'Card Payment',
    accent: 'card',
    meta: 'Visa, Mastercard accepted',
  },
]

const generateOrderReceiptCode = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let suffix = ''

  for (let index = 0; index < 8; index += 1) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length))
  }

  return `#TPS${suffix}`
}

const orderReceiptCode = ref(generateOrderReceiptCode())
const orderReceiptDate = new Intl.DateTimeFormat('en-PH', {
  month: 'long',
  day: '2-digit',
  year: 'numeric',
}).format(new Date())

const formatSubscriptionDate = (value) => new Intl.DateTimeFormat('en-PH', {
  month: 'long',
  day: '2-digit',
  year: 'numeric',
}).format(value)

const formatPaymentHistoryDate = (value) => new Intl.DateTimeFormat('en-PH', {
  month: 'short',
  day: '2-digit',
  year: 'numeric',
}).format(value)

const formatPaymentHistoryTime = (value) => new Intl.DateTimeFormat('en-PH', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: true,
}).format(value)

const getBusinessAccountIdentity = (user = authUser.value) => {
  if (!user) return ''

  return [
    user.id,
    user.email,
    user.role,
  ]
    .map((value) => String(value || '').trim().toLowerCase())
    .filter(Boolean)
    .join('|')
}

const currentBusinessAccountIdentity = computed(() => getBusinessAccountIdentity())

const findLegacyBusinessStorageKey = (baseKey) => {
  if (typeof window === 'undefined' || !authUser.value) return ''

  const normalizedEmail = String(authUser.value.email || '').trim().toLowerCase()
  const normalizedRole = String(authUser.value.role || '').trim().toLowerCase()
  if (!normalizedEmail) return ''

  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index)
    if (!key || !key.startsWith(`${baseKey}:`)) continue

    const normalizedKey = key.toLowerCase()
    if (!normalizedKey.includes(normalizedEmail)) continue
    if (normalizedRole && !normalizedKey.includes(normalizedRole)) continue
    return key
  }

  return ''
}

const isPaymentHistoryOwnedByCurrentBusiness = (entry) => {
  const currentIdentity = currentBusinessAccountIdentity.value
  if (!currentIdentity) return false

  if (!entry?.accountIdentity) return true

  return entry.accountIdentity === currentIdentity
}

const readStoredPaymentHistory = () => {
  if (!authUser.value) return []

  try {
    const storageKey =
      getBusinessScopedStorageKey(BUSINESS_PAYMENT_HISTORY_STORAGE_KEY)
      || findLegacyBusinessStorageKey(BUSINESS_PAYMENT_HISTORY_STORAGE_KEY)
    const rawEntries = JSON.parse(localStorage.getItem(storageKey) || '[]')
    if (!Array.isArray(rawEntries)) return []
    const ownedEntries = rawEntries.filter((entry) => isPaymentHistoryOwnedByCurrentBusiness(entry))
    if (storageKey && storageKey !== getBusinessScopedStorageKey(BUSINESS_PAYMENT_HISTORY_STORAGE_KEY)) {
      paymentHistoryEntries.value = ownedEntries
      syncPaymentHistoryToStorage()
    }
    return ownedEntries
  } catch {
    return []
  }
}

const syncPaymentHistoryToStorage = () => {
  if (!authUser.value) return
  const ownedEntries = paymentHistoryEntries.value.filter((entry) => isPaymentHistoryOwnedByCurrentBusiness(entry))
  localStorage.setItem(getBusinessScopedStorageKey(BUSINESS_PAYMENT_HISTORY_STORAGE_KEY), JSON.stringify(ownedEntries))
}

const syncAdminPaymentHistory = (entry) => {
  try {
    const current = JSON.parse(localStorage.getItem(ADMIN_PAYMENT_HISTORY_STORAGE_KEY) || '[]')
    const nextEntries = Array.isArray(current) ? current : []
    if (!nextEntries.some((item) => item.id === entry.id)) {
      nextEntries.unshift({
        ...entry,
        buyer: authUser.value?.company_name || authUser.value?.name || 'Business Account',
        buyerEmail: authUser.value?.email || businessEmail.value,
        role: authUser.value?.role || 'employer',
      })
      localStorage.setItem(ADMIN_PAYMENT_HISTORY_STORAGE_KEY, JSON.stringify(nextEntries))
    }
  } catch {
    localStorage.setItem(ADMIN_PAYMENT_HISTORY_STORAGE_KEY, JSON.stringify([
      {
        ...entry,
        buyer: authUser.value?.company_name || authUser.value?.name || 'Business Account',
        buyerEmail: authUser.value?.email || businessEmail.value,
        role: authUser.value?.role || 'employer',
      },
    ]))
  }
}

const getBusinessScopedStorageKey = (baseKey) => {
  const identifier = currentBusinessAccountIdentity.value || 'anonymous-business'

  return `${baseKey}:${identifier}`
}

const getBusinessSubscriptionStorageKey = () => {
  return getBusinessScopedStorageKey(BUSINESS_SUBSCRIPTION_STATE_STORAGE_KEY)
}

const getBusinessProfileStorageKey = () => {
  return getBusinessScopedStorageKey(BUSINESS_PROFILE_STATE_STORAGE_KEY)
}

const persistBusinessSubscriptionState = () => {
  if (!authUser.value) return

  const payload = {
    activeSubscriptionPlan: activeSubscriptionPlan.value,
    activeSubscriptionMode: activeSubscriptionMode.value,
    activeSection: activeSection.value,
    subscriptionView: subscriptionView.value,
    premiumTrialStartedAt: premiumTrialStartedAt.value
      ? new Date(premiumTrialStartedAt.value).toISOString()
      : null,
    premiumPaidStartedAt: premiumPaidStartedAt.value
      ? new Date(premiumPaidStartedAt.value).toISOString()
      : null,
  }

  localStorage.setItem(getBusinessSubscriptionStorageKey(), JSON.stringify(payload))
}

const restoreBusinessSubscriptionState = () => {
  if (!authUser.value) return

  try {
    const storageKey = localStorage.getItem(getBusinessSubscriptionStorageKey())
      ? getBusinessSubscriptionStorageKey()
      : findLegacyBusinessStorageKey(BUSINESS_SUBSCRIPTION_STATE_STORAGE_KEY)
    const rawState = storageKey ? localStorage.getItem(storageKey) : null
    if (!rawState) return

    const parsedState = JSON.parse(rawState)
    const restoreWorkspaceView = (isPremium = false) => {
      const allowedSubscriptionViews = ['plans', 'history']
      const nextSubscriptionView = allowedSubscriptionViews.includes(parsedState?.subscriptionView)
        ? parsedState.subscriptionView
        : 'plans'

      if (isPremium && sidebarGroups.value.some((group) => group.items.some((item) => item.id === parsedState?.activeSection))) {
        activeSection.value = parsedState.activeSection
        const matchingGroup = sidebarGroups.value.find((group) => group.items.some((item) => item.id === parsedState?.activeSection))
        activeSidebarGroup.value = matchingGroup?.id || 'dashboard'
        subscriptionView.value = parsedState.activeSection === 'subscriptions' ? nextSubscriptionView : 'plans'
        return
      }

      activeSection.value = 'subscriptions'
      activeSidebarGroup.value = 'subscriptions'
      subscriptionView.value = nextSubscriptionView
    }
    const trialStartedAt = parsedState?.premiumTrialStartedAt ? new Date(parsedState.premiumTrialStartedAt) : null
    const paidStartedAt = parsedState?.premiumPaidStartedAt ? new Date(parsedState.premiumPaidStartedAt) : null
    const hasValidTrialDate = trialStartedAt instanceof Date && !Number.isNaN(trialStartedAt.getTime())
    const hasValidPaidDate = paidStartedAt instanceof Date && !Number.isNaN(paidStartedAt.getTime())

    if (parsedState?.activeSubscriptionPlan === 'premium') {
      if (parsedState?.activeSubscriptionMode === 'paid') {
        activeSubscriptionPlan.value = 'premium'
        activeSubscriptionMode.value = 'paid'
        premiumTrialStartedAt.value = null
        premiumPaidStartedAt.value = hasValidPaidDate ? paidStartedAt : new Date()
        restoreWorkspaceView(true)
        if (storageKey && storageKey !== getBusinessSubscriptionStorageKey()) {
          persistBusinessSubscriptionState()
        }
        return
      }

      if (hasValidTrialDate) {
        const trialEndDate = new Date(trialStartedAt)
        trialEndDate.setDate(trialEndDate.getDate() + 30)

        if (trialEndDate.getTime() > Date.now()) {
          activeSubscriptionPlan.value = 'premium'
          activeSubscriptionMode.value = 'trial'
          premiumTrialStartedAt.value = trialStartedAt
          premiumPaidStartedAt.value = null
          restoreWorkspaceView(true)
          if (storageKey && storageKey !== getBusinessSubscriptionStorageKey()) {
            persistBusinessSubscriptionState()
          }
          return
        }
      }
    }
  } catch {
    // Ignore broken stored state and fall back to defaults.
  }

  activeSubscriptionPlan.value = 'free'
  activeSubscriptionMode.value = 'none'
  premiumTrialStartedAt.value = null
  premiumPaidStartedAt.value = null
  activeSection.value = 'subscriptions'
  subscriptionView.value = 'plans'
  persistBusinessSubscriptionState()
}

const persistBusinessProfileState = () => {
  if (!authUser.value) return

  const payload = {
    company_name: authUser.value.company_name || '',
    business_contact_email: authUser.value.business_contact_email || '',
    company_category: authUser.value.company_category || '',
    company_location: authUser.value.company_location || '',
    name: authUser.value.name || '',
    business_avatar: authUser.value.business_avatar || '',
  }

  localStorage.setItem(getBusinessProfileStorageKey(), JSON.stringify(payload))
}

const restoreBusinessProfileState = () => {
  if (!authUser.value) return

  try {
    const storageKey = localStorage.getItem(getBusinessProfileStorageKey())
      ? getBusinessProfileStorageKey()
      : findLegacyBusinessStorageKey(BUSINESS_PROFILE_STATE_STORAGE_KEY)
    const rawState = storageKey ? localStorage.getItem(storageKey) : null
    if (!rawState) return

    const parsedState = JSON.parse(rawState)
    authUser.value = {
      ...authUser.value,
      company_name: parsedState?.company_name || authUser.value.company_name,
      business_contact_email:
        parsedState?.business_contact_email
        || authUser.value.business_contact_email
        || '',
      company_category: parsedState?.company_category || authUser.value.company_category,
      company_location: parsedState?.company_location || authUser.value.company_location,
      name: parsedState?.name || authUser.value.name,
      business_avatar: parsedState?.business_avatar || '',
    }
    localStorage.setItem('authUser', JSON.stringify(authUser.value))
    if (storageKey && storageKey !== getBusinessProfileStorageKey()) {
      persistBusinessProfileState()
    }
  } catch {
    // Ignore broken stored state and keep current auth user.
  }
}

const persistSeenPremiumNavItems = () => {
  if (!authUser.value) return
  localStorage.setItem(getBusinessScopedStorageKey(BUSINESS_PREMIUM_NAV_SEEN_STORAGE_KEY), JSON.stringify(seenPremiumNavItems.value))
}

const restoreSeenPremiumNavItems = () => {
  if (!authUser.value) return

  try {
    const storageKey = localStorage.getItem(getBusinessScopedStorageKey(BUSINESS_PREMIUM_NAV_SEEN_STORAGE_KEY))
      ? getBusinessScopedStorageKey(BUSINESS_PREMIUM_NAV_SEEN_STORAGE_KEY)
      : findLegacyBusinessStorageKey(BUSINESS_PREMIUM_NAV_SEEN_STORAGE_KEY)
    const rawItems = JSON.parse(localStorage.getItem(storageKey) || '[]')
    seenPremiumNavItems.value = Array.isArray(rawItems) ? rawItems : []
    if (storageKey && storageKey !== getBusinessScopedStorageKey(BUSINESS_PREMIUM_NAV_SEEN_STORAGE_KEY)) {
      persistSeenPremiumNavItems()
    }
  } catch {
    seenPremiumNavItems.value = []
  }
}

const premiumTrialEndDate = computed(() => {
  if (!premiumTrialStartedAt.value) return null

  const nextDate = new Date(premiumTrialStartedAt.value)
  nextDate.setDate(nextDate.getDate() + 30)
  return nextDate
})

const premiumPaidRenewalDate = computed(() => {
  if (!premiumPaidStartedAt.value) return null

  const nextDate = new Date(premiumPaidStartedAt.value)
  nextDate.setDate(nextDate.getDate() + 30)
  return nextDate
})

const premiumTrialStartedLabel = computed(() =>
  premiumTrialStartedAt.value ? formatSubscriptionDate(premiumTrialStartedAt.value) : '',
)

const premiumTrialEndLabel = computed(() =>
  premiumTrialEndDate.value ? formatSubscriptionDate(premiumTrialEndDate.value) : '',
)

const premiumPaidStartedLabel = computed(() =>
  premiumPaidStartedAt.value ? formatSubscriptionDate(premiumPaidStartedAt.value) : '',
)

const premiumPaidRenewalLabel = computed(() =>
  premiumPaidRenewalDate.value ? formatSubscriptionDate(premiumPaidRenewalDate.value) : '',
)

const activeSubscriptionOverview = computed(() => {
  if (activeSubscriptionMode.value === 'trial') {
    return {
      plan: 'Premium Free Trial',
      label: 'Automatic billing starts',
      value: premiumTrialEndLabel.value || 'After 30 days',
      copy:
        premiumTrialStartedLabel.value && premiumTrialEndLabel.value
          ? `Trial started ${premiumTrialStartedLabel.value}. Your selected payment method will be billed on ${premiumTrialEndLabel.value} unless cancelled.`
          : 'Your premium free trial is active and will move into automatic billing after 30 days unless cancelled.',
    }
  }

  if (activeSubscriptionMode.value === 'paid') {
    return {
      plan: 'Premium Subscription',
      label: 'Next billing statement',
      value: premiumPaidRenewalLabel.value || 'Monthly renewal active',
      copy:
        premiumPaidStartedLabel.value && premiumPaidRenewalLabel.value
          ? `Premium subscription paid on ${premiumPaidStartedLabel.value}. Your next billing date is ${premiumPaidRenewalLabel.value}.`
          : 'Your premium subscription is active and billing is already in progress.',
    }
  }

  return {
    plan: 'No active subscription yet',
    label: 'Subscriptions status',
    value: 'Waiting for activation',
    copy: 'Choose Free Trial to start premium first, or Premium Subscription to pay and activate it right away.',
  }
})

const firstPremiumSidebarGuideItemId = computed(() => {
  const matchingItem = premiumAssessmentItems.find((item) => !seenPremiumNavItems.value.includes(item.id))
  return matchingItem?.id || premiumAssessmentItems[0]?.id || ''
})

const premiumWelcomeGuideSteps = computed(() => [
  {
    id: 'welcome',
    badge: '',
    title: `Congratulations, ${businessName.value}!`,
    description:
      premiumWelcomeGuideMode.value === 'paid'
        ? 'Your premium account is now active and ready to use.'
        : 'Your premium access is now active and ready to use.',
    note:
      premiumWelcomeGuideMode.value === 'paid'
        ? 'You can start using your premium features right now.'
        : 'You can use it right now. Reminder: after 30 days, payment will be required to keep premium active.',
    actionLabel: 'Continue',
    target: '',
  },
  {
    id: 'job-post-unlimited',
    badge: 'Job Post upgrade',
    title: 'Unlimited job posts are now unlocked',
    description:
      'Your Job Post workspace is now on unlimited posting, so your team can publish as many openings as needed without the old cap.',
    note: 'This highlight is where your unlimited posting access now appears.',
    actionLabel: 'Show sidebar tools',
    target: 'job-post-unlimited',
  },
  {
    id: 'sidebar-new',
    badge: 'New premium tools',
    title: 'Watch for the red NEW tags in the sidebar',
    description:
      'These red tags point to the premium tools that just opened for your account, including templates, scheduling, and assessments.',
    note: 'Open any of these when you are ready to explore the new premium workspace.',
    actionLabel: 'Finish',
    target: 'sidebar-new',
  },
])

const currentPremiumWelcomeGuideStep = computed(() =>
  premiumWelcomeGuideSteps.value[premiumWelcomeGuideStep.value] || premiumWelcomeGuideSteps.value[0],
)

const clampValue = (value, min, max) => Math.min(Math.max(value, min), max)

const waitForInterface = (delay = 0) => new Promise((resolve) => {
  window.setTimeout(resolve, delay)
})

const resolveCurrentPremiumGuideTargetElement = () => {
  const target = currentPremiumWelcomeGuideStep.value?.target

  if (target === 'job-post-unlimited') return jobPostUnlimitedHighlightRef.value
  if (target === 'sidebar-new') return firstPremiumSidebarGuideItemId.value ? sidebarLinkRefs.value[firstPremiumSidebarGuideItemId.value] : null

  return null
}

const updatePremiumGuideLayout = () => {
  if (!isPremiumWelcomeGuideVisible.value) {
    premiumGuideTargetRect.value = null
    return
  }

  const targetElement = resolveCurrentPremiumGuideTargetElement()
  if (!targetElement) {
    premiumGuideTargetRect.value = null
    return
  }

  const rect = targetElement.getBoundingClientRect()
  premiumGuideTargetRect.value = {
    top: rect.top,
    left: rect.left,
    width: rect.width,
    height: rect.height,
    right: rect.right,
    bottom: rect.bottom,
  }
}

const premiumGuideSpotlightStyle = computed(() => {
  if (!premiumGuideTargetRect.value) return {}

  const padding = 10
  return {
    top: `${Math.max(12, premiumGuideTargetRect.value.top - padding)}px`,
    left: `${Math.max(12, premiumGuideTargetRect.value.left - padding)}px`,
    width: `${premiumGuideTargetRect.value.width + padding * 2}px`,
    height: `${premiumGuideTargetRect.value.height + padding * 2}px`,
  }
})

const premiumGuideCardStyle = computed(() => {
  if (typeof window === 'undefined') return {}

  const rect = premiumGuideTargetRect.value
  if (!rect) {
    return {
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)',
    }
  }

  const sidePadding = 16
  const cardWidth = Math.min(360, Math.max(280, window.innerWidth - sidePadding * 2))
  const estimatedCardHeight = 240
  const shouldPlaceBelow = rect.bottom + estimatedCardHeight + 24 <= window.innerHeight
  const top = shouldPlaceBelow
    ? rect.bottom + 18
    : Math.max(sidePadding, rect.top - estimatedCardHeight - 18)
  const left = clampValue(rect.left + rect.width / 2 - cardWidth / 2, sidePadding, Math.max(sidePadding, window.innerWidth - cardWidth - sidePadding))

  return {
    top: `${top}px`,
    left: `${left}px`,
    width: `${cardWidth}px`,
  }
})

const isPremiumGuideTarget = (target, id = '') => {
  if (!isPremiumWelcomeGuideVisible.value) return false
  if (currentPremiumWelcomeGuideStep.value?.target !== target) return false
  if (target === 'sidebar-new') return id === firstPremiumSidebarGuideItemId.value
  return true
}

const syncPremiumWelcomeGuideStep = async (step) => {
  premiumWelcomeGuideStep.value = step

  if (step === 0) {
    activeSection.value = 'subscriptions'
    subscriptionView.value = 'plans'
    await nextTick()
    premiumGuideTargetRect.value = null
    return
  }

  if (step === 1) {
    activeSection.value = 'job-post'
  }

  await nextTick()
  await waitForInterface(step === 1 ? 320 : 80)

  const targetElement = resolveCurrentPremiumGuideTargetElement()
  targetElement?.scrollIntoView?.({ behavior: 'smooth', block: 'center', inline: 'nearest' })
  await waitForInterface(targetElement ? 140 : 0)
  updatePremiumGuideLayout()
}

const openPremiumWelcomeGuide = async (mode = 'paid') => {
  premiumWelcomeGuideMode.value = mode
  isPremiumWelcomeGuideVisible.value = true
  await syncPremiumWelcomeGuideStep(0)
}

const closePremiumWelcomeGuide = () => {
  isPremiumWelcomeGuideVisible.value = false
  premiumGuideTargetRect.value = null
  pendingPremiumWelcomeGuideMode.value = ''
}

const advancePremiumWelcomeGuide = async () => {
  const nextStep = premiumWelcomeGuideStep.value + 1
  if (nextStep >= premiumWelcomeGuideSteps.value.length) {
    closePremiumWelcomeGuide()
    return
  }

  await syncPremiumWelcomeGuideStep(nextStep)
}

const showPendingPremiumWelcomeGuide = async () => {
  const mode = pendingPremiumWelcomeGuideMode.value
  if (!mode) return

  pendingPremiumWelcomeGuideMode.value = ''
  await openPremiumWelcomeGuide(mode)
}

const paymentStepRows = computed(() => [
  {
    step: 'Step 1',
    title: 'Contact',
    icon: 'bi bi-person-fill',
    status: paymentStep.value === 1 ? 'Current' : paymentStep.value > 1 ? 'Done' : 'Pending',
  },
  {
    step: 'Step 2',
    title: isFreeTrialCheckout.value ? 'Billing Method' : 'Payment Method',
    icon: 'bi bi-credit-card-fill',
    status: paymentStep.value === 2 ? 'Current' : paymentStep.value > 2 ? 'Done' : 'Pending',
  },
  {
    step: 'Step 3',
    title: isFreeTrialCheckout.value ? 'Authorize' : 'Payment',
    icon: 'bi bi-hourglass-split',
    status: paymentStep.value === 3 ? 'Current' : paymentStep.value > 3 ? 'Done' : 'Pending',
  },
  {
    step: 'Step 4',
    title: 'Finish',
    icon: 'bi bi-flag-fill',
    status: paymentStep.value === 4 ? 'Current' : 'Pending',
  },
])

const getCountryFlagClass = (countryCode) => `fi fi-${String(countryCode || '').toLowerCase()}`

const formatContactNumberDisplay = (value) => {
  const digits = String(value || '').replace(/[^\d]/g, '')
  if (!digits) return ''
  const parts = []
  const first = digits.slice(0, 3)
  const second = digits.slice(3, 6)
  const third = digits.slice(6, 10)
  const remainder = digits.slice(10)
  if (first) parts.push(first)
  if (second) parts.push(second)
  if (third) parts.push(third)
  if (remainder) parts.push(remainder)
  return parts.join(' ')
}

const getPaymentLocalContactDigits = (value = paymentForm.value.contactNumber) => {
  const raw = String(value || '').trim()
  const dial = String(selectedPaymentPhoneCountry.value?.dial || '')
  const withoutDial = dial && raw.startsWith(dial) ? raw.slice(dial.length) : raw
  const digitsOnly = withoutDial.replace(/[^\d]/g, '').slice(0, 10)
  return paymentContactCountryCode.value === 'PH' ? digitsOnly.replace(/^0+/, '') : digitsOnly
}

const closePaymentContactCountryDropdown = () => {
  isPaymentContactCountryDropdownOpen.value = false
}

const togglePaymentContactCountryDropdown = () => {
  isPaymentContactCountryDropdownOpen.value = !isPaymentContactCountryDropdownOpen.value
}

const selectPaymentContactCountryOption = (countryCode) => {
  const localDigits = getPaymentLocalContactDigits()
  paymentContactCountryCode.value = countryCode
  const nextCountry = PHONE_COUNTRIES.find((country) => country.code === countryCode) || PHONE_COUNTRIES[0]
  paymentForm.value.contactNumber = localDigits ? `${nextCountry.dial}${localDigits}` : ''
  closePaymentContactCountryDropdown()
}

const handlePaymentContactNumberChange = (event) => {
  const input = event?.target
  const digitsOnly = String(input?.value || '').replace(/[^\d]/g, '').slice(0, 10)
  const normalized = paymentContactCountryCode.value === 'PH' ? digitsOnly.replace(/^0+/, '') : digitsOnly
  const limited = normalized.slice(0, 10)
  paymentForm.value.contactNumber = limited ? `${selectedPaymentPhoneCountry.value.dial}${limited}` : ''
  if (input) input.value = formatContactNumberDisplay(limited)
}

const closeProfileMenu = (event) => {
  if (!event.target.closest('.business-navbar__account')) {
    isProfileMenuOpen.value = false
  }

  if (!event.target.closest('.business-payment__phone-country')) {
    closePaymentContactCountryDropdown()
  }
}

const confirmLogout = async () => {
  if (isLogoutSubmitting.value) return
  isLogoutSubmitting.value = true
  clearAuthSession()
  sessionStorage.setItem('showLoggedOutToast', '1')
  await router.push('/login')
}

const openLogoutConfirm = () => {
  isProfileMenuOpen.value = false
  isLogoutConfirmOpen.value = true
}

const closeLogoutConfirm = () => {
  if (isLogoutSubmitting.value) return
  isLogoutConfirmOpen.value = false
}

const openSupportPage = async (path) => {
  isProfileMenuOpen.value = false
  await router.push(path)
}

const openHelpCenterModal = () => {
  isProfileMenuOpen.value = false
  isHelpCenterModalOpen.value = true
}

const closeHelpCenterModal = () => {
  isHelpCenterModalOpen.value = false
}

const openPersonalization = () => {
  activeSection.value = 'subscriptions'
  subscriptionView.value = 'plans'
  isProfileMenuOpen.value = false
}

const openUpgradePlan = () => {
  activeSection.value = 'subscriptions'
  subscriptionView.value = 'plans'
  isProfileMenuOpen.value = false
}

const openProfileAvatarPicker = () => {
  profileAvatarInputRef.value?.click()
}

const clearProfileAvatarInput = () => {
  if (profileAvatarInputRef.value) profileAvatarInputRef.value.value = ''
}

const removeProfileAvatar = () => {
  profileForm.value.avatar = ''
  clearProfileAvatarInput()
}

const handleProfileAvatarChange = (event) => {
  const file = event?.target?.files?.[0]
  if (!file) return

  if (!file.type.startsWith('image/')) {
    showPaymentToast('Please upload a valid image file.', 'error')
    clearProfileAvatarInput()
    return
  }

  if (file.size > 4 * 1024 * 1024) {
    showPaymentToast('Image is too large. Please upload 4MB or smaller.', 'error')
    clearProfileAvatarInput()
    return
  }

  const reader = new FileReader()
  reader.onload = () => {
    profileForm.value.avatar = typeof reader.result === 'string' ? reader.result : ''
    showPaymentToast('Profile photo selected successfully.', 'success')
  }
  reader.onerror = () => {
    showPaymentToast('Unable to read that image. Please try another file.', 'error')
  }
  reader.readAsDataURL(file)
}

const saveBusinessProfile = () => {
  if (!authUser.value) return

  const nextUser = {
    ...authUser.value,
    company_name: profileForm.value.companyName.trim() || authUser.value.company_name || authUser.value.name,
    business_contact_email:
      profileForm.value.email.trim()
      || authUser.value.business_contact_email
      || authUser.value.email,
    company_category: profileForm.value.category.trim(),
    company_location: profileForm.value.location.trim(),
    name: profileForm.value.contactPerson.trim() || authUser.value.name,
    business_avatar: profileForm.value.avatar || '',
  }

  authUser.value = nextUser
  localStorage.setItem('authUser', JSON.stringify(nextUser))
  persistBusinessProfileState()
  showPaymentToast('Business profile updated successfully.', 'success')
}

const openSidebarGroup = (group) => {
  if (!group) return

  if (activeSubscriptionPlan.value !== 'premium' && group.id !== 'subscriptions') {
    activeSection.value = 'subscriptions'
    activeSidebarGroup.value = 'subscriptions'
    return
  }

  activeSidebarGroup.value = group.id
  activeSection.value = group.items?.[0]?.id || group.id

  if (group.id === 'assessment') {
    const nextSeenItems = premiumAssessmentItems
      .map((assessmentItem) => assessmentItem.id)
      .filter((assessmentId) => !seenPremiumNavItems.value.includes(assessmentId))
    if (nextSeenItems.length) {
      seenPremiumNavItems.value = [...seenPremiumNavItems.value, ...nextSeenItems]
      persistSeenPremiumNavItems()
    }
    return
  }
}

const handleSidebarSectionClick = (item) => {
  if (!item) return

  if (activeSubscriptionPlan.value !== 'premium' && item.id !== 'subscriptions') {
    activeSection.value = 'subscriptions'
    activeSidebarGroup.value = 'subscriptions'
    return
  }

  activeSection.value = item.id
  const matchingGroup = sidebarGroups.value.find((group) => group.items.some((groupItem) => groupItem.id === item.id))
  if (matchingGroup) activeSidebarGroup.value = matchingGroup.id

  if (item.isNew && !seenPremiumNavItems.value.includes(item.id)) {
    seenPremiumNavItems.value = [...seenPremiumNavItems.value, item.id]
    persistSeenPremiumNavItems()
  }
}

const handleSubscriptionPlanClick = (plan) => {
  if (plan?.isDisabled) return

  if (plan?.id === 'free-trial' || plan?.id === 'premium') {
    openTrialConfirmation(plan.id)
  }
}

const openTrialConfirmation = (planId = 'free-trial') => {
  selectedCheckoutPlanId.value = planId
  isTrialConfirmationOpen.value = true
}

const closeTrialConfirmation = () => {
  isTrialConfirmationOpen.value = false
}

const clearProceedToPaymentTimeout = () => {
  if (proceedToPaymentTimeoutId.value !== null) {
    clearTimeout(proceedToPaymentTimeoutId.value)
    proceedToPaymentTimeoutId.value = null
  }
}

const clearAdvancePaymentTimeout = () => {
  if (advancePaymentTimeoutId.value !== null) {
    clearTimeout(advancePaymentTimeoutId.value)
    advancePaymentTimeoutId.value = null
  }
}

const clearPaymentToastTimeout = () => {
  if (paymentToastTimeoutId.value !== null) {
    clearTimeout(paymentToastTimeoutId.value)
    paymentToastTimeoutId.value = null
  }
}

const getPaymentToastTitle = (message, tone = 'error') => {
  if (tone === 'success') return 'Success'

  const normalizedMessage = String(message || '').trim().toLowerCase()
  if (normalizedMessage.includes('contact number')) return 'Contact number required'
  if (normalizedMessage.includes('full name')) return 'Full name required'
  if (normalizedMessage.includes('business email')) return 'Business email required'
  if (normalizedMessage.includes('please complete')) return 'Missing information'
  return 'Error'
}

const closePaymentToast = () => {
  clearPaymentToastTimeout()
  paymentToast.value.visible = false
}

const showPaymentToast = (message, tone = 'error') => {
  clearPaymentToastTimeout()
  paymentToast.value = {
    visible: true,
    title: getPaymentToastTitle(message, tone),
    message,
    tone,
  }

  paymentToastTimeoutId.value = setTimeout(() => {
    paymentToast.value.visible = false
    paymentToastTimeoutId.value = null
  }, 2600)
}

const validatePaymentStepOne = () => {
  const missingFields = []

  if (!paymentForm.value.fullName.trim()) missingFields.push('full name')
  if (!paymentForm.value.businessEmail.trim()) missingFields.push('business email')

  const contactDigits = getPaymentLocalContactDigits()
  if (!contactDigits) {
    missingFields.push('contact number')
  } else if (contactDigits.length < 10) {
    showPaymentToast('Contact number must be exactly 10 digits.', 'error')
    return false
  }

  if (missingFields.length) {
    showPaymentToast(`Please complete your ${missingFields.join(', ')}.`, 'error')
    return false
  }

  return true
}

let mockPaymentWindow = null
let paymentSuccessRedirectTimeoutId = null
let paymentSuccessRedirectIntervalId = null

const clearPaymentSuccessRedirect = () => {
  if (paymentSuccessRedirectTimeoutId !== null) {
    clearTimeout(paymentSuccessRedirectTimeoutId)
    paymentSuccessRedirectTimeoutId = null
  }

  if (paymentSuccessRedirectIntervalId !== null) {
    clearInterval(paymentSuccessRedirectIntervalId)
    paymentSuccessRedirectIntervalId = null
  }
}

const startPaymentSuccessRedirect = () => {
  clearPaymentSuccessRedirect()
  paymentSuccessRedirectSeconds.value = 5

  paymentSuccessRedirectIntervalId = setInterval(() => {
    if (paymentSuccessRedirectSeconds.value > 1) {
      paymentSuccessRedirectSeconds.value -= 1
    }
  }, 1000)

  paymentSuccessRedirectTimeoutId = setTimeout(() => {
    clearPaymentSuccessRedirect()
    goBackToPlans()
  }, 5000)
}

const activatePremiumPlan = () => {
  const activatedAt = new Date()
  activeSubscriptionPlan.value = 'premium'
  activeSubscriptionMode.value = selectedCheckoutPlanId.value === 'premium' ? 'paid' : 'trial'
  premiumTrialStartedAt.value = selectedCheckoutPlanId.value === 'free-trial' ? activatedAt : null
  premiumPaidStartedAt.value = selectedCheckoutPlanId.value === 'premium' ? activatedAt : null
  seenPremiumNavItems.value = []
  persistBusinessSubscriptionState()
  persistSeenPremiumNavItems()
  pendingPremiumWelcomeGuideMode.value = selectedCheckoutPlanId.value === 'premium' ? 'paid' : 'trial'

  const alreadyLogged = paymentHistoryEntries.value.some((entry) => entry.id === orderReceiptCode.value)
  if (!alreadyLogged) {
    const historyEntry = {
      id: orderReceiptCode.value,
      plan: currentCheckoutFlow.value.historyPlan,
      amount: currentCheckoutFlow.value.historyAmount,
      method: selectedPaymentMethod.value === 'gcash' ? 'GCash' : 'Credit Card',
      status: currentCheckoutFlow.value.historyStatus,
      date: formatPaymentHistoryDate(activatedAt),
      time: formatPaymentHistoryTime(activatedAt),
      receiptCode: orderReceiptCode.value,
      billingNote: currentCheckoutFlow.value.historyBillingNote,
      accountIdentity: currentBusinessAccountIdentity.value,
      ownerEmail: authUser.value?.email || '',
      ownerName: authUser.value?.company_name || authUser.value?.name || 'Business Account',
    }

    paymentHistoryEntries.value.unshift(historyEntry)
    syncPaymentHistoryToStorage()
    syncAdminPaymentHistory(historyEntry)
  }
}

const openPaymentHistory = () => {
  subscriptionView.value = 'history'
}

const openReceiptPreview = (entry) => {
  const receiptWindow = window.open('', '_blank', 'noopener=false,noreferrer=false')
  if (!receiptWindow) {
    showPaymentToast('Unable to open the receipt preview. Please allow pop-ups and try again.', 'error')
    return
  }

  receiptWindow.document.open()
  receiptWindow.document.write(`<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Receipt ${entry.receiptCode}</title>
    <style>
      body {
        margin: 0;
        padding: 32px;
        font-family: "Segoe UI", Arial, sans-serif;
        background: #f6fbf7;
        color: #173927;
      }
      .receipt-card {
        width: min(100%, 520px);
        margin: 0 auto;
        padding: 28px;
        border-radius: 24px;
        background: #ffffff;
        border: 1px solid #d8e6dd;
        box-shadow: 0 22px 48px rgba(23, 57, 39, 0.12);
      }
      h1 {
        margin: 0 0 6px;
        font-size: 28px;
      }
      p {
        margin: 0 0 20px;
        color: #607167;
      }
      .receipt-row {
        display: flex;
        justify-content: space-between;
        gap: 16px;
        padding: 12px 0;
        border-bottom: 1px solid #edf3ef;
      }
      .receipt-row:last-child {
        border-bottom: 0;
      }
      .receipt-row span {
        color: #607167;
      }
      .receipt-row strong {
        color: #173927;
      }
    </style>
  </head>
  <body>
    <div class="receipt-card">
      <h1>Payment Receipt</h1>
      <p>Subscription transaction details</p>
      <div class="receipt-row"><span>Transaction ID</span><strong>${entry.id}</strong></div>
      <div class="receipt-row"><span>Plan</span><strong>${entry.plan}</strong></div>
      <div class="receipt-row"><span>Amount</span><strong>${entry.amount}</strong></div>
      <div class="receipt-row"><span>Method</span><strong>${entry.method}</strong></div>
      <div class="receipt-row"><span>Status</span><strong>${entry.status}</strong></div>
      ${entry.billingNote ? `<div class="receipt-row"><span>Billing</span><strong>${entry.billingNote}</strong></div>` : ''}
      <div class="receipt-row"><span>Date</span><strong>${entry.date} ${entry.time}</strong></div>
      <div class="receipt-row"><span>Receipt</span><strong>${entry.receiptCode}</strong></div>
    </div>
  </body>
</html>`)
  receiptWindow.document.close()
}

const buildMockPaymentHtml = () => `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Test Mode Payment</title>
    <style>
      body {
        margin: 0;
        min-height: 100vh;
        display: grid;
        place-items: center;
        padding: 24px;
        font-family: "Segoe UI", Arial, sans-serif;
        background: linear-gradient(180deg, #f4fbf7 0%, #e7f3eb 100%);
        color: #173927;
      }
      .mock-shell {
        width: min(100%, 480px);
        padding: 28px;
        border-radius: 24px;
        border: 1px solid #d3e5d9;
        background: rgba(255, 255, 255, 0.96);
        box-shadow: 0 24px 60px rgba(23, 57, 39, 0.14);
      }
      .mock-badge {
        display: inline-flex;
        padding: 6px 12px;
        border-radius: 999px;
        background: #eff8f2;
        color: #2f8f5b;
        font-size: 12px;
        font-weight: 700;
        letter-spacing: 0.04em;
        text-transform: uppercase;
      }
      h1 {
        margin: 16px 0 8px;
        font-size: 28px;
      }
      p {
        margin: 0 0 14px;
        color: #607167;
        line-height: 1.6;
      }
      .mock-card {
        margin: 22px 0;
        padding: 18px;
        border-radius: 18px;
        background: #f8fbf9;
        border: 1px solid #dbe8df;
      }
      .mock-row {
        display: flex;
        justify-content: space-between;
        gap: 16px;
        margin-bottom: 10px;
        font-size: 14px;
      }
      .mock-row:last-child {
        margin-bottom: 0;
      }
      .mock-row span {
        color: #607167;
      }
      .mock-row strong {
        color: #173927;
      }
      .mock-button {
        width: 100%;
        min-height: 48px;
        border: 0;
        border-radius: 14px;
        background: linear-gradient(135deg, #2f8f5b 0%, #245d3e 100%);
        color: #fff;
        font-size: 15px;
        font-weight: 700;
        cursor: pointer;
      }
    </style>
  </head>
  <body>
    <main class="mock-shell">
      <span class="mock-badge">${currentCheckoutFlow.value.popupBadge}</span>
      <h1>${currentCheckoutFlow.value.popupTitle}</h1>
      <p>${currentCheckoutFlow.value.popupDescription}</p>
      <section class="mock-card">
        <div class="mock-row">
          <span>Receipt</span>
          <strong>${orderReceiptCode.value}</strong>
        </div>
        <div class="mock-row">
          <span>Payment method</span>
          <strong>GCash</strong>
        </div>
        <div class="mock-row">
          <span>${isFreeTrialCheckout.value ? 'Due today' : 'Total'}</span>
          <strong>${currentCheckoutFlow.value.popupAmount}</strong>
        </div>
      </section>
      <button class="mock-button" id="complete-payment">${currentCheckoutFlow.value.popupAction}</button>
    </main>
    <script>
      const completeButton = document.getElementById('complete-payment')
      completeButton?.addEventListener('click', () => {
        if (window.opener && !window.opener.closed) {
          window.opener.postMessage(
            {
              type: '${MOCK_PAYMENT_MESSAGE_TYPE}',
              receiptCode: '${orderReceiptCode.value}',
            },
            window.location.origin,
          )
        }
        window.close()
      })
    <\/script>
  </body>
</html>`

const openMockPaymentTab = () => {
  const paymentWindow = window.open('', '_blank', 'noopener=false,noreferrer=false')

  if (!paymentWindow) {
    showPaymentToast('Unable to open the payment tab. Please allow pop-ups and try again.', 'error')
    return false
  }

  mockPaymentWindow = paymentWindow
  paymentWindow.document.open()
  paymentWindow.document.write(buildMockPaymentHtml())
  paymentWindow.document.close()
  return true
}

const completePaymentFlow = async (useTestMode = false) => {
  if (useTestMode) isProcessingTestModePayment.value = true
  clearAdvancePaymentTimeout()
  isAdvancingPaymentStep.value = true
  await new Promise((resolve) => {
    advancePaymentTimeoutId.value = setTimeout(() => {
      advancePaymentTimeoutId.value = null
      resolve()
    }, useTestMode ? 1200 : 700)
  })
  isProcessingTestModePayment.value = false
  isAwaitingExternalPayment.value = false
  activatePremiumPlan()
  paymentStep.value = 4
  isAdvancingPaymentStep.value = false
}

const handleMockPaymentMessage = (event) => {
  if (event.origin !== window.location.origin) return
  if (event.data?.type !== MOCK_PAYMENT_MESSAGE_TYPE) return
  if (subscriptionView.value !== 'payment' || paymentStep.value !== 3 || selectedPaymentMethod.value !== 'gcash') return

  completePaymentFlow(false)
}

const handleBusinessSubscriptionStorageChange = (event) => {
  if (!authUser.value) return

  const subscriptionKey = getBusinessSubscriptionStorageKey()
  if (!event.key || event.key === subscriptionKey) {
    restoreBusinessSubscriptionState()
  }

  if (!event.key || event.key === ADMIN_PLAN_CATALOG_STORAGE_KEY) {
    restoreAdminPlanCatalog()
  }
}

const resetPaymentLoadingState = () => {
  clearProceedToPaymentTimeout()
  clearAdvancePaymentTimeout()
  clearPaymentSuccessRedirect()
  isProceedingToPayment.value = false
  isAdvancingPaymentStep.value = false
  isProcessingTestModePayment.value = false
  isAwaitingExternalPayment.value = false
  paymentSuccessRedirectSeconds.value = 5
}

const proceedToPayment = async () => {
  isTrialConfirmationOpen.value = false
  clearProceedToPaymentTimeout()
  isProceedingToPayment.value = true
  await new Promise((resolve) => {
    proceedToPaymentTimeoutId.value = setTimeout(() => {
      proceedToPaymentTimeoutId.value = null
      resolve()
    }, 900)
  })
  activeSection.value = 'subscriptions'
  subscriptionView.value = 'payment'
  paymentStep.value = 1
  selectedPaymentMethod.value = 'gcash'
  orderReceiptCode.value = generateOrderReceiptCode()
  paymentContactCountryCode.value = 'PH'
  paymentForm.value = {
    fullName: '',
    businessEmail: businessEmail.value,
    contactNumber: '',
  }
  isProceedingToPayment.value = false
}

const goBackToPlans = () => {
  resetPaymentLoadingState()
  closePaymentContactCountryDropdown()
  activeSection.value = 'subscriptions'
  paymentStep.value = 1
  subscriptionView.value = 'plans'
  void showPendingPremiumWelcomeGuide()
}

const openCancelPaymentModal = () => {
  isCancelPaymentModalOpen.value = true
}

const closeCancelPaymentModal = () => {
  isCancelPaymentModalOpen.value = false
}

const confirmCancelPayment = () => {
  resetPaymentLoadingState()
  closePaymentContactCountryDropdown()
  isCancelPaymentModalOpen.value = false
  subscriptionView.value = 'plans'
  paymentStep.value = 1
}

const goToPaymentStep = (step) => {
  isProcessingTestModePayment.value = false
  isAwaitingExternalPayment.value = false
  paymentStep.value = step
}

const goToPaymentStepWithLoading = async (step, options = {}) => {
  clearAdvancePaymentTimeout()
  isProcessingTestModePayment.value = false
  isAwaitingExternalPayment.value = false
  isAdvancingPaymentStep.value = true
  await new Promise((resolve) => {
    advancePaymentTimeoutId.value = setTimeout(() => {
      advancePaymentTimeoutId.value = null
      resolve()
    }, 700)
  })
  paymentStep.value = step
  isAdvancingPaymentStep.value = false

  if (step === 3 && selectedPaymentMethod.value === 'gcash' && !options.skipExternalTab) {
    isAwaitingExternalPayment.value = true
    openMockPaymentTab()
  }
}

const goToPaymentConfirmationStep = async () => {
  if (selectedPaymentMethod.value === 'gcash') {
    const opened = openMockPaymentTab()
    if (!opened) return
    isAwaitingExternalPayment.value = true
    await goToPaymentStepWithLoading(3, { skipExternalTab: true })
    return
  }

  await goToPaymentStepWithLoading(3)
}

const markPaymentConfirmed = async () => {
  await completePaymentFlow(true)
}

const ensureEmployerAccess = async () => {
  const user = getStoredAuthUser()

  if (!user || user.role !== 'employer') {
    router.replace('/login')
    return
  }

  authUser.value = user

  try {
    const status = await getAccountApprovalStatus(user.email)
    if (!status || status.status !== 'approved') {
      clearAuthSession()
      await router.replace('/login')
    }
  } catch {
    clearAuthSession()
    await router.replace('/login')
  }
}

onMounted(async () => {
  await ensureEmployerAccess()
  restoreAdminPlanCatalog()
  restoreBusinessProfileState()
  syncProfileFormFromAuthUser()
  restoreBusinessSubscriptionState()
  restoreSeenPremiumNavItems()
  paymentHistoryEntries.value = readStoredPaymentHistory()
  document.addEventListener('click', closeProfileMenu)
  window.addEventListener('message', handleMockPaymentMessage)
  window.addEventListener('storage', handleBusinessSubscriptionStorageChange)
  window.addEventListener('resize', updatePremiumGuideLayout)
  window.addEventListener('scroll', updatePremiumGuideLayout, true)
})

watch(authUser, () => {
  syncProfileFormFromAuthUser()
})

watch(paymentStep, (step) => {
  if (step === 4) {
    startPaymentSuccessRedirect()
    return
  }

  clearPaymentSuccessRedirect()
  paymentSuccessRedirectSeconds.value = 5
})

watch(activeSubscriptionPlan, (plan) => {
  if (plan !== 'premium' && activeSection.value !== 'subscriptions') {
    activeSection.value = 'subscriptions'
  }
})

watch(
  [activeSubscriptionPlan, availablePremiumSectionIds],
  ([plan, sectionIds]) => {
    if (plan !== 'premium') return
    if (!sectionIds.length) {
      activeSection.value = 'subscriptions'
      return
    }

    if (!sectionIds.includes(activeSection.value)) {
      activeSection.value = sectionIds[0]
      activeSidebarGroup.value = premiumSidebarGroups.value[0]?.id || 'dashboard'
    }
  },
  { immediate: true },
)

watch(
  [activeSubscriptionPlan, activeSubscriptionMode, activeSection, subscriptionView, premiumTrialStartedAt, premiumPaidStartedAt],
  () => {
    persistBusinessSubscriptionState()
  },
)

onBeforeUnmount(() => {
  document.removeEventListener('click', closeProfileMenu)
  window.removeEventListener('message', handleMockPaymentMessage)
  window.removeEventListener('storage', handleBusinessSubscriptionStorageChange)
  window.removeEventListener('resize', updatePremiumGuideLayout)
  window.removeEventListener('scroll', updatePremiumGuideLayout, true)
  resetPaymentLoadingState()
  clearPaymentToastTimeout()
})
</script>

<template>
  <div class="business-workspace" :class="{ 'business-workspace--subscription-only': !showBusinessSidebar }">
    <Transition name="business-toast">
      <div
        v-if="paymentToast.visible"
        class="business-toast"
        :class="paymentToast.tone"
        role="status"
        aria-live="polite"
      >
        <div class="business-toast__icon" :class="paymentToast.tone" aria-hidden="true">
          <i
            :class="
              paymentToast.tone === 'error'
                ? 'bi bi-x-circle-fill'
                : paymentToast.tone === 'warning'
                  ? 'bi bi-exclamation-triangle-fill'
                  : 'bi bi-check-circle-fill'
            "
          />
        </div>
        <div class="business-toast__copy">
          <strong>{{ paymentToast.title }}</strong>
          <span>{{ paymentToast.message }}</span>
        </div>
        <button type="button" class="business-toast__close" aria-label="Close notification" @click="closePaymentToast">
          <i class="bi bi-x-lg" />
        </button>
      </div>
    </Transition>

    <Transition name="business-guide">
      <div v-if="isPremiumWelcomeGuideVisible" class="business-guide" aria-live="polite">
        <div class="business-guide__backdrop" />
        <div v-if="premiumGuideTargetRect" class="business-guide__spotlight" :style="premiumGuideSpotlightStyle" />
        <div
          class="business-guide__card"
          :class="{ 'business-guide__card--celebration': currentPremiumWelcomeGuideStep.id === 'welcome' }"
          :style="premiumGuideCardStyle"
          role="dialog"
          aria-modal="true"
          aria-labelledby="premium-guide-title"
        >
          <div v-if="currentPremiumWelcomeGuideStep.id === 'welcome'" class="business-guide__celebration" aria-hidden="true">
            <span class="business-guide__aura business-guide__aura--one" />
            <span class="business-guide__aura business-guide__aura--two" />
            <span class="business-guide__spark business-guide__spark--one" />
            <span class="business-guide__spark business-guide__spark--two" />
            <span class="business-guide__spark business-guide__spark--three" />
            <span
              v-for="piece in premiumCelebrationPieces"
              :key="piece"
              class="business-guide__confetti"
              :class="`business-guide__confetti--${piece}`"
            />
            <div class="business-guide__hero">
              <i class="bi bi-stars" />
            </div>
          </div>
          <span v-if="currentPremiumWelcomeGuideStep.badge" class="business-guide__badge">{{ currentPremiumWelcomeGuideStep.badge }}</span>
          <h2 id="premium-guide-title">{{ currentPremiumWelcomeGuideStep.title }}</h2>
          <p>{{ currentPremiumWelcomeGuideStep.description }}</p>
          <small>{{ currentPremiumWelcomeGuideStep.note }}</small>
          <div class="business-guide__actions" :class="{ 'business-guide__actions--single': currentPremiumWelcomeGuideStep.id === 'welcome' }">
            <button v-if="currentPremiumWelcomeGuideStep.id !== 'welcome'" type="button" class="business-guide__button business-guide__button--secondary" @click="closePremiumWelcomeGuide">
              Skip
            </button>
            <button type="button" class="business-guide__button business-guide__button--primary" @click="advancePremiumWelcomeGuide">
              {{ currentPremiumWelcomeGuideStep.actionLabel }}
            </button>
          </div>
        </div>
      </div>
    </Transition>

    <aside v-if="showBusinessSidebar" class="business-sidebar">
      <div class="business-sidebar__rail">
        <button type="button" class="business-sidebar__rail-logo" @click="activeSection = 'dashboard'">
          <img :src="pwdLogo" alt="PWD logo" class="business-sidebar__logo" />
        </button>

        <nav class="business-sidebar__rail-nav" aria-label="Business sidebar icons">
          <button
            v-for="group in sidebarGroups"
            :key="`rail-${group.id}`"
            type="button"
            class="business-sidebar__rail-link"
            :class="{ 'is-active': activeSidebarGroup === group.id }"
            :aria-label="group.label"
            :title="group.label"
            @click="openSidebarGroup(group)"
          >
            <i :class="group.icon" aria-hidden="true" />
          </button>
        </nav>

        <div class="business-sidebar__rail-footer">
          <button type="button" class="business-sidebar__rail-link" :class="{ 'is-active': activeSection === 'profile' }" aria-label="Edit Profile" title="Edit Profile" @click="activeSection = 'profile'">
            <i class="bi bi-person-circle" aria-hidden="true" />
          </button>
          <button type="button" class="business-sidebar__rail-link" :class="{ 'is-active': activeSection === 'subscriptions' }" aria-label="Settings" title="Settings" @click="activeSection = 'subscriptions'">
            <i class="bi bi-sliders" aria-hidden="true" />
          </button>
          <button type="button" class="business-sidebar__rail-link" :disabled="isLogoutSubmitting" aria-label="Log Out" title="Log Out" @click="openLogoutConfirm">
            <i class="bi bi-box-arrow-right" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div class="business-sidebar__panel">
        <div class="business-sidebar__brand">
          <p>Workspace</p>
          <strong>{{ currentSidebarGroup?.label || 'Business Workspace' }}</strong>
        </div>

        <nav class="business-sidebar__nav" aria-label="Business sidebar">
          <div v-for="item in currentSidebarItems" :key="item.id" class="business-sidebar__nav-item">
            <button
              :ref="(element) => setSidebarLinkRef(item.id, element)"
              type="button"
              class="business-sidebar__link"
              :class="{
                'is-active': activeSection === item.id,
                'business-guide-target': isPremiumGuideTarget('sidebar-new', item.id),
              }"
              @click="handleSidebarSectionClick(item)"
            >
              <span class="business-sidebar__link-label">{{ item.label }}</span>
              <span v-if="item.isNew" class="business-sidebar__new-tag">New</span>
            </button>
          </div>
        </nav>

        <div class="business-sidebar__footer">
          <button type="button" class="business-sidebar__footer-link" @click="activeSection = 'profile'">
            <span>Edit Profile</span>
          </button>
          <button type="button" class="business-sidebar__footer-link" @click="activeSection = 'subscriptions'">
            <span>Settings</span>
          </button>
          <button type="button" class="business-sidebar__footer-link" :disabled="isLogoutSubmitting" @click="openLogoutConfirm">
            <span>{{ isLogoutSubmitting ? 'Logging Out...' : 'Log Out' }}</span>
          </button>
        </div>
      </div>
    </aside>

    <section class="business-main">
      <header class="business-navbar">
        <div>
          <p class="business-navbar__eyebrow">Business Workspace</p>
          <h1>{{ currentSection.title }}</h1>
        </div>

        <div class="business-navbar__account">
          <button type="button" class="business-navbar__account-btn" @click="isProfileMenuOpen = !isProfileMenuOpen">
            <div class="business-navbar__avatar">
              <img v-if="businessAvatar" :src="businessAvatar" alt="Business avatar" class="business-navbar__avatar-image" />
              <template v-else>{{ businessInitials }}</template>
            </div>
            <div class="business-navbar__identity">
              <strong class="business-navbar__identity-name">
                <i class="bi bi-buildings" aria-hidden="true" />
                <span>{{ businessName }}</span>
              </strong>
              <span>{{ businessEmail }}</span>
            </div>
            <i class="bi bi-chevron-down" aria-hidden="true" />
          </button>

          <div v-if="isProfileMenuOpen" class="business-navbar__dropdown">
            <div class="business-navbar__dropdown-group">
              <button type="button" class="business-navbar__dropdown-link" @click="openPersonalization">
                <i class="bi bi-sliders2" aria-hidden="true" />
                <span>Personalization</span>
              </button>
            </div>
            <div class="business-navbar__dropdown-group">
              <button type="button" class="business-navbar__dropdown-link" @click="openHelpCenterModal">
                <i class="bi bi-life-preserver" aria-hidden="true" />
                <span>Help Center</span>
              </button>
              <button type="button" class="business-navbar__dropdown-link" @click="openSupportPage('/support/terms-of-use')">
                <i class="bi bi-file-earmark-text" aria-hidden="true" />
                <span>Terms & Policies</span>
              </button>
            </div>
            <div class="business-navbar__dropdown-group business-navbar__dropdown-group--actions">
              <button type="button" class="business-navbar__dropdown-link business-navbar__dropdown-link--accent" @click="openUpgradePlan">
                <i class="bi bi-stars" aria-hidden="true" />
                <span>Upgrade Plan</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <main class="business-content">
        <Transition name="business-trial-modal">
          <div v-if="isProceedingToPayment" class="business-loading-screen" aria-live="polite" aria-busy="true">
            <div class="business-loading-screen__content">
              <div class="business-loading-screen__dots">
                <span />
                <span />
                <span />
              </div>
              <p>Proceed to payment</p>
            </div>
          </div>
        </Transition>

        <Transition name="business-section" mode="out-in">
          <div
            :key="activeSection"
            class="business-content__panel"
            :class="{ 'business-content__panel--subscriptions': activeSection === 'subscriptions' }"
          >
            <section v-if="activeSection === 'dashboard'" class="business-dashboard-analytics">
              <article class="business-dashboard-analytics__hero">
                <div class="business-dashboard-analytics__hero-copy">
                  <p class="business-dashboard-analytics__eyebrow">{{ businessCategory }}</p>
                  <h2>{{ businessName }}</h2>
                  <p>{{ currentSection.description }}</p>
                </div>
              </article>

              <div class="business-dashboard-analytics__progress">
                <article v-for="item in dashboardProgressCards" :key="item.label" class="business-dashboard-analytics__progress-card">
                  <div class="business-dashboard-analytics__ring">
                    <span>{{ item.value }}</span>
                  </div>
                  <div>
                    <strong>{{ item.label }}</strong>
                    <p>{{ item.copy }}</p>
                  </div>
                </article>
              </div>

              <div class="business-dashboard-analytics__grid">
                <article class="business-dashboard-analytics__panel business-dashboard-analytics__panel--radar">
                  <div class="business-dashboard-analytics__panel-head">
                    <div>
                      <span>Team Balance</span>
                      <strong>Workload Radar</strong>
                    </div>
                  </div>
                  <div class="business-dashboard-analytics__radar">
                    <div class="business-dashboard-analytics__radar-shape business-dashboard-analytics__radar-shape--outer" />
                    <div class="business-dashboard-analytics__radar-shape business-dashboard-analytics__radar-shape--inner" />
                    <div class="business-dashboard-analytics__radar-core" />
                  </div>
                </article>

                <article class="business-dashboard-analytics__panel business-dashboard-analytics__panel--trend">
                  <div class="business-dashboard-analytics__panel-head">
                    <div>
                      <span>Performance Trend</span>
                      <strong>Hiring activity overview</strong>
                    </div>
                    <div class="business-dashboard-analytics__balance">
                      <small>Balance</small>
                      <strong>7,500 $</strong>
                    </div>
                  </div>
                  <div class="business-dashboard-analytics__line">
                    <div class="business-dashboard-analytics__line-grid" />
                    <svg viewBox="0 0 600 180" class="business-dashboard-analytics__line-svg" aria-hidden="true">
                      <path d="M0,110 C40,95 60,120 105,112 C150,104 160,72 205,78 C250,84 275,130 320,118 C365,106 382,52 430,58 C470,62 500,108 548,92 C573,85 590,75 600,82" />
                    </svg>
                    <svg viewBox="0 0 600 180" class="business-dashboard-analytics__line-svg business-dashboard-analytics__line-svg--secondary" aria-hidden="true">
                      <path d="M0,126 C42,138 68,100 112,108 C155,116 180,142 226,130 C270,118 297,90 344,96 C388,102 406,134 450,128 C490,122 520,86 562,89 C580,90 592,96 600,98" />
                    </svg>
                    <div class="business-dashboard-analytics__line-marker">
                      <span>Sep</span>
                      <strong>623</strong>
                    </div>
                  </div>
                  <div class="business-dashboard-analytics__months">
                    <span v-for="month in dashboardTrendMonths" :key="month">{{ month }}</span>
                  </div>
                </article>

                <article class="business-dashboard-analytics__panel business-dashboard-analytics__panel--bars">
                  <div class="business-dashboard-analytics__panel-head">
                    <div>
                      <span>Task Split</span>
                      <strong>Business progress</strong>
                    </div>
                  </div>
                  <div class="business-dashboard-analytics__bars">
                    <div v-for="item in dashboardBarSeries" :key="item.label" class="business-dashboard-analytics__bar-row">
                      <span>{{ item.label }}</span>
                      <div class="business-dashboard-analytics__bar-track">
                        <div class="business-dashboard-analytics__bar-fill" :style="{ width: item.width }" />
                      </div>
                      <strong>{{ item.value }}</strong>
                    </div>
                  </div>
                </article>

                <article class="business-dashboard-analytics__panel business-dashboard-analytics__panel--donut">
                  <div class="business-dashboard-analytics__panel-head">
                    <div>
                      <span>Distribution</span>
                      <strong>Workspace mix</strong>
                    </div>
                  </div>
                  <div class="business-dashboard-analytics__donut-wrap">
                    <div class="business-dashboard-analytics__donut">
                      <div class="business-dashboard-analytics__donut-center">
                        <span>Total</span>
                        <strong>5371</strong>
                      </div>
                    </div>
                    <div class="business-dashboard-analytics__legend">
                      <div v-for="item in dashboardDonutLegend" :key="item.label" class="business-dashboard-analytics__legend-item">
                        <span class="business-dashboard-analytics__legend-dot" :style="{ background: item.color }" />
                        <span>{{ item.label }}</span>
                        <strong>{{ item.value }}</strong>
                      </div>
                    </div>
                  </div>
                </article>
              </div>
            </section>

            <section
              v-if="activeSection === 'subscriptions' && subscriptionView === 'plans'"
              class="business-subscription-overview"
            >
              <div class="business-subscription-overview__copy">
                <strong>Active Subscription</strong>
                <span>Current Plan: {{ activeSubscriptionOverview.plan }}</span>
              </div>
              <div class="business-subscription-overview__billing">
                <small>{{ activeSubscriptionOverview.label }}</small>
                <strong>{{ activeSubscriptionOverview.value }}</strong>
                <span>{{ activeSubscriptionOverview.copy }}</span>
              </div>
            </section>

            <section v-if="activeSection === 'subscriptions'" class="business-pricing-header">
              <div>
                <h2>{{ subscriptionView === 'payment' ? currentCheckoutFlow.headerTitle : subscriptionView === 'history' ? 'Payment History' : 'Business Subscription' }}</h2>
                <p>
                  {{
                    subscriptionView === 'payment'
                      ? currentCheckoutFlow.headerDescription
                      : subscriptionView === 'history'
                        ? 'Track your subscription transactions and review receipt details.'
                        : 'Activate premium to unlock the full employer workspace and tools.'
                  }}
                </p>
              </div>
              <button
                v-if="subscriptionView !== 'payment'"
                type="button"
                class="business-pricing-header__action"
                @click="subscriptionView === 'history' ? goBackToPlans() : openPaymentHistory()"
              >
                {{ subscriptionView === 'history' ? 'Back to Subscription' : 'Payment history' }}
              </button>
            </section>

            <section v-else-if="activeSection === 'job-post'" class="business-job-post">
              <div class="business-job-post__lead">
                <div class="business-job-post__copy">
                  <p class="business-job-post__eyebrow">Hiring Workspace</p>
                  <h2>Manage your job posts from one place</h2>
                  <p>
                    Your job posting tools now stay cleaner and anchored to the left, so creating,
                    reviewing, and updating vacancies feels easier to scan.
                  </p>
                </div>
                <button type="button" class="business-job-post__button">Create Job Post</button>
              </div>

              <div class="business-job-post__highlights">
                <article
                  v-for="item in jobPostHighlights"
                  :key="item.label"
                  class="business-job-post__highlight"
                  :class="{ 'business-guide-target': isPremiumGuideTarget('job-post-unlimited') && item.value === 'Unlimited' }"
                  :ref="item.value === 'Unlimited' ? setJobPostUnlimitedHighlightRef : undefined"
                >
                  <span>{{ item.label }}</span>
                  <strong>{{ item.value }}</strong>
                </article>
              </div>

              <div class="business-job-post__grid">
                <article v-for="item in jobPostActions" :key="item.title" class="business-job-post__card">
                  <div class="business-job-post__card-icon">
                    <i :class="item.icon" aria-hidden="true" />
                  </div>
                  <div>
                    <strong>{{ item.title }}</strong>
                    <p>{{ item.copy }}</p>
                  </div>
                </article>

                <article class="business-job-post__card business-job-post__card--tips">
                  <div>
                    <p class="business-job-post__tips-label">Posting Notes</p>
                    <strong>Quick checklist before you publish</strong>
                  </div>
                  <ul class="business-job-post__tips-list">
                    <li v-for="item in jobPostChecklist" :key="item">{{ item }}</li>
                  </ul>
                </article>
              </div>
            </section>

            <section v-else-if="activeSection === 'user-management' || activeSection === 'create-employee'" class="business-applicants">
              <div class="business-applicants__lead">
                <div class="business-applicants__copy">
                  <p class="business-applicants__eyebrow">{{ activeSection === 'create-employee' ? 'Employee Setup' : 'Candidate Workspace' }}</p>
                  <h2>{{ activeSection === 'create-employee' ? 'Create employee records and keep team setup organized' : 'Review users faster and keep your shortlist organized' }}</h2>
                  <p>
                    {{
                      activeSection === 'create-employee'
                        ? 'Prepare employee details, assign workspace access, and keep your team list organized without leaving the business dashboard.'
                        : 'See incoming applicants, highlight strong matches, and track who is ready for the next hiring step without leaving the business dashboard.'
                    }}
                  </p>
                </div>
                <button type="button" class="business-applicants__button">{{ activeSection === 'create-employee' ? 'Create Employee Now' : 'Open Full User List' }}</button>
              </div>

              <div class="business-applicants__highlights">
                <article v-for="item in businessApplicantHighlights" :key="item.label" class="business-applicants__highlight">
                  <span>{{ item.label }}</span>
                  <strong>{{ item.value }}</strong>
                </article>
              </div>

              <div class="business-applicants__grid">
                <article class="business-applicants__panel">
                  <div class="business-applicants__panel-head">
                    <div>
                      <p class="business-applicants__panel-label">Recent Applicants</p>
                      <h3>Hiring pipeline overview</h3>
                    </div>
                    <span class="business-applicants__panel-chip">No applicants yet</span>
                  </div>

                  <div class="business-applicants__empty">
                    <div class="business-applicants__empty-icon">
                      <i class="bi bi-people" aria-hidden="true" />
                    </div>
                    <strong>No applicants yet</strong>
                    <p>Your applicant list will appear here once candidates start applying to your job posts.</p>
                  </div>
                </article>

                <article class="business-applicants__panel business-applicants__panel--aside">
                  <div class="business-applicants__panel-head">
                    <div>
                      <p class="business-applicants__panel-label">Next Steps</p>
                      <h3>Shortlist flow</h3>
                    </div>
                  </div>

                  <div class="business-applicants__steps">
                    <article>
                      <strong>1. Screen new entries</strong>
                      <p>Review the newest applicants first and flag the strongest profiles for follow-up.</p>
                    </article>
                    <article>
                      <strong>2. Keep shortlist clean</strong>
                      <p>Move good candidates forward quickly so your hiring queue stays organized.</p>
                    </article>
                    <article>
                      <strong>3. Prepare interviews</strong>
                      <p>Use the ready list to decide who should receive interview or assessment updates next.</p>
                    </article>
                  </div>
                </article>
              </div>
            </section>

            <section
              v-else-if="activeSection === 'permission-rules' || activeSection === 'role-access' || activeSection === 'attendance-monitoring' || activeSection === 'attendance-reports' || activeSection === 'assessment'"
              class="business-results"
            >
              <article v-for="item in currentSection.cards" :key="item.title" class="business-results__card">
                <h3>{{ item.title }}</h3>
                <p>{{ item.copy }}</p>
              </article>
            </section>

            <section v-else-if="activeSection === 'training-templates'" class="business-template-builder">
              <div class="business-template-builder__editor">
                <div class="business-template-builder__hero">
                  <div>
                    <p class="business-template-builder__eyebrow">Template Builder</p>
                    <h2>Build your training assessment like a form flow</h2>
                    <p>Arrange blocks on the left and watch the live preview update on the right, similar to a Google Form style setup.</p>
                  </div>
                  <button type="button" class="business-template-builder__publish">
                    Save Template
                  </button>
                </div>

                <article class="business-template-builder__card business-template-builder__card--header">
                  <label class="business-template-builder__field">
                    <span>Template Title</span>
                    <input v-model="trainingTemplateDraft.title" type="text" placeholder="Enter template title" />
                  </label>
                  <label class="business-template-builder__field">
                    <span>Description</span>
                    <textarea v-model="trainingTemplateDraft.description" rows="3" placeholder="Describe what this assessment is for" />
                  </label>
                </article>

                <article class="business-template-builder__card business-template-builder__toolbar">
                  <div class="business-template-builder__toolbar-copy">
                    <strong>Add Template Block</strong>
                    <span>Select a question type, then insert it into the assessment flow.</span>
                  </div>
                  <div class="business-template-builder__toolbar-actions">
                    <label class="business-template-builder__select-wrap">
                      <span>Question type</span>
                      <select v-model="selectedTrainingQuestionType">
                        <option v-for="type in trainingQuestionTypeOptions" :key="type.value" :value="type.value">
                          {{ type.label }}
                        </option>
                      </select>
                    </label>
                    <button type="button" class="business-template-builder__add" @click="addTrainingTemplateQuestion">
                      <i class="bi bi-plus-lg" aria-hidden="true" />
                      Add question
                    </button>
                  </div>
                </article>

                <TransitionGroup name="business-template-question" tag="div" class="business-template-builder__questions">
                  <article
                    v-for="(question, index) in trainingTemplateDraft.questions"
                    :key="question.id"
                    class="business-template-builder__card business-template-builder__question"
                  >
                    <div class="business-template-builder__question-top">
                      <div class="business-template-builder__question-meta">
                        <span class="business-template-builder__question-order">Question {{ index + 1 }}</span>
                        <span class="business-template-builder__question-type">
                          <i :class="resolveTrainingQuestionTypeMeta(question.type).icon" aria-hidden="true" />
                          {{ resolveTrainingQuestionTypeMeta(question.type).label }}
                        </span>
                      </div>
                      <button type="button" class="business-template-builder__remove" @click="removeTrainingTemplateQuestion(question.id)">
                        Remove
                      </button>
                    </div>

                    <label class="business-template-builder__field">
                      <span>Question</span>
                      <input v-model="question.label" type="text" placeholder="Enter question title" />
                    </label>

                    <label class="business-template-builder__field">
                      <span>Helper text</span>
                      <input v-model="question.helpText" type="text" placeholder="Optional helper copy" />
                    </label>

                    <div
                      v-if="question.type === 'multiple-choice' || question.type === 'checkboxes'"
                      class="business-template-builder__options"
                    >
                      <span>Answer options</span>
                      <div
                        v-for="(option, optionIndex) in question.options"
                        :key="`${question.id}-option-${optionIndex}`"
                        class="business-template-builder__option-row"
                      >
                        <i :class="question.type === 'multiple-choice' ? 'bi bi-circle' : 'bi bi-square'" aria-hidden="true" />
                        <input v-model="question.options[optionIndex]" type="text" :placeholder="`Option ${optionIndex + 1}`" />
                      </div>
                    </div>

                    <div v-else-if="question.type === 'rating'" class="business-template-builder__scale">
                      <span>Scale preview</span>
                      <div class="business-template-builder__scale-points">
                        <span v-for="point in question.options" :key="`${question.id}-${point}`">{{ point }}</span>
                      </div>
                    </div>

                    <label class="business-template-builder__toggle">
                      <input v-model="question.required" type="checkbox" />
                      <span>Required question</span>
                    </label>
                  </article>
                </TransitionGroup>
              </div>

              <aside class="business-template-preview">
                <div class="business-template-preview__shell">
                  <div class="business-template-preview__topbar">
                    <span class="business-template-preview__badge">Live Preview</span>
                    <strong>Test Assessment</strong>
                  </div>
                  <article class="business-template-preview__form">
                    <div class="business-template-preview__header">
                      <h3 :class="{ 'business-template-preview__placeholder': !trainingTemplateDraft.title }">
                        {{ trainingTemplateDraft.title || 'Untitled assessment' }}
                      </h3>
                      <p :class="{ 'business-template-preview__placeholder': !trainingTemplateDraft.description }">
                        {{ trainingTemplateDraft.description || 'Add a short description so applicants know what this assessment is for.' }}
                      </p>
                    </div>

                    <article
                      v-for="(question, index) in trainingTemplateDraft.questions"
                      :key="`${question.id}-preview`"
                      class="business-template-preview__question"
                    >
                      <div class="business-template-preview__question-head">
                        <span>Question {{ index + 1 }}</span>
                        <small v-if="question.required">Required</small>
                      </div>
                      <strong :class="{ 'business-template-preview__placeholder': !question.label }">
                        {{ question.label || 'Untitled question' }}
                      </strong>
                      <p
                        v-if="question.helpText || !['multiple-choice', 'checkboxes', 'rating'].includes(question.type)"
                        :class="{ 'business-template-preview__placeholder': !question.helpText }"
                      >
                        {{ question.helpText || 'Optional helper text appears here.' }}
                      </p>

                      <input
                        v-if="question.type === 'short-text'"
                        type="text"
                        placeholder="Short answer text"
                        readonly
                      />
                      <textarea
                        v-else-if="question.type === 'paragraph'"
                        rows="4"
                        placeholder="Long answer text"
                        readonly
                      />
                      <div
                        v-else-if="question.type === 'multiple-choice' || question.type === 'checkboxes'"
                        class="business-template-preview__choices"
                      >
                        <label
                          v-for="(option, optionIndex) in question.options"
                          :key="`${question.id}-choice-${optionIndex}`"
                          class="business-template-preview__choice"
                        >
                          <input :type="question.type === 'multiple-choice' ? 'radio' : 'checkbox'" :name="question.id" disabled />
                          <span :class="{ 'business-template-preview__placeholder': !option }">
                            {{ option || `Option ${optionIndex + 1}` }}
                          </span>
                        </label>
                      </div>
                      <div v-else-if="question.type === 'rating'" class="business-template-preview__rating">
                        <button v-for="point in question.options" :key="`${question.id}-rating-${point}`" type="button" disabled>
                          {{ point }}
                        </button>
                      </div>
                    </article>

                    <div class="business-template-preview__footer">
                      <button type="button" disabled>Submit Assessment</button>
                    </div>
                  </article>
                </div>
              </aside>
            </section>

            <section v-else-if="activeSection === 'profile'" class="business-profile">
              <div class="business-profile__header">
                <div>
                  <h2>Business Profile</h2>
                  <p>Manage the details shown for your business account and workspace identity.</p>
                </div>
                <div class="business-profile__badge">
                  <i class="bi bi-buildings" aria-hidden="true" />
                  <span>Business Account</span>
                </div>
              </div>

              <div class="business-profile__grid">
                <article class="business-profile__card">
                  <h3>Company Information</h3>
                  <div class="business-profile__avatar-section">
                    <div class="business-profile__avatar-shell">
                      <img
                        v-if="profileForm.avatar"
                        :src="profileForm.avatar"
                        alt="Business profile avatar"
                        class="business-profile__avatar-image"
                      />
                      <span v-else>{{ businessInitials }}</span>
                    </div>
                    <div class="business-profile__avatar-copy">
                      <strong>Profile Photo</strong>
                      <span>Upload your business image or logo to update the account avatar.</span>
                    </div>
                    <div class="business-profile__avatar-actions">
                      <input
                        ref="profileAvatarInputRef"
                        type="file"
                        accept="image/png,image/jpeg,image/jpg,image/webp"
                        class="business-profile__avatar-input"
                        @change="handleProfileAvatarChange"
                      />
                      <button type="button" class="business-profile__secondary" @click="openProfileAvatarPicker">Upload Image</button>
                      <button
                        v-if="profileForm.avatar"
                        type="button"
                        class="business-profile__secondary business-profile__secondary--danger"
                        @click="removeProfileAvatar"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                  <div class="business-profile__form">
                    <label class="business-profile__field">
                      <span>Company Name</span>
                      <input v-model="profileForm.companyName" type="text" placeholder="Enter company name" />
                    </label>
                    <label class="business-profile__field">
                      <span>Business Email</span>
                      <input v-model="profileForm.email" type="email" placeholder="Enter business email" />
                    </label>
                    <label class="business-profile__field">
                      <span>Category</span>
                      <input v-model="profileForm.category" type="text" placeholder="Enter business category" />
                    </label>
                    <label class="business-profile__field">
                      <span>Location</span>
                      <input v-model="profileForm.location" type="text" placeholder="Enter business location" />
                    </label>
                    <label class="business-profile__field business-profile__field--full">
                      <span>Contact Person</span>
                      <input v-model="profileForm.contactPerson" type="text" placeholder="Enter contact person name" />
                    </label>
                  </div>
                  <div class="business-profile__actions">
                    <button type="button" class="business-profile__secondary" @click="syncProfileFormFromAuthUser">Reset</button>
                    <button type="button" class="business-profile__primary" @click="saveBusinessProfile">Save Changes</button>
                  </div>
                </article>

                <aside class="business-profile__card business-profile__card--preview">
                  <h3>Profile Preview</h3>
                  <div class="business-profile__preview">
                    <div class="business-profile__preview-avatar">
                      <img
                        v-if="profileForm.avatar"
                        :src="profileForm.avatar"
                        alt="Business profile preview avatar"
                        class="business-profile__preview-avatar-image"
                      />
                      <template v-else>{{ businessInitials }}</template>
                    </div>
                    <strong>{{ profileForm.companyName || businessName }}</strong>
                    <span>{{ profileForm.email || businessEmail }}</span>
                  </div>
                  <div class="business-profile__meta">
                    <div class="business-profile__meta-row">
                      <span>Category</span>
                      <strong>{{ profileForm.category || businessCategory }}</strong>
                    </div>
                    <div class="business-profile__meta-row">
                      <span>Location</span>
                      <strong>{{ profileForm.location || businessLocation }}</strong>
                    </div>
                    <div class="business-profile__meta-row">
                      <span>Contact Person</span>
                      <strong>{{ profileForm.contactPerson || authUser?.name || 'Not set' }}</strong>
                    </div>
                  </div>
                </aside>
              </div>
            </section>

            <Transition name="business-payment" mode="out-in">
              <section
                v-if="activeSection === 'subscriptions' && subscriptionView === 'plans'"
                key="subscription-plans"
                class="business-pricing"
              >
                <article
                  v-for="plan in subscriptionPlans"
                  :key="plan.id"
                  class="business-pricing__card"
                  :class="`business-pricing__card--${plan.tone}`"
                >
                  <div class="business-pricing__top">
                    <div>
                      <h3>{{ plan.title }}</h3>
                      <p class="business-pricing__subtitle">{{ plan.subtitle }}</p>
                    </div>
                    <div v-if="plan.badge" class="business-pricing__pill">{{ plan.badge }}</div>
                  </div>

                  <ul class="business-pricing__features">
                    <li v-for="feature in plan.features" :key="feature">
                      <i class="bi bi-check2-circle" aria-hidden="true" />
                      <span>{{ feature }}</span>
                    </li>
                  </ul>

                  <div class="business-pricing__footer">
                    <button
                      type="button"
                      class="business-pricing__cta"
                      :disabled="plan.isDisabled"
                      @click="handleSubscriptionPlanClick(plan)"
                    >
                      {{ plan.cta }}
                    </button>
                    <p v-if="plan.trialNote" class="business-pricing__trial-note">{{ plan.trialNote }}</p>
                  </div>
                </article>
              </section>

              <section
                v-else-if="activeSection === 'subscriptions' && subscriptionView === 'payment'"
                key="subscription-payment"
                class="business-payment"
              >
                <div class="business-payment__main">
                  <div v-if="isAdvancingPaymentStep" class="business-payment__loading">
                    <div class="business-payment__loading-dots">
                      <span />
                      <span />
                      <span />
                    </div>
                  </div>

                  <div class="business-payment__steps">
                    <div
                      v-for="(row, index) in paymentStepRows"
                      :key="row.step"
                      class="business-payment__step"
                      :class="{
                        'is-current': paymentStep === index + 1,
                        'is-done': paymentStep > index + 1,
                      }"
                    >
                      <div class="business-payment__step-marker">
                        <i :class="row.icon" aria-hidden="true" />
                      </div>
                      <div class="business-payment__step-line" aria-hidden="true" />
                      <p>{{ row.title }}</p>
                    </div>
                  </div>

                  <div v-if="paymentStep === 1" class="business-payment__panel">
                    <h3>{{ currentCheckoutFlow.stepOneTitle }}</h3>
                    <p>{{ currentCheckoutFlow.stepOneDescription }}</p>
                    <div class="business-payment__form">
                      <label class="business-payment__field">
                        <span>Full Name</span>
                        <input v-model="paymentForm.fullName" type="text" placeholder="Enter full name" />
                      </label>
                      <label class="business-payment__field">
                        <span>Business Email</span>
                        <input v-model="paymentForm.businessEmail" type="email" placeholder="Enter business email" readonly />
                      </label>
                      <label class="business-payment__field">
                        <span>Contact Number</span>
                        <div class="business-payment__phone-wrap">
                          <div
                            ref="paymentContactCountryDropdownRef"
                            class="business-payment__phone-country"
                            :class="{ 'is-open': isPaymentContactCountryDropdownOpen }"
                          >
                            <button
                              type="button"
                              class="business-payment__phone-country-trigger"
                              aria-haspopup="listbox"
                              :aria-expanded="isPaymentContactCountryDropdownOpen ? 'true' : 'false'"
                              @click="togglePaymentContactCountryDropdown"
                            >
                              <span class="business-payment__phone-country-value">
                                <span :class="getCountryFlagClass(paymentContactCountryCode)" class="business-payment__country-flag" aria-hidden="true" />
                                <span>{{ selectedPaymentPhoneCountry.code }} {{ selectedPaymentPhoneCountry.dial }}</span>
                              </span>
                              <i class="bi bi-chevron-down" aria-hidden="true" />
                            </button>

                            <Transition name="business-payment-country">
                              <div
                                v-if="isPaymentContactCountryDropdownOpen"
                                class="business-payment__phone-country-menu"
                                role="listbox"
                                aria-label="Payment contact country"
                              >
                                <button
                                  v-for="country in PHONE_COUNTRIES"
                                  :key="country.code"
                                  type="button"
                                  class="business-payment__phone-country-option"
                                  :class="{ 'is-active': paymentContactCountryCode === country.code }"
                                  role="option"
                                  :aria-selected="paymentContactCountryCode === country.code ? 'true' : 'false'"
                                  @click="selectPaymentContactCountryOption(country.code)"
                                >
                                  <span class="business-payment__phone-country-value">
                                    <span :class="getCountryFlagClass(country.code)" class="business-payment__country-flag" aria-hidden="true" />
                                    <span>{{ country.code }} {{ country.dial }}</span>
                                  </span>
                                </button>
                              </div>
                            </Transition>
                          </div>

                          <input
                            type="text"
                            :value="formatContactNumberDisplay(getPaymentLocalContactDigits())"
                            placeholder="Enter contact number"
                            inputmode="tel"
                            maxlength="12"
                            @input="handlePaymentContactNumberChange"
                          />
                        </div>
                      </label>
                    </div>
                    <div class="business-payment__actions">
                      <button type="button" class="business-payment__secondary" @click="openCancelPaymentModal">Cancel</button>
                      <button
                        type="button"
                        class="business-payment__primary"
                        @click="validatePaymentStepOne() && goToPaymentStepWithLoading(2)"
                      >
                        Next Step
                      </button>
                    </div>
                  </div>

                  <div v-else-if="paymentStep === 2" class="business-payment__panel">
                    <h3>{{ currentCheckoutFlow.stepTwoTitle }}</h3>
                    <p>{{ currentCheckoutFlow.stepTwoDescription }}</p>
                    <div class="business-payment__methods">
                      <article
                        v-for="method in paymentMethods"
                        :key="method.id"
                        class="business-payment__method"
                        :class="[
                          `business-payment__method--${method.accent}`,
                          { 'is-selected': selectedPaymentMethod === method.id },
                        ]"
                        @click="selectedPaymentMethod = method.id"
                      >
                        <div class="business-payment__method-icon" aria-hidden="true">
                          <img :src="method.image" :alt="`${method.title} logo`" class="business-payment__method-image" />
                        </div>
                        <div class="business-payment__method-copy">
                          <span class="business-payment__method-badge">{{ method.badge }}</span>
                          <strong>{{ method.title }}</strong>
                          <p>{{ method.copy }}</p>
                          <small>{{ method.meta }}</small>
                        </div>
                        <span class="business-payment__radio" aria-hidden="true" />
                      </article>
                    </div>
                    <div class="business-payment__actions">
                      <button type="button" class="business-payment__secondary" @click="goToPaymentStep(1)">Previous</button>
                      <button type="button" class="business-payment__primary" @click="goToPaymentConfirmationStep">Next Step</button>
                    </div>
                  </div>

                  <div v-else-if="paymentStep === 3" class="business-payment__panel">
                    <template v-if="selectedPaymentMethod === 'gcash'">
                      <h3>{{ currentCheckoutFlow.gcashTitle }}</h3>
                      <p>{{ currentCheckoutFlow.gcashDescription }}</p>
                      <div class="business-payment__status-box">
                        <strong>{{ currentCheckoutFlow.gcashStatusTitle }}</strong>
                        <span>{{ isAwaitingExternalPayment ? currentCheckoutFlow.gcashStatusOpened : currentCheckoutFlow.gcashStatusWaiting }}</span>
                        <small>{{ currentCheckoutFlow.gcashStatusHelp }}</small>
                      </div>
                    </template>
                    <template v-else-if="!isProcessingTestModePayment">
                      <h3>{{ currentCheckoutFlow.cardTitle }}</h3>
                      <p>{{ currentCheckoutFlow.cardDescription }}</p>
                      <div class="business-payment__status-box">
                        <strong>{{ currentCheckoutFlow.cardStatusTitle }}</strong>
                        <span>{{ selectedPaymentMethod === 'gcash' ? 'GCash' : 'Credit Card' }}</span>
                        <small>{{ currentCheckoutFlow.cardStatusHelp }}</small>
                      </div>
                    </template>
                    <div v-else class="business-payment__test-mode">
                      <div class="business-payment__test-mode-spinner" aria-hidden="true" />
                      <strong>{{ isFreeTrialCheckout ? 'Billing setup in progress' : 'Payment in progress' }}</strong>
                      <p>{{ currentCheckoutFlow.processingText }}</p>
                    </div>
                    <div class="business-payment__actions">
                      <button
                        type="button"
                        class="business-payment__secondary"
                        :disabled="isProcessingTestModePayment || isAwaitingExternalPayment"
                        @click="goToPaymentStep(2)"
                      >
                        Previous
                      </button>
                      <button
                        v-if="selectedPaymentMethod === 'gcash'"
                        type="button"
                        class="business-payment__primary"
                        :disabled="isProcessingTestModePayment"
                        @click="openMockPaymentTab"
                      >
                        {{ currentCheckoutFlow.reopenAction }}
                      </button>
                      <button
                        v-else
                        type="button"
                        class="business-payment__primary"
                        :disabled="isProcessingTestModePayment"
                        @click="markPaymentConfirmed"
                      >
                        {{ isProcessingTestModePayment ? 'Processing...' : currentCheckoutFlow.confirmAction }}
                      </button>
                    </div>
                  </div>

                  <div v-else class="business-payment__panel business-payment__panel--success">
                    <div class="business-payment__success-icon" aria-hidden="true">
                      <i class="bi bi-check-circle-fill" />
                    </div>
                    <h3>{{ currentCheckoutFlow.successTitle }}</h3>
                    <p>{{ currentCheckoutFlow.successDescription }}</p>
                    <div class="business-payment__status-box business-payment__status-box--success">
                      <strong>{{ currentCheckoutFlow.successStatusTitle }}</strong>
                      <span>{{ currentCheckoutFlow.successStatusDescription }}</span>
                      <small>Redirecting to subscriptions in {{ paymentSuccessRedirectSeconds }} seconds.</small>
                    </div>
                    <div class="business-payment__success-meta">
                      <div class="business-payment__success-meta-item">
                        <span>Reference Number</span>
                        <strong>{{ orderReceiptCode }}</strong>
                      </div>
                      <div class="business-payment__success-meta-item">
                        <span>Date</span>
                        <strong>{{ orderReceiptDate }}</strong>
                      </div>
                    </div>
                    <div class="business-payment__actions business-payment__actions--center">
                      <button type="button" class="business-payment__primary" @click="goBackToPlans">Go to Subscriptions</button>
                    </div>
                  </div>
                </div>

                <aside class="business-payment__summary">
                  <h3>Order Summary</h3>
                  <p class="business-payment__summary-note">
                    {{ paymentStep >= 4 ? currentCheckoutFlow.summaryNoteSuccess : currentCheckoutFlow.summaryNotePending }}
                  </p>
                  <div class="business-payment__receipt">
                    <div class="business-payment__receipt-row">
                      <span>Receipt</span>
                      <strong>{{ orderReceiptCode }}</strong>
                    </div>
                    <div class="business-payment__receipt-row">
                      <span>Date</span>
                      <strong>{{ orderReceiptDate }}</strong>
                    </div>
                  </div>
                  <div class="business-payment__item">
                    <div class="business-payment__item-thumb">P</div>
                    <div class="business-payment__item-copy">
                      <strong>{{ currentCheckoutFlow.summaryItemTitle }}</strong>
                      <span>{{ currentCheckoutFlow.summaryItemDescription }}</span>
                      <small>Qty: 1</small>
                    </div>
                  </div>
                  <div class="business-payment__summary-row">
                    <span>Recipient</span>
                    <strong>PWD Employment Platform</strong>
                  </div>
                  <div class="business-payment__summary-row">
                    <span>Subtotal</span>
                    <strong>{{ currentCheckoutFlow.subtotal }}</strong>
                  </div>
                  <div v-if="currentCheckoutFlow.discount" class="business-payment__summary-row">
                    <span>New User Discount</span>
                    <strong>{{ currentCheckoutFlow.discount }}</strong>
                  </div>
                  <div class="business-payment__summary-row">
                    <span>VAT</span>
                    <strong>{{ currentCheckoutFlow.vat }}</strong>
                  </div>
                  <div class="business-payment__summary-row">
                    <span>{{ currentCheckoutFlow.summaryMetaLabel }}</span>
                    <strong>{{ currentCheckoutFlow.summaryMetaValue }}</strong>
                  </div>
                  <div class="business-payment__summary-row business-payment__summary-row--total">
                    <span>Total</span>
                    <strong>{{ currentCheckoutFlow.total }}</strong>
                  </div>
                </aside>
              </section>

              <section
                v-else-if="activeSection === 'subscriptions' && subscriptionView === 'history'"
                key="subscription-history"
                class="business-history"
              >
                <div v-if="paymentHistoryEntries.length" class="business-history__table-wrap">
                  <table class="business-history__table">
                    <thead>
                      <tr>
                        <th>Transaction ID</th>
                        <th>Plan</th>
                        <th>Amount</th>
                        <th>Method</th>
                        <th>Status</th>
                        <th>Date</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-for="entry in paymentHistoryEntries" :key="entry.id">
                        <td>
                          <strong>{{ entry.id }}</strong>
                        </td>
                        <td>{{ entry.plan }}</td>
                        <td class="business-history__amount">{{ entry.amount }}</td>
                        <td>
                          <span class="business-history__chip">{{ entry.method }}</span>
                        </td>
                        <td>
                          <span class="business-history__status">{{ entry.status }}</span>
                        </td>
                        <td>
                          <div class="business-history__date">
                            <strong>{{ entry.date }}</strong>
                            <span>{{ entry.time }}</span>
                          </div>
                        </td>
                        <td>
                          <button type="button" class="business-history__receipt" @click="openReceiptPreview(entry)">
                            Receipt
                            <i class="bi bi-chevron-right" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <div v-else class="business-history__empty">
                  <i class="bi bi-receipt-cutoff" aria-hidden="true" />
                  <strong>No payment history yet</strong>
                  <p>Your completed premium transactions will appear here once payment is finished.</p>
                </div>
              </section>
            </Transition>

            <section
              v-if="activeSection !== 'subscriptions' && activeSection !== 'job-post' && activeSection !== 'profile' && activeSection !== 'training-templates'"
              class="business-results"
            >
              <article v-for="item in currentSection.cards" :key="item.title" class="business-results__card">
                <strong>{{ item.title }}</strong>
                <p>{{ item.copy }}</p>
              </article>
            </section>
          </div>
        </Transition>
      </main>
    </section>

    <Transition name="business-trial-modal">
      <div v-if="isHelpCenterModalOpen" class="business-modal" @click.self="closeHelpCenterModal">
        <div class="business-modal__card business-help-modal" role="dialog" aria-modal="true" aria-labelledby="business-help-title">
          <div class="business-modal__copy">
            <h2 id="business-help-title">Help Center</h2>
            <p>Find quick support details for your business subscription and workspace tools.</p>
          </div>
          <div class="business-help-modal__grid">
            <article class="business-help-modal__item">
              <i class="bi bi-credit-card-2-front" aria-hidden="true" />
              <div>
                <strong>Billing Support</strong>
                <span>Questions about premium access, payment steps, and trial activation.</span>
              </div>
            </article>
            <article class="business-help-modal__item">
              <i class="bi bi-journal-check" aria-hidden="true" />
              <div>
                <strong>Templates & Tools</strong>
                <span>Help using Training Templates and Assessment Templates.</span>
              </div>
            </article>
            <article class="business-help-modal__item">
              <i class="bi bi-envelope-paper" aria-hidden="true" />
              <div>
                <strong>Contact</strong>
                <span>support@mathplatform.local</span>
              </div>
            </article>
            <article class="business-help-modal__item">
              <i class="bi bi-clock-history" aria-hidden="true" />
              <div>
                <strong>Support Hours</strong>
                <span>Monday to Friday, 8:00 AM to 5:00 PM</span>
              </div>
            </article>
          </div>
          <div class="business-modal__actions">
            <button
              type="button"
              class="business-modal__button business-modal__button--primary"
              @click="closeHelpCenterModal"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </Transition>

    <Transition name="business-trial-modal">
      <div v-if="isLogoutConfirmOpen" class="business-modal" @click.self="closeLogoutConfirm">
        <div class="business-modal__card" role="dialog" aria-modal="true" aria-labelledby="business-logout-title">
          <div class="business-modal__copy">
            <h2 id="business-logout-title">Are you sure you want to log out?</h2>
            <p>Your current session will be closed and you will return to the login page.</p>
          </div>
          <div class="business-modal__actions">
            <button
              type="button"
              class="business-modal__button business-modal__button--secondary"
              :disabled="isLogoutSubmitting"
              @click="closeLogoutConfirm"
            >
              No
            </button>
            <button
              type="button"
              class="business-modal__button business-modal__button--primary"
              :disabled="isLogoutSubmitting"
              @click="confirmLogout"
            >
              {{ isLogoutSubmitting ? 'Logging Out...' : 'Yes' }}
            </button>
          </div>
        </div>
      </div>
    </Transition>

    <Transition name="business-trial-modal">
      <div v-if="isTrialConfirmationOpen" class="business-modal" @click.self="closeTrialConfirmation">
        <div class="business-modal__card" role="dialog" aria-modal="true" aria-labelledby="business-trial-title">
          <div class="business-modal__copy">
            <h2 id="business-trial-title">{{ currentCheckoutFlow.modalTitle }}</h2>
            <p>{{ currentCheckoutFlow.modalDescription }}</p>
            <p class="business-modal__note">{{ currentCheckoutFlow.modalNote }}</p>
          </div>
          <div class="business-modal__actions">
            <button type="button" class="business-modal__button business-modal__button--secondary" @click="closeTrialConfirmation">
              Cancel
            </button>
            <button type="button" class="business-modal__button business-modal__button--primary" @click="proceedToPayment">
              Continue
            </button>
          </div>
        </div>
      </div>
    </Transition>

    <Transition name="business-trial-modal">
      <div v-if="isCancelPaymentModalOpen" class="business-modal" @click.self="closeCancelPaymentModal">
        <div class="business-modal__card" role="dialog" aria-modal="true" aria-labelledby="business-cancel-title">
          <div class="business-modal__copy">
            <h2 id="business-cancel-title">Cancel payment setup?</h2>
            <p>If you cancel now, your payment progress will be closed and you will return to the subscription plans.</p>
          </div>
          <div class="business-modal__actions">
            <button type="button" class="business-modal__button business-modal__button--secondary" @click="closeCancelPaymentModal">
              No
            </button>
            <button type="button" class="business-modal__button business-modal__button--primary" @click="confirmCancelPayment">
              Yes, Cancel
            </button>
          </div>
        </div>
      </div>
    </Transition>

  </div>
</template>

<style scoped>
.business-workspace {
  min-height: 100vh;
  display: grid;
  grid-template-columns: 292px minmax(0, 1fr);
  background: linear-gradient(180deg, #f4f8f4 0%, #fbfdfb 100%);
  color: #1d3025;
}

.business-workspace--subscription-only {
  grid-template-columns: minmax(0, 1fr);
}

.business-toast {
  position: fixed;
  bottom: 2rem;
  left: 1.5rem;
  z-index: 80;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 0.85rem;
  align-items: center;
  width: min(28rem, calc(100vw - 1.5rem));
  padding: 0.95rem 1rem;
  border: 1px solid rgba(220, 38, 38, 0.14);
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 20px 40px rgba(15, 23, 42, 0.16);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
}

.business-toast.success {
  border-color: rgba(22, 163, 74, 0.16);
}

.business-toast.warning {
  border-color: rgba(245, 158, 11, 0.2);
}

.business-toast.error {
  border-color: rgba(220, 38, 38, 0.14);
}

.business-toast__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 999px;
  background: linear-gradient(180deg, rgba(254, 242, 242, 0.96) 0%, rgba(254, 226, 226, 0.78) 100%);
  color: #dc2626;
  box-shadow: inset 0 0 0 1px rgba(248, 113, 113, 0.18);
  flex: 0 0 2.5rem;
}

.business-toast__icon.success {
  background: linear-gradient(180deg, rgba(240, 253, 244, 0.96) 0%, rgba(220, 252, 231, 0.82) 100%);
  color: #16a34a;
  box-shadow: inset 0 0 0 1px rgba(74, 222, 128, 0.24);
}

.business-toast__icon.warning {
  background: linear-gradient(180deg, rgba(255, 251, 235, 0.98) 0%, rgba(254, 243, 199, 0.84) 100%);
  color: #f59e0b;
  box-shadow: inset 0 0 0 1px rgba(251, 191, 36, 0.24);
}

.business-toast__icon i {
  font-size: 1.1rem;
  line-height: 1;
}

.business-toast__copy {
  display: grid;
  gap: 0.12rem;
  min-width: 0;
}

.business-toast__copy strong,
.business-toast__copy span {
  margin: 0;
}

.business-toast__copy strong {
  color: #1f2937;
  font-size: 0.92rem;
  font-weight: 800;
}

.business-toast__copy span {
  color: #64748b;
  font-size: 0.78rem;
  line-height: 1.45;
}

.business-toast__close {
  width: 2rem;
  height: 2rem;
  border: 1px solid #e2e8f0;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.92);
  color: #94a3b8;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 0.18s ease, border-color 0.18s ease, color 0.18s ease, transform 0.18s ease;
}

.business-toast__close:hover {
  background: #fff5f5;
  border-color: #fecaca;
  color: #dc2626;
  transform: rotate(90deg);
}

.business-toast-enter-active,
.business-toast-leave-active {
  transition: opacity 180ms ease, transform 180ms ease;
}

.business-toast-enter-from,
.business-toast-leave-to {
  opacity: 0;
  transform: translateY(10px);
}

.business-sidebar {
  position: sticky;
  top: 0;
  height: 100vh;
  display: grid;
  grid-template-columns: 58px minmax(0, 1fr);
  gap: 0.8rem;
  padding: 0.9rem 0.85rem;
  border-right: 1px solid #d9e4dc;
  background: #ffffff;
  overflow: hidden;
}

.business-sidebar__rail {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.8rem;
  padding: 0.15rem 0;
  border-right: 1px solid #edf2ee;
}

.business-sidebar__rail-logo {
  width: 2.3rem;
  height: 2.3rem;
  padding: 0;
  border: 0;
  border-radius: 0.8rem;
  background: #f3f7f4;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.business-sidebar__rail-nav,
.business-sidebar__rail-footer {
  display: grid;
  gap: 0.45rem;
}

.business-sidebar__rail-nav {
  margin-top: 0.3rem;
  margin-bottom: auto;
}

.business-sidebar__rail-link {
  width: 2.3rem;
  height: 2.3rem;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 0.8rem;
  background: transparent;
  color: #7a8a82;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 1rem;
  cursor: pointer;
  transition: background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease;
}

.business-sidebar__rail-link:hover {
  background: #f2f7f3;
  border-color: #d8e2db;
  color: #1d3025;
}

.business-sidebar__rail-link.is-active {
  background: #e9f3ed;
  border-color: #cfe0d5;
  color: #1b5e3b;
}

.business-sidebar__panel {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
}

.business-sidebar__brand {
  display: grid;
  gap: 0.18rem;
  padding: 0.2rem 0.15rem 0.5rem;
}

.business-sidebar__logo {
  width: 1.45rem;
  height: 1.45rem;
  object-fit: contain;
}

.business-sidebar__brand p {
  margin: 0;
  color: #6d8175;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.business-sidebar__brand strong {
  color: #1d3025;
  font-size: 0.96rem;
}

.business-sidebar__nav {
  display: grid;
  gap: 0.35rem;
  margin-top: 0.1rem;
  margin-bottom: auto;
  min-height: 0;
  overflow-y: auto;
  padding-right: 0.15rem;
}

.business-sidebar__nav-item {
  display: grid;
  gap: 0.3rem;
}

.business-sidebar__link,
.business-sidebar__footer-link,
.business-navbar__dropdown-link {
  display: flex;
  align-items: center;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
  padding: 0.68rem 0.78rem;
  border: 1px solid transparent;
  border-radius: 10px;
  background: transparent;
  color: #6b7d72;
  text-align: left;
  font: inherit;
  font-size: 0.86rem;
  font-weight: 700;
  cursor: pointer;
  transition: background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease, transform 0.2s ease;
}

.business-sidebar__link:hover,
.business-sidebar__footer-link:hover,
.business-navbar__dropdown-link:hover {
  background: #f2f7f3;
  border-color: #d6e1d9;
  color: #1d3025;
  transform: translateX(2px);
}

.business-sidebar__link.is-active {
  background: #eaf3ed;
  border-color: #cfe0d5;
  color: #184d2f;
}

.business-sidebar__link-label {
  min-width: 0;
  white-space: normal;
  line-height: 1.2;
}

.business-sidebar__new-tag {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.95rem;
  padding: 0.16rem 0.4rem;
  border-radius: 999px;
  background: linear-gradient(135deg, #dc2626 0%, #ef4444 100%);
  color: #fff;
  font-size: 0.56rem;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  box-shadow: 0 10px 18px rgba(220, 38, 38, 0.22);
  justify-self: end;
}

.business-sidebar__subnav {
  display: grid;
  gap: 0.22rem;
  margin-left: 0.65rem;
  padding-left: 0.7rem;
  border-left: 1px solid #e5ece7;
}

.business-sidebar__sublink {
  width: 100%;
  padding: 0.52rem 0.2rem;
  border: 0;
  background: transparent;
  color: #70817a;
  text-align: left;
  font: inherit;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
  transition: color 0.2s ease, transform 0.2s ease;
}

.business-sidebar__sublink:hover {
  color: #1d3025;
  transform: translateX(2px);
}

.business-sidebar__sublink.is-active {
  color: #1b5e3b;
}

.business-sidebar__footer {
  display: grid;
  gap: 0.35rem;
  padding-top: 0.55rem;
  border-top: 1px solid #edf2ee;
}

.business-main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  position: relative;
  overflow: visible;
}

.business-navbar {
  position: relative;
  z-index: 25;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  padding: 1.2rem 1.5rem;
  border-bottom: 1px solid #e0e8e3;
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(12px);
  overflow: visible;
}

.business-navbar__eyebrow {
  margin: 0;
  color: #6d8175;
  font-size: 0.74rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.business-navbar h1 {
  margin: 0.25rem 0 0;
  font-size: 1.75rem;
}

.business-navbar__account {
  position: relative;
  z-index: 30;
}

.business-navbar__account-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.8rem;
  padding: 0.55rem 0.75rem;
  border: 1px solid #d8e3db;
  border-radius: 16px;
  background: #ffffff;
  color: #1d3025;
  cursor: pointer;
}

.business-navbar__avatar {
  width: 2.7rem;
  height: 2.7rem;
  display: grid;
  place-items: center;
  overflow: hidden;
  border-radius: 999px;
  background: linear-gradient(135deg, #1f7448 0%, #2e8a59 100%);
  color: #ffffff;
  font-weight: 800;
}

.business-navbar__avatar-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.business-navbar__identity {
  display: grid;
  text-align: left;
}

.business-navbar__identity strong {
  font-size: 0.92rem;
}

.business-navbar__identity-name {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
}

.business-navbar__identity-name i {
  color: #1f7448;
  font-size: 0.9rem;
  line-height: 1;
}

.business-navbar__identity span {
  color: #6d8175;
  font-size: 0.76rem;
}

.business-navbar__dropdown {
  position: absolute;
  right: 0;
  top: calc(100% + 0.6rem);
  z-index: 40;
  width: 220px;
  display: grid;
  gap: 0.45rem;
  padding: 0.45rem;
  border: 1px solid #d8e3db;
  border-radius: 18px;
  background: #ffffff;
  box-shadow: 0 18px 40px rgba(20, 49, 33, 0.12);
}

.business-navbar__dropdown-group {
  display: grid;
  gap: 0.35rem;
}

.business-navbar__dropdown-group + .business-navbar__dropdown-group {
  padding-top: 0.45rem;
  border-top: 1px solid #e7eee9;
}

.business-navbar__dropdown-link--accent {
  background: linear-gradient(135deg, rgba(31, 116, 72, 0.12) 0%, rgba(31, 116, 72, 0.05) 100%);
  color: #175f3a;
}

.business-navbar__dropdown-link--danger {
  color: #b42318;
}

.business-content {
  position: relative;
  padding: 1.5rem;
  display: grid;
  gap: 1.2rem;
}

.business-content__panel {
  display: grid;
  gap: 1.2rem;
}

.business-content__panel--subscriptions {
  gap: 1.35rem;
}

.business-section-enter-active,
.business-section-leave-active {
  transition:
    opacity 280ms cubic-bezier(0.22, 1, 0.36, 1),
    transform 280ms cubic-bezier(0.22, 1, 0.36, 1),
    filter 280ms cubic-bezier(0.22, 1, 0.36, 1);
}

.business-section-enter-from,
.business-section-leave-to {
  opacity: 0;
  transform: translateY(20px) scale(0.985);
  filter: blur(6px);
}

.business-section-enter-to,
.business-section-leave-from {
  opacity: 1;
  transform: translateY(0) scale(1);
  filter: blur(0);
}

.business-guide-enter-active,
.business-guide-leave-active {
  transition: opacity 220ms ease;
}

.business-guide-enter-from,
.business-guide-leave-to {
  opacity: 0;
}

.business-guide {
  position: fixed;
  inset: 0;
  z-index: 140;
}

.business-guide__backdrop {
  position: absolute;
  inset: 0;
  background: rgba(10, 18, 13, 0.52);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
}

.business-guide__spotlight {
  position: fixed;
  z-index: 1;
  border-radius: 24px;
  border: 2px solid rgba(239, 68, 68, 0.88);
  box-shadow:
    0 0 0 9999px rgba(10, 18, 13, 0.2),
    0 20px 45px rgba(15, 23, 42, 0.18);
  pointer-events: none;
}

.business-guide__card {
  position: fixed;
  z-index: 2;
  display: grid;
  gap: 0.75rem;
  max-width: calc(100vw - 2rem);
  padding: 1.15rem 1.1rem;
  border: 1px solid #f1d4d4;
  border-radius: 24px;
  background: rgba(255, 255, 255, 0.98);
  box-shadow: 0 24px 60px rgba(15, 23, 42, 0.22);
}

.business-guide__card--celebration {
  overflow: visible;
  gap: 1rem;
  width: min(52rem, calc(100vw - 2rem));
  min-width: 0;
  padding: 2.6rem 1.8rem 2.3rem;
  border: 0;
  border-radius: 32px;
  background:
    radial-gradient(circle at 50% 0%, rgba(255, 226, 120, 0.3), transparent 28%),
    radial-gradient(circle at 16% 18%, rgba(244, 114, 182, 0.24), transparent 20%),
    radial-gradient(circle at 84% 22%, rgba(56, 189, 248, 0.24), transparent 18%),
    linear-gradient(145deg, #0f3224 0%, #155236 54%, #0e2b1f 100%);
  box-shadow:
    0 34px 90px rgba(8, 20, 15, 0.4),
    inset 0 1px 0 rgba(255, 255, 255, 0.16),
    0 0 0 1px rgba(255, 255, 255, 0.05);
}

.business-guide__celebration {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
  border-radius: inherit;
}

.business-guide__aura,
.business-guide__spark {
  position: absolute;
  pointer-events: none;
}

.business-guide__aura {
  border-radius: 999px;
  filter: blur(6px);
  animation: business-guide-aura-pulse 4.5s ease-in-out infinite;
}

.business-guide__aura--one {
  top: -2.2rem;
  left: 50%;
  width: 13rem;
  height: 13rem;
  background: radial-gradient(circle, rgba(255, 214, 102, 0.92) 0%, rgba(255, 166, 0, 0.18) 62%, transparent 78%);
  transform: translateX(-50%);
}

.business-guide__aura--two {
  bottom: -3.5rem;
  left: 50%;
  width: 28rem;
  height: 10rem;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.22) 0%, rgba(255, 255, 255, 0.04) 58%, transparent 78%);
  transform: translateX(-50%);
  animation-delay: -1.8s;
}

.business-guide__spark {
  width: 10rem;
  height: 10rem;
  background:
    linear-gradient(90deg, transparent 49%, rgba(255, 255, 255, 0.55) 50%, transparent 51%),
    linear-gradient(transparent 49%, rgba(255, 255, 255, 0.55) 50%, transparent 51%);
  opacity: 0.5;
  transform-origin: center;
  animation: business-guide-spark-spin 7s linear infinite;
}

.business-guide__spark--one {
  top: 1rem;
  left: calc(50% - 5rem);
}

.business-guide__spark--two {
  top: 0.6rem;
  left: calc(50% - 5rem);
  transform: rotate(45deg);
  animation-duration: 8.5s;
}

.business-guide__spark--three {
  top: 0.8rem;
  left: calc(50% - 5rem);
  transform: rotate(22deg);
  opacity: 0.28;
  animation-duration: 10s;
}

.business-guide__hero {
  position: relative;
  z-index: 1;
  display: grid;
  place-items: center;
  width: auto;
  height: auto;
  margin: 0 auto 0.45rem;
  color: #ffd54f;
  text-shadow:
    0 0 24px rgba(255, 213, 79, 0.42),
    0 0 46px rgba(255, 184, 0, 0.28);
  animation: business-guide-hero-pulse 2.2s ease-in-out infinite;
}

.business-guide__hero i {
  font-size: 4.2rem;
  line-height: 1;
}

.business-guide__confetti {
  position: absolute;
  width: 0.74rem;
  height: 1.3rem;
  border-radius: 999px;
  opacity: 0.95;
  box-shadow: 0 0 18px rgba(255, 255, 255, 0.18);
  animation: business-guide-confetti-float 4.8s ease-in-out infinite;
}

.business-guide__confetti--one {
  top: 0.9rem;
  left: 12%;
  background: #facc15;
  transform: rotate(18deg);
}

.business-guide__confetti--two {
  top: 1.8rem;
  left: 24%;
  background: #fb7185;
  transform: rotate(-28deg);
  animation-delay: -0.6s;
}

.business-guide__confetti--three {
  top: 0.8rem;
  right: 18%;
  background: #38bdf8;
  transform: rotate(26deg);
  animation-delay: -1.1s;
}

.business-guide__confetti--four {
  top: 1.9rem;
  right: 10%;
  background: #f97316;
  transform: rotate(-20deg);
  animation-delay: -1.7s;
}

.business-guide__confetti--five {
  top: 4.8rem;
  left: 8%;
  background: #a3e635;
  transform: rotate(34deg);
  animation-delay: -2.2s;
}

.business-guide__confetti--six {
  top: 5.3rem;
  right: 12%;
  background: #f472b6;
  transform: rotate(-32deg);
  animation-delay: -2.9s;
}

.business-guide__confetti--seven {
  top: 6.8rem;
  left: 22%;
  background: #22c55e;
  transform: rotate(-12deg);
  animation-delay: -3.4s;
}

.business-guide__confetti--eight {
  top: 6.6rem;
  right: 24%;
  background: #fb7185;
  transform: rotate(14deg);
  animation-delay: -3.9s;
}

.business-guide__badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: fit-content;
  padding: 0.38rem 0.75rem;
  border-radius: 999px;
  background: #fff1f2;
  color: #b91c1c;
  font-size: 0.72rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.business-guide__card--celebration .business-guide__badge {
  position: relative;
  z-index: 1;
  margin: 0 auto;
  background: transparent;
  color: #fef3c7;
}

.business-guide__card h2 {
  margin: 0;
  color: #173927;
  font-size: clamp(1.3rem, 2vw, 1.7rem);
  line-height: 1.15;
}

.business-guide__card--celebration h2 {
  position: relative;
  z-index: 1;
  text-align: center;
  color: #ffffff;
  font-size: clamp(2.5rem, 5vw, 4.4rem);
  font-weight: 800;
  letter-spacing: -0.04em;
  text-shadow:
    0 10px 40px rgba(15, 23, 42, 0.42),
    0 0 22px rgba(255, 255, 255, 0.12);
}

.business-guide__card p {
  margin: 0;
  color: #52655b;
  line-height: 1.65;
}

.business-guide__card--celebration p {
  position: relative;
  z-index: 1;
  max-width: 40rem;
  margin-inline: auto;
  text-align: center;
  color: rgba(255, 255, 255, 0.96);
  font-size: clamp(1.1rem, 2vw, 1.45rem);
  line-height: 1.5;
}

.business-guide__card small {
  color: #7a8b82;
  font-size: 0.82rem;
  line-height: 1.5;
}

.business-guide__card--celebration small {
  position: relative;
  z-index: 1;
  text-align: center;
  max-width: 38rem;
  margin-inline: auto;
  color: rgba(240, 244, 247, 0.88);
  font-size: 0.98rem;
  line-height: 1.7;
}

.business-guide__actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.7rem;
  margin-top: 0.2rem;
}

.business-guide__card--celebration .business-guide__actions {
  position: relative;
  z-index: 1;
  justify-content: center;
  margin-top: 0.9rem;
}

.business-guide__actions--single {
  justify-content: center;
}

.business-guide__button {
  min-height: 42px;
  padding: 0.72rem 1rem;
  border-radius: 12px;
  font: inherit;
  font-weight: 800;
  cursor: pointer;
}

.business-guide__button--secondary {
  border: 1px solid #e5e7eb;
  background: #ffffff;
  color: #5d6d65;
}

.business-guide__button--primary {
  border: 0;
  background: linear-gradient(135deg, #dc2626 0%, #ef4444 100%);
  color: #ffffff;
  box-shadow: 0 16px 28px rgba(220, 38, 38, 0.22);
}

.business-guide-target {
  position: relative;
  z-index: 145;
  pointer-events: none;
}

.business-sidebar__link.business-guide-target,
.business-job-post__highlight.business-guide-target {
  border-color: rgba(239, 68, 68, 0.9) !important;
  box-shadow:
    0 0 0 4px rgba(239, 68, 68, 0.18),
    0 16px 34px rgba(15, 23, 42, 0.16);
}

.business-sidebar__link.business-guide-target {
  background: #fff5f5;
  color: #7f1d1d;
}

.business-sidebar__link.business-guide-target .business-sidebar__new-tag {
  animation: business-guide-tag-pulse 1.2s ease-in-out infinite;
}

.business-job-post__highlight.business-guide-target {
  background: linear-gradient(180deg, #fff7f7 0%, #ffffff 100%);
}

.business-hero {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  padding: 1.5rem;
  border: 1px solid #dce7df;
  border-radius: 24px;
  background: #ffffff;
}

.business-hero__eyebrow {
  margin: 0;
  color: #5f7e6a;
  font-size: 0.78rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.business-hero h2 {
  margin: 0.4rem 0 0;
  font-size: 1.8rem;
}

.business-hero p {
  margin: 0.7rem 0 0;
  max-width: 42rem;
  color: #617267;
  line-height: 1.7;
}

.business-hero__meta {
  min-width: 220px;
  padding: 1rem 1.1rem;
  border: 1px solid #dce7df;
  border-radius: 18px;
  background: #f7fbf8;
}

.business-hero__meta span,
.business-summary__card span {
  display: block;
  color: #6d8175;
  font-size: 0.78rem;
  font-weight: 700;
}

.business-hero__meta strong,
.business-summary__card strong,
.business-results__card strong {
  display: block;
  margin-top: 0.45rem;
  font-size: 1rem;
}

.business-summary,
.business-results {
  display: grid;
  gap: 1rem;
}

.business-summary {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.business-results {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.business-dashboard-analytics {
  display: grid;
  gap: 1.2rem;
}

.business-dashboard-analytics__hero,
.business-dashboard-analytics__panel,
.business-dashboard-analytics__progress-card {
  position: relative;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.72);
  border-radius: 28px;
  background:
    radial-gradient(circle at top left, rgba(138, 229, 255, 0.34), transparent 34%),
    radial-gradient(circle at top right, rgba(246, 168, 255, 0.28), transparent 36%),
    linear-gradient(135deg, rgba(255, 255, 255, 0.92), rgba(255, 245, 254, 0.84));
  box-shadow: 0 24px 48px rgba(204, 148, 222, 0.14);
}

.business-dashboard-analytics__hero {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1.2rem;
  padding: 1.6rem 1.7rem;
}

.business-dashboard-analytics__hero-copy {
  display: grid;
  gap: 0.55rem;
  max-width: 44rem;
}

.business-dashboard-analytics__eyebrow {
  margin: 0;
  color: #9060b6;
  font-size: 0.76rem;
  font-weight: 800;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.business-dashboard-analytics__hero h2 {
  margin: 0;
  color: #2d235f;
  font-size: clamp(1.8rem, 3vw, 2.5rem);
}

.business-dashboard-analytics__hero p,
.business-dashboard-analytics__progress-card p,
.business-dashboard-analytics__legend-item span,
.business-dashboard-analytics__months span {
  margin: 0;
  color: #776a96;
}

.business-dashboard-analytics__hero-side {
  min-width: 15rem;
  display: grid;
  gap: 0.3rem;
  padding: 1rem 1.1rem;
  border-radius: 22px;
  background: linear-gradient(135deg, rgba(133, 76, 255, 0.12), rgba(255, 110, 199, 0.16));
  color: #463572;
}

.business-dashboard-analytics__hero-side strong,
.business-dashboard-analytics__panel-head strong,
.business-dashboard-analytics__progress-card strong,
.business-dashboard-analytics__legend-item strong,
.business-dashboard-analytics__balance strong {
  color: #34235f;
}

.business-dashboard-analytics__progress {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1rem;
}

.business-dashboard-analytics__progress-card {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: 0.95rem;
  padding: 1.1rem 1.2rem;
}

.business-dashboard-analytics__ring {
  width: 4.2rem;
  height: 4.2rem;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background:
    radial-gradient(circle at center, #fff 54%, transparent 55%),
    conic-gradient(#ff5ad9 0 68%, #ad63ff 68% 100%);
  box-shadow: inset 0 0 0 10px rgba(255, 255, 255, 0.88);
}

.business-dashboard-analytics__ring span {
  color: #7d3fc7;
  font-size: 0.85rem;
  font-weight: 800;
}

.business-dashboard-analytics__grid {
  display: grid;
  grid-template-columns: minmax(220px, 0.95fr) minmax(0, 1.7fr);
  gap: 1rem;
}

.business-dashboard-analytics__panel {
  padding: 1.25rem;
}

.business-dashboard-analytics__panel--trend {
  grid-row: span 2;
}

.business-dashboard-analytics__panel-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
}

.business-dashboard-analytics__panel-head span,
.business-dashboard-analytics__balance small {
  display: block;
  color: #9278b0;
  font-size: 0.74rem;
  font-weight: 800;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.business-dashboard-analytics__radar {
  position: relative;
  width: min(100%, 16rem);
  aspect-ratio: 1;
  margin: 1.4rem auto 0.25rem;
  display: grid;
  place-items: center;
}

.business-dashboard-analytics__radar-shape,
.business-dashboard-analytics__radar-core {
  position: absolute;
  clip-path: polygon(50% 0%, 92% 25%, 80% 90%, 20% 90%, 8% 25%);
}

.business-dashboard-analytics__radar-shape--outer {
  inset: 0;
  background: linear-gradient(180deg, rgba(70, 66, 132, 0.95), rgba(43, 30, 88, 0.88));
}

.business-dashboard-analytics__radar-shape--inner {
  inset: 16%;
  background: linear-gradient(135deg, rgba(108, 245, 255, 0.95), rgba(246, 79, 255, 0.76));
}

.business-dashboard-analytics__radar-core {
  inset: 28%;
  background: rgba(255, 255, 255, 0.66);
}

.business-dashboard-analytics__line {
  position: relative;
  min-height: 18rem;
  margin-top: 1rem;
  border-radius: 24px;
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.56), rgba(255, 255, 255, 0.18)),
    linear-gradient(135deg, rgba(255, 138, 214, 0.12), rgba(77, 225, 255, 0.12));
}

.business-dashboard-analytics__line-grid {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background-image:
    linear-gradient(rgba(153, 136, 192, 0.12) 1px, transparent 1px),
    linear-gradient(90deg, rgba(153, 136, 192, 0.12) 1px, transparent 1px);
  background-size: 100% 25%, 8.33% 100%;
}

.business-dashboard-analytics__line-svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  fill: none;
  stroke: #69eaff;
  stroke-width: 4;
  filter: drop-shadow(0 8px 20px rgba(105, 234, 255, 0.42));
}

.business-dashboard-analytics__line-svg--secondary {
  stroke: #ff63d8;
  stroke-width: 3;
  opacity: 0.9;
  filter: drop-shadow(0 8px 18px rgba(255, 99, 216, 0.24));
}

.business-dashboard-analytics__line-marker {
  position: absolute;
  top: 1.2rem;
  right: 1.6rem;
  display: grid;
  gap: 0.25rem;
  padding: 0.85rem 0.9rem;
  border-radius: 18px;
  background: linear-gradient(180deg, #ff557d, #b91f56);
  color: #ffffff;
  box-shadow: 0 16px 28px rgba(185, 31, 86, 0.26);
}

.business-dashboard-analytics__line-marker span,
.business-dashboard-analytics__line-marker strong {
  color: inherit;
}

.business-dashboard-analytics__months {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 0.25rem;
  margin-top: 0.85rem;
  text-align: center;
  font-size: 0.76rem;
}

.business-dashboard-analytics__bars {
  display: grid;
  gap: 0.85rem;
  margin-top: 1rem;
}

.business-dashboard-analytics__bar-row {
  display: grid;
  grid-template-columns: 5.6rem minmax(0, 1fr) auto;
  gap: 0.75rem;
  align-items: center;
}

.business-dashboard-analytics__bar-row span,
.business-dashboard-analytics__bar-row strong {
  color: #5d4e83;
  font-size: 0.82rem;
  font-weight: 700;
}

.business-dashboard-analytics__bar-track {
  height: 0.78rem;
  border-radius: 999px;
  background: rgba(144, 101, 212, 0.12);
  overflow: hidden;
}

.business-dashboard-analytics__bar-fill {
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #53e9ff, #ad63ff, #ff65bf);
}

.business-dashboard-analytics__donut-wrap {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 1rem;
  align-items: center;
  margin-top: 1rem;
}

.business-dashboard-analytics__donut {
  position: relative;
  width: 11.5rem;
  aspect-ratio: 1;
  border-radius: 50%;
  background: conic-gradient(#29b4ff 0 15%, #5568ff 15% 32%, #7b4bff 32% 45%, #d44bff 45% 55%, #ff5f8f 55% 69%, #ff8c42 69% 79%, #be8cff 79% 100%);
}

.business-dashboard-analytics__donut::after {
  content: '';
  position: absolute;
  inset: 22%;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.92);
}

.business-dashboard-analytics__donut-center {
  position: absolute;
  inset: 0;
  z-index: 1;
  display: grid;
  place-content: center;
  text-align: center;
}

.business-dashboard-analytics__donut-center span {
  color: #9278b0;
  font-size: 0.76rem;
  font-weight: 700;
}

.business-dashboard-analytics__donut-center strong {
  color: #34235f;
  font-size: 1.15rem;
}

.business-dashboard-analytics__legend {
  display: grid;
  gap: 0.6rem;
}

.business-dashboard-analytics__legend-item {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 0.55rem;
  align-items: center;
  font-size: 0.82rem;
}

.business-dashboard-analytics__legend-dot {
  width: 0.72rem;
  height: 0.72rem;
  border-radius: 50%;
}

.business-profile {
  display: grid;
  gap: 1rem;
}

.business-job-post {
  display: grid;
  gap: 1rem;
}

.business-job-post__lead {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  padding: 1.35rem 1.45rem;
  border: 1px solid #dce7df;
  border-radius: 24px;
  background: linear-gradient(180deg, #ffffff 0%, #f8fcf9 100%);
}

.business-job-post__copy {
  max-width: 42rem;
}

.business-job-post__eyebrow {
  margin: 0;
  color: #5f7e6a;
  font-size: 0.76rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.business-job-post__lead h2 {
  margin: 0.35rem 0 0;
  color: #173828;
  font-size: 1.7rem;
}

.business-job-post__lead p {
  margin: 0.7rem 0 0;
  color: #617267;
  line-height: 1.7;
}

.business-job-post__button {
  flex-shrink: 0;
  padding: 0.9rem 1.25rem;
  border: 0;
  border-radius: 14px;
  background: linear-gradient(135deg, #1f7a3f 0%, #2e9b56 100%);
  color: #ffffff;
  font: inherit;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 14px 28px rgba(31, 122, 63, 0.18);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.business-job-post__button:hover {
  transform: translateY(1px);
  box-shadow: 0 10px 22px rgba(31, 122, 63, 0.14);
}

.business-job-post__highlights {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1rem;
}

.business-job-post__highlight,
.business-job-post__card {
  padding: 1.2rem;
  border: 1px solid #dce7df;
  border-radius: 20px;
  background: #ffffff;
}

.business-job-post__highlight span,
.business-job-post__tips-label {
  display: block;
  color: #6d8175;
  font-size: 0.78rem;
  font-weight: 700;
}

.business-job-post__highlight strong,
.business-job-post__card strong {
  display: block;
  margin-top: 0.45rem;
  color: #173828;
  font-size: 1rem;
}

.business-job-post__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}

.business-job-post__card {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: flex-start;
  gap: 0.95rem;
}

.business-job-post__card p {
  margin: 0.65rem 0 0;
  color: #617267;
  line-height: 1.7;
}

.business-job-post__card-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.8rem;
  height: 2.8rem;
  border-radius: 14px;
  background: #ebf6ef;
  color: #1f7a3f;
  font-size: 1.1rem;
}

.business-job-post__card--tips {
  grid-column: 1 / -1;
  grid-template-columns: 1fr;
}

.business-job-post__tips-list {
  display: grid;
  gap: 0.65rem;
  margin: 0.95rem 0 0;
  padding-left: 1.15rem;
  color: #617267;
}

.business-applicants {
  display: grid;
  gap: 1.1rem;
}

.business-applicants__lead {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
  padding: 1.25rem 1.35rem;
  border: 1px solid #d7e3db;
  border-radius: 10px;
  background: #ffffff;
}

.business-applicants__copy {
  display: grid;
  gap: 0.45rem;
}

.business-applicants__eyebrow {
  margin: 0;
  color: #4b5563;
  font-size: 0.76rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.business-applicants__lead h2 {
  margin: 0;
  color: #111827;
  font-size: clamp(1.5rem, 2vw, 1.95rem);
}

.business-applicants__lead p {
  margin: 0;
  max-width: 42rem;
  color: #6b7280;
  line-height: 1.65;
}

.business-applicants__button {
  min-height: 2.9rem;
  padding: 0 1rem;
  border: 1px solid #111827;
  border-radius: 8px;
  background: #111827;
  color: #ffffff;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
  transition: background-color 180ms ease, border-color 180ms ease, transform 180ms ease;
}

.business-applicants__button:hover {
  transform: translateY(-1px);
  background: #1f2937;
}

.business-applicants__highlights {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.85rem;
}

.business-applicants__highlight,
.business-applicants__panel {
  padding: 1rem 1.1rem;
  border: 1px solid #d7e3db;
  border-radius: 10px;
  background: #ffffff;
}

.business-applicants__highlight span,
.business-applicants__panel-label {
  color: #6b7280;
  font-size: 0.76rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.business-applicants__highlight strong {
  display: block;
  margin-top: 0.45rem;
  color: #111827;
  font-size: 1.55rem;
}

.business-applicants__grid {
  display: grid;
  grid-template-columns: minmax(0, 1.45fr) minmax(280px, 0.8fr);
  gap: 1rem;
}

.business-applicants__panel {
  display: grid;
  gap: 1rem;
}

.business-applicants__panel-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.85rem;
}

.business-applicants__panel-head h3 {
  margin: 0.3rem 0 0;
  color: #111827;
  font-size: 1.08rem;
}

.business-applicants__panel-chip {
  display: inline-flex;
  align-items: center;
  min-height: 2rem;
  padding: 0.2rem 0.65rem;
  border-radius: 999px;
  background: #f3f4f6;
  color: #4b5563;
  font-size: 0.75rem;
  font-weight: 700;
}

.business-applicants__list,
.business-applicants__steps {
  display: grid;
  gap: 0.85rem;
}

.business-applicants__empty {
  display: grid;
  justify-items: start;
  gap: 0.7rem;
  padding: 1.25rem;
  border: 1px dashed #d7e3db;
  border-radius: 8px;
  background: #f9fafb;
}

.business-applicants__empty strong {
  color: #111827;
  font-size: 1rem;
}

.business-applicants__empty p {
  margin: 0;
  max-width: 28rem;
  color: #6b7280;
  line-height: 1.65;
}

.business-applicants__empty-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 3rem;
  height: 3rem;
  border-radius: 8px;
  background: #ffffff;
  border: 1px solid #dbe4de;
  color: #4b5563;
  font-size: 1.2rem;
}

.business-applicants__card,
.business-applicants__steps article {
  display: grid;
  gap: 0.7rem;
  padding: 0.95rem 1rem;
  border: 1px solid #e2e8e3;
  border-radius: 8px;
  background: #f9fafb;
}

.business-applicants__card-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.8rem;
}

.business-applicants__card-top > div {
  display: grid;
  gap: 0.2rem;
}

.business-applicants__card-top strong,
.business-applicants__steps strong {
  color: #111827;
  font-size: 0.98rem;
}

.business-applicants__card-top span,
.business-applicants__steps p,
.business-applicants__card p {
  color: #6b7280;
  line-height: 1.6;
}

.business-applicants__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
}

.business-applicants__meta span,
.business-applicants__match,
.business-applicants__status {
  display: inline-flex;
  align-items: center;
  min-height: 1.9rem;
  padding: 0.2rem 0.6rem;
  border-radius: 999px;
  font-size: 0.74rem;
  font-weight: 700;
}

.business-applicants__meta span {
  background: #ffffff;
  color: #4b5563;
  border: 1px solid #dbe4de;
}

.business-applicants__status {
  background: #eef2ff;
  color: #4338ca;
}

.business-applicants__status--shortlisted {
  background: #ecfdf3;
  color: #047857;
}

.business-applicants__status--interview {
  background: #fff7ed;
  color: #c2410c;
}

.business-applicants__match {
  background: #f3f4f6;
  color: #374151;
}

.business-applicants__card-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
}

.business-applicants__card-actions button {
  min-height: 2.4rem;
  padding: 0 0.95rem;
  border: 1px solid #111827;
  border-radius: 8px;
  background: #ffffff;
  color: #111827;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
  transition: background-color 180ms ease, color 180ms ease, transform 180ms ease;
}

.business-applicants__card-actions button:hover {
  transform: translateY(-1px);
  background: #111827;
  color: #ffffff;
}

.business-applicants__panel--aside {
  align-content: start;
}

.business-template-builder {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(320px, 0.88fr);
  gap: 1rem;
}

.business-template-builder__editor {
  display: grid;
  gap: 0.85rem;
}

.business-template-builder__hero {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
  padding: 1.1rem 1.2rem;
  border: 1px solid #d6ddd8;
  border-radius: 8px;
  background: #ffffff;
  color: #1f2937;
  transition: border-color 180ms ease, box-shadow 180ms ease, background-color 180ms ease;
}

.business-template-builder__eyebrow {
  margin: 0 0 0.35rem;
  color: #6b7280;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.business-template-builder__hero h2 {
  margin: 0;
  font-size: clamp(1.2rem, 1.8vw, 1.55rem);
  color: #111827;
}

.business-template-builder__hero p {
  margin: 0.45rem 0 0;
  max-width: 42rem;
  color: #6b7280;
  line-height: 1.55;
}

.business-template-builder__publish {
  min-height: 40px;
  padding: 0.72rem 0.95rem;
  border: 1px solid #111827;
  border-radius: 6px;
  background: #111827;
  color: #ffffff;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
  transition: background-color 180ms ease, border-color 180ms ease, transform 180ms ease, box-shadow 180ms ease;
}

.business-template-builder__card {
  padding: 1rem;
  border: 1px solid #d6ddd8;
  border-radius: 8px;
  background: #ffffff;
  transition: border-color 180ms ease, box-shadow 180ms ease, transform 180ms ease;
}

.business-template-builder__card--header,
.business-template-builder__question,
.business-template-builder__toolbar {
  display: grid;
  gap: 0.95rem;
}

.business-template-builder__field {
  display: grid;
  gap: 0.45rem;
}

.business-template-builder__field span,
.business-template-builder__options > span,
.business-template-builder__scale > span,
.business-template-builder__select-wrap > span {
  color: #4b5563;
  font-size: 0.78rem;
  font-weight: 700;
}

.business-template-builder__field input,
.business-template-builder__field textarea,
.business-template-builder__select-wrap select,
.business-template-builder__option-row input {
  width: 100%;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  background: #fff;
  color: #111827;
  font: inherit;
  padding: 0.72rem 0.8rem;
  outline: none;
  transition: border-color 180ms ease, box-shadow 180ms ease, background-color 180ms ease;
}

.business-template-builder__field textarea {
  resize: vertical;
  min-height: 96px;
}

.business-template-builder__toolbar {
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: end;
}

.business-template-builder__toolbar-copy span {
  display: block;
  margin-top: 0.35rem;
  color: #6b7280;
  line-height: 1.5;
}

.business-template-builder__toolbar-copy strong {
  color: #111827;
  font-size: 0.95rem;
}

.business-template-builder__toolbar-actions {
  display: flex;
  align-items: end;
  gap: 0.75rem;
}

.business-template-builder__select-wrap {
  display: grid;
  gap: 0.45rem;
  min-width: 210px;
}

.business-template-builder__add,
.business-template-builder__remove {
  min-height: 40px;
  border-radius: 6px;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
  transition: background-color 180ms ease, border-color 180ms ease, color 180ms ease, transform 180ms ease, box-shadow 180ms ease;
}

.business-template-builder__add {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.72rem 0.9rem;
  border: 1px solid #111827;
  background: #111827;
  color: #fff;
}

.business-template-builder__questions {
  display: grid;
  gap: 1rem;
}

.business-template-question-enter-active,
.business-template-question-leave-active {
  transition:
    opacity 220ms ease,
    transform 220ms ease,
    max-height 220ms ease,
    margin 220ms ease,
    padding 220ms ease;
}

.business-template-question-move {
  transition: transform 220ms ease;
}

.business-template-question-enter-from,
.business-template-question-leave-to {
  opacity: 0;
  transform: translateY(14px);
}

.business-template-question-leave-active {
  overflow: hidden;
}

.business-template-builder__question-top {
  display: flex;
  justify-content: space-between;
  gap: 0.8rem;
  align-items: center;
  padding-bottom: 0.15rem;
  border-bottom: 1px solid #eef2f0;
}

.business-template-builder__question-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
  align-items: center;
}

.business-template-builder__question-order,
.business-template-builder__question-type {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.25rem 0.5rem;
  border-radius: 4px;
  font-size: 0.74rem;
  font-weight: 700;
  transition: background-color 180ms ease, border-color 180ms ease, color 180ms ease;
}

.business-template-builder__question-order {
  background: #f3f4f6;
  color: #374151;
}

.business-template-builder__question-type {
  background: #f9fafb;
  color: #4b5563;
  border: 1px solid #e5e7eb;
}

.business-template-builder__remove {
  padding: 0.65rem 0.85rem;
  border: 1px solid #d1d5db;
  background: #ffffff;
  color: #374151;
}

.business-template-builder__options {
  display: grid;
  gap: 0.7rem;
}

.business-template-builder__option-row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 0.65rem;
  align-items: center;
}

.business-template-builder__option-row i {
  color: #6b7280;
  font-size: 0.95rem;
}

.business-template-builder__scale {
  display: grid;
  gap: 0.65rem;
}

.business-template-builder__scale-points {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 0.55rem;
}

.business-template-builder__scale-points span {
  display: grid;
  place-items: center;
  min-height: 42px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  background: #fff;
  color: #374151;
  font-weight: 700;
  transition: border-color 180ms ease, background-color 180ms ease, color 180ms ease;
}

.business-template-builder__toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  color: #4b5563;
  font-weight: 700;
}

.business-template-preview__shell {
  position: sticky;
  top: 1rem;
  display: grid;
  gap: 0.85rem;
  padding: 0.9rem;
  border-radius: 8px;
  background: #f9fafb;
  border: 1px solid #d6ddd8;
  transition: border-color 180ms ease, box-shadow 180ms ease, background-color 180ms ease;
}

.business-template-preview__topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
}

.business-template-preview__badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.25rem 0.5rem;
  border-radius: 4px;
  background: #e5e7eb;
  color: #374151;
  font-size: 0.73rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.business-template-preview__topbar strong {
  color: #111827;
  font-size: 0.9rem;
}

.business-template-preview__form {
  display: grid;
  gap: 1rem;
}

.business-template-preview__header,
.business-template-preview__question {
  padding: 1rem;
  border-radius: 8px;
  background: #ffffff;
  border: 1px solid #d6ddd8;
  transition: border-color 180ms ease, box-shadow 180ms ease, transform 180ms ease;
}

.business-template-preview__header {
  border-top: 3px solid #111827;
}

.business-template-preview__header h3,
.business-template-preview__question strong {
  margin: 0;
  color: #111827;
}

.business-template-preview__placeholder {
  color: #9ca3af !important;
}

.business-template-preview__header p,
.business-template-preview__question p {
  margin: 0.45rem 0 0;
  color: #6b7280;
  line-height: 1.55;
}

.business-template-preview__question {
  display: grid;
  gap: 0.8rem;
}

.business-template-preview__question-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.7rem;
}

.business-template-preview__question-head span {
  color: #4b5563;
  font-size: 0.78rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.business-template-preview__question-head small {
  color: #6b7280;
  font-size: 0.76rem;
  font-weight: 700;
}

.business-template-preview__question > input,
.business-template-preview__question textarea {
  width: 100%;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  background: #f9fafb;
  color: #6b7280;
  font: inherit;
  padding: 0.72rem 0.8rem;
  transition: border-color 180ms ease, background-color 180ms ease, color 180ms ease;
}

.business-template-preview__choices {
  display: grid;
  gap: 0.65rem;
}

.business-template-preview__choice {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: 0.65rem;
  width: 100%;
  color: #374151;
}

.business-template-preview__choice input {
  width: auto;
  margin: 0;
  accent-color: #111827;
  flex: 0 0 auto;
}

.business-template-preview__choice span {
  line-height: 1.5;
  min-width: 0;
}

.business-template-preview__rating {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 0.55rem;
}

.business-template-preview__rating button,
.business-template-preview__footer button {
  border: 1px solid #d1d5db;
  border-radius: 6px;
  background: #fff;
  color: #374151;
  font: inherit;
  font-weight: 700;
  transition: background-color 180ms ease, border-color 180ms ease, color 180ms ease, transform 180ms ease, box-shadow 180ms ease;
}

.business-template-preview__rating button {
  min-height: 42px;
}

.business-template-preview__footer button {
  width: 100%;
  min-height: 42px;
  background: #111827;
  color: #fff;
  border: 0;
  opacity: 0.72;
}

.business-template-builder__card:hover,
.business-template-preview__header:hover,
.business-template-preview__question:hover,
.business-template-preview__shell:hover {
  border-color: #c5cec8;
  box-shadow: 0 8px 18px rgba(17, 24, 39, 0.04);
}

.business-template-builder__publish:hover,
.business-template-builder__add:hover,
.business-template-builder__remove:hover,
.business-template-preview__rating button:hover,
.business-template-preview__footer button:hover {
  transform: translateY(-1px);
}

.business-template-builder__publish:hover,
.business-template-builder__add:hover,
.business-template-preview__footer button:hover {
  box-shadow: 0 10px 18px rgba(17, 24, 39, 0.12);
}

.business-template-builder__remove:hover {
  background: #f9fafb;
}

.business-template-builder__field input:focus,
.business-template-builder__field textarea:focus,
.business-template-builder__select-wrap select:focus,
.business-template-builder__option-row input:focus,
.business-template-preview__question input:focus,
.business-template-preview__question textarea:focus {
  border-color: #9ca3af;
  box-shadow: 0 0 0 3px rgba(156, 163, 175, 0.14);
}

.business-profile__header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
}

.business-profile__header h2 {
  margin: 0;
  color: #245d3e;
  font-size: 1.8rem;
  font-weight: 800;
}

.business-profile__header p {
  margin: 0.35rem 0 0;
  color: #73837b;
  font-size: 0.92rem;
}

.business-profile__badge {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.65rem 0.9rem;
  border: 1px solid #d7e4dc;
  border-radius: 999px;
  background: #ffffff;
  color: #1f7448;
  font-size: 0.84rem;
  font-weight: 700;
}

.business-profile__grid {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(280px, 0.9fr);
  gap: 1rem;
  align-items: start;
}

.business-profile__card {
  display: grid;
  gap: 1rem;
  padding: 1.2rem;
  border: 1px solid #dfe9e2;
  border-radius: 20px;
  background: #ffffff;
  box-shadow: 0 10px 24px rgba(29, 48, 37, 0.05);
}

.business-profile__card h3 {
  margin: 0;
  color: #173927;
  font-size: 1.08rem;
}

.business-profile__avatar-section {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 0.9rem;
  align-items: center;
  padding: 0.95rem 1rem;
  border: 1px solid #dfe9e2;
  border-radius: 18px;
  background: linear-gradient(180deg, #f8fcf9 0%, #f3f9f5 100%);
}

.business-profile__avatar-shell {
  width: 4.5rem;
  height: 4.5rem;
  display: grid;
  place-items: center;
  overflow: hidden;
  border-radius: 999px;
  background: linear-gradient(135deg, #1f7448 0%, #2e8a59 100%);
  color: #ffffff;
  font-size: 1.2rem;
  font-weight: 800;
}

.business-profile__avatar-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.business-profile__avatar-copy strong {
  display: block;
  color: #173927;
  font-size: 0.96rem;
}

.business-profile__avatar-copy span {
  display: block;
  margin-top: 0.2rem;
  color: #607167;
  font-size: 0.85rem;
  line-height: 1.5;
}

.business-profile__avatar-actions {
  display: flex;
  gap: 0.6rem;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.business-profile__avatar-input {
  display: none;
}

.business-profile__form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.9rem;
}

.business-profile__field {
  display: grid;
  gap: 0.42rem;
}

.business-profile__field--full {
  grid-column: 1 / -1;
}

.business-profile__field span {
  color: #5f7267;
  font-size: 0.82rem;
  font-weight: 700;
}

.business-profile__field input {
  min-height: 46px;
  width: 100%;
  padding: 0.78rem 0.95rem;
  border: 1px solid #d6e2da;
  border-radius: 14px;
  background: #fbfdfb;
  color: #173927;
  font: inherit;
  transition: border-color 180ms ease, box-shadow 180ms ease;
}

.business-profile__field input:focus {
  outline: none;
  border-color: #2f8f5b;
  box-shadow: 0 0 0 4px rgba(47, 143, 91, 0.12);
}

.business-profile__actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
}

.business-profile__primary,
.business-profile__secondary {
  min-height: 44px;
  padding: 0.78rem 1.15rem;
  border-radius: 14px;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

.business-profile__primary {
  border: 0;
  background: linear-gradient(135deg, #2f8f5b 0%, #245d3e 100%);
  color: #ffffff;
}

.business-profile__secondary {
  border: 1px solid #d7e4dc;
  background: #ffffff;
  color: #245d3e;
}

.business-profile__secondary--danger {
  color: #b42318;
  border-color: rgba(180, 35, 24, 0.18);
}

.business-profile__card--preview {
  background: linear-gradient(180deg, #ffffff 0%, #f5faf7 100%);
}

.business-profile__preview {
  display: grid;
  justify-items: center;
  gap: 0.45rem;
  padding: 1rem;
  border: 1px solid #e2ebe5;
  border-radius: 18px;
  background: #fbfdfb;
  text-align: center;
}

.business-profile__preview-avatar {
  width: 4.1rem;
  height: 4.1rem;
  display: grid;
  place-items: center;
  overflow: hidden;
  border-radius: 999px;
  background: linear-gradient(135deg, #1f7448 0%, #2e8a59 100%);
  color: #ffffff;
  font-size: 1.25rem;
  font-weight: 800;
}

.business-profile__preview-avatar-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.business-profile__preview strong {
  color: #173927;
  font-size: 1.02rem;
}

.business-profile__preview span {
  color: #6d8175;
  font-size: 0.84rem;
}

.business-profile__meta {
  display: grid;
  gap: 0.7rem;
}

.business-profile__meta-row {
  display: flex;
  justify-content: space-between;
  gap: 0.8rem;
  padding-bottom: 0.7rem;
  border-bottom: 1px solid #e6eee8;
}

.business-profile__meta-row:last-child {
  padding-bottom: 0;
  border-bottom: 0;
}

.business-profile__meta-row span {
  color: #6d8175;
  font-size: 0.82rem;
}

.business-profile__meta-row strong {
  color: #173927;
  font-size: 0.9rem;
  text-align: right;
}

.business-subscription-overview {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  margin: -1.5rem -1.5rem 0;
  padding: 1.45rem 1.5rem;
  border-radius: 0;
  color: #ffffff;
  background:
    radial-gradient(circle at top left, rgba(255, 255, 255, 0.14), transparent 28%),
    linear-gradient(90deg, #3e9c68 0%, #2f8f5b 48%, #256342 100%);
  box-shadow: inset 0 -1px 0 rgba(255, 255, 255, 0.08);
}

.business-subscription-overview__copy,
.business-subscription-overview__billing {
  display: grid;
  gap: 0.2rem;
}

.business-subscription-overview__copy strong,
.business-subscription-overview__billing strong {
  font-size: 1.15rem;
}

.business-subscription-overview__copy span,
.business-subscription-overview__billing span,
.business-subscription-overview__billing small {
  color: rgba(255, 255, 255, 0.82);
  font-size: 0.86rem;
}

.business-subscription-overview__billing {
  min-width: 250px;
  padding: 1rem 1.1rem;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 12px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.14) 0%, rgba(255, 255, 255, 0.08) 100%);
  text-align: right;
  backdrop-filter: blur(8px);
}

.business-pricing-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
}

.business-pricing-header h2 {
  margin: 0;
  color: #245d3e;
  font-size: 2rem;
  font-weight: 800;
}

.business-pricing-header p {
  margin: 0.35rem 0 0;
  color: #75847d;
  font-size: 0.88rem;
}

.business-pricing-header__action {
  min-height: 42px;
  padding: 0.75rem 1.1rem;
  border: 0;
  border-radius: 12px;
  background: linear-gradient(135deg, #2f8f5b 0%, #245d3e 100%);
  color: #ffffff;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 10px 22px rgba(47, 143, 91, 0.18);
}

.business-pricing {
  display: grid;
  gap: 0.8rem;
  grid-template-columns: repeat(2, minmax(320px, 380px));
  align-items: stretch;
  justify-content: start;
  max-width: none;
  margin: 0;
}

.business-pricing__card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  min-height: 30rem;
  width: 100%;
  max-width: none;
  padding: 0.95rem 1rem 0.9rem;
  border: 1px solid #e8ece9;
  border-radius: 14px;
  background: #ffffff;
  box-shadow: 0 6px 18px rgba(29, 48, 37, 0.04);
  overflow: hidden;
  transition:
    transform 180ms ease,
    border-color 180ms ease,
    box-shadow 180ms ease,
    background-color 180ms ease;
  cursor: pointer;
}

.business-pricing__card::before,
.business-pricing__card::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0;
  transition: opacity 240ms ease;
}

.business-pricing__card::before {
  inset: auto auto -4.5rem -3.5rem;
  width: 13rem;
  height: 13rem;
  border-radius: 999px;
  background: radial-gradient(circle, rgba(109, 211, 146, 0.22) 0%, rgba(109, 211, 146, 0.08) 42%, transparent 72%);
  filter: blur(6px);
}

.business-pricing__card::after {
  background: linear-gradient(
    108deg,
    transparent 30%,
    rgba(255, 255, 255, 0.04) 38%,
    rgba(255, 255, 255, 0.55) 45%,
    rgba(255, 255, 255, 0.98) 50%,
    rgba(255, 255, 255, 0.55) 55%,
    rgba(255, 255, 255, 0.04) 62%,
    transparent 70%
  );
  background-size: 220% 100%;
  background-repeat: no-repeat;
  background-position: 140% 0;
  mix-blend-mode: screen;
  filter: drop-shadow(0 0 12px rgba(255, 255, 255, 0.42));
}

.business-pricing__card:hover {
  transform: translateY(-3px);
  border-color: #b8d8c3;
  background: linear-gradient(180deg, #ffffff 0%, #f4fbf6 100%);
  box-shadow: 0 14px 28px rgba(59, 130, 96, 0.12);
}

.business-pricing__card:hover::before,
.business-pricing__card:hover::after {
  opacity: 1;
}

.business-pricing__card:hover::after {
  animation: business-card-sheen 900ms cubic-bezier(0.22, 1, 0.36, 1) 1;
}

.business-pricing__top {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  align-items: flex-start;
}

.business-pricing__top h3 {
  margin: 0;
  font-size: 1.28rem;
  font-weight: 800;
  line-height: 1.15;
  color: #183524;
}

.business-pricing__subtitle {
  margin: 0.35rem 0 0;
  color: #556a60;
  font-size: 0.9rem;
  line-height: 1.45;
  max-width: 18rem;
}

.business-pricing__pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 2rem;
  padding: 0.28rem 0.85rem;
  border-radius: 999px;
  background: #e9f7ee;
  color: #2f7a50;
  font-size: 0.72rem;
  font-weight: 800;
  line-height: 1;
  white-space: nowrap;
  flex-shrink: 0;
}

.business-pricing__features {
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.5rem;
  margin: auto 0 0;
  padding: 1rem 0 0;
  list-style: none;
  border-top: 1px solid #e8eeea;
  align-content: start;
  align-self: start;
}

.business-pricing__footer {
  margin-top: 0.9rem;
  display: grid;
  gap: 0.35rem;
}

.business-pricing__features li {
  display: flex;
  align-items: flex-start;
  gap: 0.45rem;
  color: #263730;
  font-size: 0.77rem;
  line-height: 1.22;
}

.business-pricing__features i {
  color: #59a879;
  font-size: 0.82rem;
  margin-top: 0.08rem;
}

.business-pricing__cta {
  margin-top: 0;
  min-height: 34px;
  width: 100%;
  border: 1px solid #b7d5c2;
  border-radius: 999px;
  background: linear-gradient(180deg, #ffffff 0%, #eef8f2 100%);
  color: #245d3e;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
  transition:
    background-color 220ms cubic-bezier(0.22, 1, 0.36, 1),
    border-color 220ms cubic-bezier(0.22, 1, 0.36, 1),
    color 220ms cubic-bezier(0.22, 1, 0.36, 1),
    box-shadow 220ms cubic-bezier(0.22, 1, 0.36, 1),
    transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.9),
    0 1px 2px rgba(29, 48, 37, 0.08);
}

.business-pricing__card:hover .business-pricing__cta {
  border-color: #9fc7ae;
  background: linear-gradient(180deg, #fdfefe 0%, #e7f4eb 100%);
  color: #1f5739;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.88),
    0 1px 3px rgba(29, 48, 37, 0.1);
  transform: none;
}

.business-pricing__cta:active {
  transform: translateY(1px);
  border-color: #8eb79d;
  background: linear-gradient(180deg, #deeee4 0%, #d2e6da 100%);
  color: #1f5739;
  box-shadow:
    inset 0 3px 8px rgba(36, 93, 62, 0.16),
    inset 0 1px 0 rgba(255, 255, 255, 0.42);
}

.business-pricing__cta--ghost {
  border-color: #d7ddd9;
  background: #f1f3f2;
  color: #7a857f;
  cursor: default;
  box-shadow: none;
}

.business-pricing__card:hover .business-pricing__cta--ghost {
  border-color: #d7ddd9;
  background: #f1f3f2;
  color: #7a857f;
  box-shadow: none;
}

.business-pricing__cta--ghost:active {
  transform: none;
  box-shadow: none;
}

.business-pricing__cta--muted {
  color: #9aa59f;
}

.business-pricing__trial-note {
  margin: 0.35rem 0 0;
  color: #5d7868;
  font-size: 0.72rem;
  line-height: 1.3;
  text-align: center;
}

.business-payment {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(280px, 360px);
  gap: 1rem;
  align-items: start;
}

.business-payment__main,
.business-payment__summary {
  border: 1px solid #e3ebe5;
  border-radius: 18px;
  background: #ffffff;
  box-shadow: 0 8px 20px rgba(29, 48, 37, 0.05);
}

.business-payment__main {
  position: relative;
  display: grid;
  gap: 1rem;
  padding: 1rem;
}

.business-payment__loading {
  position: absolute;
  inset: 0;
  z-index: 4;
  display: grid;
  place-items: center;
  border-radius: 18px;
  background: rgba(245, 250, 247, 0.48);
  backdrop-filter: blur(10px);
}

.business-payment__loading-dots {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
}

.business-payment__loading-dots span {
  width: 0.7rem;
  height: 0.7rem;
  border-radius: 999px;
  background: linear-gradient(135deg, #6ed197 0%, #2f8f5b 100%);
  box-shadow: 0 10px 20px rgba(47, 143, 91, 0.18);
  animation: business-loading-dot 0.8s ease-in-out infinite;
}

.business-payment__loading-dots span:nth-child(2) {
  animation-delay: 0.12s;
}

.business-payment__loading-dots span:nth-child(3) {
  animation-delay: 0.24s;
}

.business-payment__steps {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  align-items: start;
  gap: 0;
  padding: 0.2rem 0.4rem 0.8rem;
}

.business-payment__step {
  position: relative;
  display: grid;
  justify-items: center;
  text-align: center;
}

.business-payment__step-marker {
  position: relative;
  z-index: 1;
  width: 3rem;
  height: 3rem;
  display: grid;
  place-items: center;
  border: 2px solid #d8e7dd;
  border-radius: 999px;
  background: #edf5f0;
  color: #9ab1a2;
  font-size: 1rem;
  font-weight: 800;
  box-shadow: 0 6px 14px rgba(29, 48, 37, 0.06);
}

.business-payment__step-marker i {
  font-size: 1rem;
  line-height: 1;
}

.business-payment__step-line {
  position: absolute;
  top: 1.5rem;
  left: 50%;
  width: 100%;
  height: 2px;
  background: #d8e7dd;
}

.business-payment__step:last-child .business-payment__step-line {
  display: none;
}

.business-payment__step p {
  margin: 0.65rem 0 0;
  color: #8aa096;
  font-size: 0.8rem;
  font-weight: 700;
  line-height: 1.3;
  max-width: 8rem;
}

.business-payment__step.is-current .business-payment__step-marker {
  border-color: #2f8f5b;
  background: #2f8f5b;
  color: #ffffff;
}

.business-payment__step.is-current p {
  color: #2f8f5b;
}

.business-payment__step.is-done .business-payment__step-marker {
  border-color: #8fcf22;
  background: #8fcf22;
  color: #ffffff;
}

.business-payment__step.is-done p {
  color: #6ea10f;
}

.business-payment__step.is-done .business-payment__step-line {
  background: #b8d78b;
}

.business-payment__panel {
  display: grid;
  gap: 0.9rem;
  padding: 0.2rem 0;
}

.business-payment__panel h3 {
  margin: 0;
  color: #173927;
  font-size: 1.18rem;
}

.business-payment__panel p {
  margin: 0;
  color: #66786f;
  font-size: 0.88rem;
  line-height: 1.5;
}

.business-payment__methods {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}

.business-payment__form {
  display: grid;
  gap: 0.85rem;
}

.business-payment__field {
  display: grid;
  gap: 0.35rem;
}

.business-payment__field span {
  color: #456252;
  font-size: 0.82rem;
  font-weight: 700;
}

.business-payment__field input {
  min-height: 44px;
  padding: 0.8rem 0.9rem;
  border: 1px solid #dbe5de;
  border-radius: 12px;
  background: #fbfdfb;
  color: #1d3025;
  font: inherit;
}

.business-payment__phone-wrap {
  position: relative;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 0;
  align-items: start;
}

.business-payment__phone-wrap input {
  width: 100%;
  border-top-left-radius: 0;
  border-bottom-left-radius: 0;
}

.business-payment__phone-country {
  position: relative;
}

.business-payment__phone-country-trigger {
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.55rem;
  min-width: 8.6rem;
  padding: 0.75rem 0.85rem;
  border: 1px solid #dbe5de;
  border-right: 0;
  border-radius: 12px 0 0 12px;
  background: #fbfdfb;
  color: #1d3025;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.business-payment__phone-country-trigger:focus {
  outline: none;
  border-color: #84b998;
  box-shadow: 0 0 0 4px rgba(47, 143, 91, 0.1);
}

.business-payment__phone-country-value {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  white-space: nowrap;
}

.business-payment__country-flag {
  font-size: 1rem;
  line-height: 1;
  border-radius: 2px;
  overflow: hidden;
}

.business-payment__phone-country-menu {
  position: absolute;
  top: calc(100% + 0.45rem);
  left: 0;
  z-index: 8;
  width: 100%;
  max-height: 15rem;
  overflow-y: auto;
  padding: 0.35rem;
  border: 1px solid #dbe5de;
  border-radius: 14px;
  background: #ffffff;
  box-shadow: 0 16px 32px rgba(24, 53, 36, 0.12);
}

.business-payment__phone-country-option {
  width: 100%;
  display: flex;
  align-items: center;
  padding: 0.7rem 0.75rem;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: #1d3025;
  font: inherit;
  cursor: pointer;
}

.business-payment__phone-country-option:hover,
.business-payment__phone-country-option.is-active {
  background: #eef8f1;
}

.business-payment__phone-country-option.is-active {
  color: #245d3e;
  font-weight: 700;
}

.business-payment__field input:focus {
  outline: none;
  border-color: #84b998;
  box-shadow: 0 0 0 4px rgba(47, 143, 91, 0.1);
}

.business-payment__field input[readonly] {
  background: #f3f6f4;
  color: #6b7c73;
  cursor: not-allowed;
}

.business-payment-country-enter-active,
.business-payment-country-leave-active {
  transition: opacity 180ms ease, transform 180ms ease;
}

.business-payment-country-enter-from,
.business-payment-country-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

.business-payment__method {
  position: relative;
  display: grid;
  justify-items: center;
  text-align: center;
  gap: 0.85rem;
  min-height: 14rem;
  padding: 1.35rem 1.15rem 1rem;
  border: 1px solid #dce6df;
  border-radius: 22px;
  background: linear-gradient(180deg, #ffffff 0%, #f8fbf9 100%);
  cursor: pointer;
  transition:
    border-color 180ms ease,
    background-color 180ms ease,
    transform 180ms ease,
    box-shadow 180ms ease;
}

.business-payment__method:hover {
  border-color: #b8d8c3;
  background: linear-gradient(180deg, #ffffff 0%, #f1f8f4 100%);
  box-shadow: 0 10px 24px rgba(29, 48, 37, 0.06);
  transform: translateY(-1px);
}

.business-payment__method-icon {
  width: 5rem;
  height: 5rem;
  display: grid;
  place-items: center;
  border-radius: 18px;
  background: linear-gradient(135deg, #e9f4ed 0%, #dff0e5 100%);
  color: #2f8f5b;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.9);
  overflow: hidden;
}

.business-payment__method--card .business-payment__method-icon {
  background: linear-gradient(135deg, #e7eefc 0%, #dae7fb 100%);
  color: #2256b1;
}

.business-payment__method-image {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  display: block;
}

.business-payment__method-copy {
  display: grid;
  justify-items: center;
  gap: 0.42rem;
  max-width: 15rem;
}

.business-payment__method-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 1.8rem;
  padding: 0.2rem 0.7rem;
  border-radius: 999px;
  background: #edf7f1;
  color: #2f8f5b;
  font-size: 0.72rem;
  font-weight: 800;
  letter-spacing: 0.02em;
}

.business-payment__method--card .business-payment__method-badge {
  background: #edf3ff;
  color: #2256b1;
}

.business-payment__method strong {
  display: block;
  color: #173927;
  font-size: 1.08rem;
}

.business-payment__method p {
  margin: 0;
  color: #65766d;
  font-size: 0.86rem;
  line-height: 1.45;
}

.business-payment__method small {
  color: #7c8c84;
  font-size: 0.77rem;
  line-height: 1.35;
}

.business-payment__method.is-selected {
  border-color: #7db691;
  background: linear-gradient(180deg, #f7fcf8 0%, #e9f6ed 100%);
  box-shadow: 0 14px 28px rgba(47, 143, 91, 0.1);
}

.business-payment__method--card.is-selected {
  border-color: #96b8ea;
  background: linear-gradient(180deg, #f8fbff 0%, #ebf2ff 100%);
  box-shadow: 0 14px 28px rgba(34, 86, 177, 0.1);
}

.business-payment__radio {
  position: absolute;
  top: 0.95rem;
  right: 0.95rem;
  width: 1.1rem;
  height: 1.1rem;
  border: 2px solid #b6c9bb;
  border-radius: 999px;
  background: #ffffff;
  flex-shrink: 0;
}

.business-payment__method.is-selected .business-payment__radio {
  border-color: #2f8f5b;
  box-shadow: inset 0 0 0 4px #2f8f5b;
}

.business-payment__method--card.is-selected .business-payment__radio {
  border-color: #2256b1;
  box-shadow: inset 0 0 0 4px #2256b1;
}

.business-payment__status-box {
  display: grid;
  gap: 0.3rem;
  padding: 1rem;
  border: 1px solid #dce6df;
  border-radius: 14px;
  background: #f8fbf9;
}

.business-payment__status-box strong {
  color: #173927;
}

.business-payment__status-box span,
.business-payment__status-box small {
  color: #65766d;
}

.business-payment__status-box--success {
  border-color: #b9d9c4;
  background: #eff8f2;
}

.business-payment__panel--success {
  position: relative;
  display: grid;
  justify-items: center;
  gap: 1.15rem;
  padding-block: 2.5rem;
  padding-inline: 1rem;
  overflow: hidden;
  border: 0;
  border-radius: 28px;
  background:
    radial-gradient(circle at top, rgba(250, 204, 21, 0.3), transparent 32%),
    radial-gradient(circle at 14% 20%, rgba(244, 114, 182, 0.22), transparent 20%),
    radial-gradient(circle at 86% 18%, rgba(56, 189, 248, 0.18), transparent 18%),
    linear-gradient(145deg, #103325 0%, #184b35 54%, #123827 100%);
  box-shadow:
    0 24px 70px rgba(12, 25, 19, 0.28),
    inset 0 1px 0 rgba(255, 255, 255, 0.12);
  text-align: center;
}

.business-payment__panel--success h3 {
  margin: 0;
  font-size: clamp(2rem, 3vw, 2.7rem);
  color: #fffdf6;
}

.business-payment__panel--success > p {
  margin: 0;
  max-width: 38rem;
  color: rgba(241, 245, 249, 0.88);
  font-size: 1.02rem;
  line-height: 1.7;
}

.business-payment__success-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 5.75rem;
  height: 5.75rem;
  border-radius: 999px;
  background: radial-gradient(circle at 30% 30%, #7ee2a8 0%, #2f8f5b 72%);
  color: #ffffff;
  box-shadow: 0 20px 45px rgba(47, 143, 91, 0.28);
}

.business-payment__success-icon i {
  font-size: 3rem;
  line-height: 1;
}

.business-payment__panel--success .business-payment__status-box {
  width: min(100%, 42rem);
  justify-items: center;
  gap: 0.55rem;
  padding: 1.35rem 1.5rem;
  border: 0;
  background: rgba(255, 255, 255, 0.1);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
}

.business-payment__panel--success .business-payment__status-box strong {
  font-size: 1.1rem;
  color: #fffdf7;
}

.business-payment__panel--success .business-payment__status-box span,
.business-payment__panel--success .business-payment__status-box small {
  text-align: center;
  color: rgba(241, 245, 249, 0.86);
}

.business-payment__success-meta {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.85rem;
  width: min(100%, 34rem);
}

.business-payment__success-meta-item {
  display: grid;
  gap: 0.3rem;
  padding: 1rem 1.1rem;
  border: 0;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.1);
  text-align: center;
}

.business-payment__success-meta-item span {
  color: rgba(226, 232, 240, 0.76);
  font-size: 0.78rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.business-payment__success-meta-item strong {
  color: #fffdf7;
  font-size: 0.95rem;
}

.business-payment__test-mode {
  display: grid;
  justify-items: center;
  gap: 0.8rem;
  padding: 2rem 1.25rem;
  border: 1px solid #d9e6dd;
  border-radius: 18px;
  background: linear-gradient(180deg, #f7fbf8 0%, #edf6f0 100%);
  text-align: center;
}

.business-payment__test-mode strong {
  color: #173927;
  font-size: 1.1rem;
}

.business-payment__test-mode p {
  margin: 0;
  max-width: 24rem;
  color: #607167;
  line-height: 1.6;
}

.business-payment__test-mode-spinner {
  width: 3rem;
  height: 3rem;
  border: 3px solid rgba(47, 143, 91, 0.16);
  border-top-color: #2f8f5b;
  border-radius: 999px;
  animation: business-spin 0.8s linear infinite;
}

.business-payment__actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.7rem;
}

.business-payment__actions--center {
  justify-content: center;
}

.business-payment__primary,
.business-payment__secondary {
  min-height: 42px;
  padding: 0.75rem 1rem;
  border-radius: 12px;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

.business-payment__primary {
  border: 0;
  background: linear-gradient(135deg, #2f8f5b 0%, #245d3e 100%);
  color: #ffffff;
}

.business-payment__secondary {
  border: 1px solid #d7e0da;
  background: #ffffff;
  color: #607167;
}

.business-payment__primary:disabled,
.business-payment__secondary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

@keyframes business-spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

@keyframes business-guide-tag-pulse {
  0%,
  100% {
    transform: scale(1);
    box-shadow: 0 10px 18px rgba(220, 38, 38, 0.22);
  }
  50% {
    transform: scale(1.08);
    box-shadow: 0 16px 30px rgba(220, 38, 38, 0.3);
  }
}

@keyframes business-guide-hero-pulse {
  0%,
  100% {
    transform: scale(1);
    box-shadow:
      0 18px 40px rgba(245, 158, 11, 0.28),
      0 0 0 10px rgba(255, 255, 255, 0.06);
  }

  50% {
    transform: scale(1.04);
    box-shadow:
      0 22px 48px rgba(245, 158, 11, 0.34),
      0 0 0 16px rgba(255, 255, 255, 0.08);
  }
}

@keyframes business-guide-confetti-float {
  0%,
  100% {
    transform: translateY(0) rotate(0deg);
  }

  50% {
    transform: translateY(10px) rotate(14deg);
  }
}

@keyframes business-guide-aura-pulse {
  0%,
  100% {
    opacity: 0.72;
    transform: translateX(-50%) scale(0.96);
  }

  50% {
    opacity: 1;
    transform: translateX(-50%) scale(1.08);
  }
}

@keyframes business-guide-spark-spin {
  0% {
    transform: rotate(0deg) scale(0.96);
  }

  50% {
    transform: rotate(180deg) scale(1.04);
  }

  100% {
    transform: rotate(360deg) scale(0.96);
  }
}

@media (prefers-reduced-motion: reduce) {
  .business-sidebar__link.business-guide-target .business-sidebar__new-tag {
    animation: none;
  }

  .business-guide__hero,
  .business-guide__confetti,
  .business-guide__aura,
  .business-guide__spark {
    animation: none;
  }
}

.business-history {
  padding: 0.5rem 0 0;
}

.business-history__table-wrap {
  overflow-x: auto;
  border: 1px solid #e6ece8;
  border-radius: 24px;
  background: #ffffff;
  box-shadow: 0 18px 34px rgba(32, 68, 48, 0.08);
}

.business-history__table {
  width: 100%;
  min-width: 860px;
  border-collapse: collapse;
}

.business-history__table th,
.business-history__table td {
  padding: 1.15rem 1.2rem;
  border-bottom: 1px solid #eef3f0;
  text-align: left;
}

.business-history__table th {
  font-size: 0.74rem;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #7b6795;
  background: linear-gradient(180deg, #fff9ff 0%, #fffefe 100%);
}

.business-history__table tbody tr:last-child td {
  border-bottom: 0;
}

.business-history__table td {
  color: #42584b;
  font-size: 0.92rem;
}

.business-history__table td strong {
  color: #173927;
}

.business-history__amount {
  color: #9a45b7;
  font-weight: 800;
}

.business-history__chip {
  display: inline-flex;
  align-items: center;
  padding: 0.42rem 0.78rem;
  border-radius: 999px;
  border: 1px solid #e3ebe6;
  background: #f8fbf9;
  color: #50655a;
  font-weight: 700;
}

.business-history__status {
  display: inline-flex;
  align-items: center;
  padding: 0.42rem 0.78rem;
  border-radius: 999px;
  background: #eaf8f0;
  color: #2f8f5b;
  font-weight: 800;
}

.business-history__date {
  display: grid;
  gap: 0.18rem;
}

.business-history__date span {
  color: #5f8f78;
  font-size: 0.8rem;
  font-weight: 700;
}

.business-history__receipt {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  border: 0;
  background: transparent;
  color: #9a45b7;
  font-weight: 800;
  cursor: pointer;
}

.business-history__empty {
  display: grid;
  justify-items: center;
  gap: 0.75rem;
  padding: 3rem 1.5rem;
  border: 1px dashed #d8e6dd;
  border-radius: 24px;
  background: linear-gradient(180deg, #fbfefc 0%, #f4faf6 100%);
  text-align: center;
}

.business-history__empty i {
  font-size: 2.2rem;
  color: #7ca58a;
}

.business-history__empty strong {
  color: #173927;
  font-size: 1.08rem;
}

.business-history__empty p {
  margin: 0;
  max-width: 28rem;
  color: #607167;
  line-height: 1.6;
}

.business-payment__summary {
  display: grid;
  gap: 0.9rem;
  padding: 1.1rem;
}

.business-payment__summary h3 {
  margin: 0;
  color: #173927;
  font-size: 1.05rem;
}

.business-payment__summary-note {
  margin: -0.2rem 0 0;
  color: #6a7b72;
  font-size: 0.8rem;
  line-height: 1.45;
}

.business-payment__receipt {
  display: grid;
  gap: 0.55rem;
  padding: 0.85rem 0.9rem;
  border: 1px solid #e8eeea;
  border-radius: 14px;
  background: #f8fbf9;
}

.business-payment__receipt-row {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  color: #6f8077;
  font-size: 0.8rem;
}

.business-payment__receipt-row strong {
  color: #173927;
  font-size: 0.82rem;
}

.business-payment__item {
  display: grid;
  grid-template-columns: 56px minmax(0, 1fr);
  gap: 0.8rem;
  align-items: start;
  padding: 0.95rem 0;
  border-top: 1px solid #edf2ee;
  border-bottom: 1px solid #edf2ee;
}

.business-payment__item-thumb {
  width: 56px;
  height: 56px;
  display: grid;
  place-items: center;
  border-radius: 14px;
  background: linear-gradient(135deg, #eaf7ef 0%, #dcefe3 100%);
  color: #2a7a50;
  font-size: 1.1rem;
  font-weight: 800;
}

.business-payment__item-copy strong {
  display: block;
  color: #173927;
  font-size: 0.92rem;
  line-height: 1.35;
}

.business-payment__item-copy span,
.business-payment__item-copy small {
  display: block;
  margin-top: 0.25rem;
  color: #6d7f75;
  font-size: 0.78rem;
  line-height: 1.4;
}

.business-payment__summary-row {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  padding-bottom: 0.75rem;
  border-bottom: 1px solid #edf2ee;
  color: #677970;
  font-size: 0.88rem;
}

.business-payment__summary-row strong {
  color: #173927;
}

.business-payment__summary-row--total {
  padding-top: 0.3rem;
  font-size: 1.05rem;
  font-weight: 700;
}

.business-payment__summary-row--total strong {
  font-size: 1.4rem;
  line-height: 1;
}

.business-payment__submit {
  min-height: 44px;
  border: 0;
  border-radius: 12px;
  background: linear-gradient(135deg, #2f8f5b 0%, #245d3e 100%);
  color: #ffffff;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

.business-modal {
  position: fixed;
  inset: 0;
  z-index: 40;
  display: grid;
  place-items: center;
  padding: 1.25rem;
  background: rgba(0, 0, 0, 0.35);
  will-change: opacity;
}

.business-modal__card {
  width: min(100%, 28rem);
  display: grid;
  gap: 0.9rem;
  padding: 1.25rem;
  border: 1px solid #d7dfd9;
  border-radius: 12px;
  background: #ffffff;
  box-shadow: 0 14px 30px rgba(0, 0, 0, 0.16);
  transform-origin: center;
  will-change: transform, opacity;
}

.business-modal__copy h2 {
  margin: 0;
  color: #163726;
  font-size: 1.2rem;
  font-weight: 800;
}

.business-modal__copy p {
  margin: 0.35rem 0 0;
  color: #607268;
  font-size: 0.9rem;
  line-height: 1.5;
}

.business-modal__note {
  color: #73837b;
  font-size: 0.8rem;
}

.business-help-modal {
  width: min(100%, 34rem);
}

.business-help-modal__grid {
  display: grid;
  gap: 0.8rem;
  margin-top: 0.2rem;
}

.business-help-modal__item {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 0.8rem;
  align-items: start;
  padding: 0.95rem 1rem;
  border: 1px solid #dfe9e2;
  border-radius: 16px;
  background: linear-gradient(180deg, #f8fcf9 0%, #f2f8f4 100%);
}

.business-help-modal__item i {
  display: grid;
  place-items: center;
  width: 2.2rem;
  height: 2.2rem;
  border-radius: 999px;
  background: rgba(31, 116, 72, 0.12);
  color: #1f7448;
  font-size: 1rem;
}

.business-help-modal__item strong {
  display: block;
  margin-bottom: 0.2rem;
  color: #173927;
  font-size: 0.95rem;
}

.business-help-modal__item span {
  display: block;
  color: #607167;
  font-size: 0.88rem;
  line-height: 1.5;
}

.business-loading-screen {
  position: absolute;
  inset: 0;
  z-index: 45;
  display: grid;
  place-items: center;
  background: rgba(243, 249, 245, 0.36);
  backdrop-filter: blur(12px);
}

.business-loading-screen__content {
  display: grid;
  justify-items: center;
  gap: 0.7rem;
}

.business-loading-screen__dots {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
}

.business-loading-screen__dots span {
  width: 0.7rem;
  height: 0.7rem;
  border-radius: 999px;
  background: linear-gradient(135deg, #6ed197 0%, #2f8f5b 100%);
  box-shadow: 0 10px 20px rgba(47, 143, 91, 0.18);
  animation: business-loading-dot 0.8s ease-in-out infinite;
}

.business-loading-screen__dots span:nth-child(2) {
  animation-delay: 0.12s;
}

.business-loading-screen__dots span:nth-child(3) {
  animation-delay: 0.24s;
}

.business-loading-screen__content p {
  margin: 0;
  color: #245d3e;
  font-size: 0.92rem;
  font-weight: 700;
  letter-spacing: 0.01em;
}

.business-modal__actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.6rem;
}

.business-modal__button {
  min-height: 40px;
  padding: 0.65rem 1rem;
  border-radius: 10px;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
  transition:
    transform 180ms ease,
    box-shadow 180ms ease,
    background-color 180ms ease,
    border-color 180ms ease,
    color 180ms ease;
}

.business-modal__button--secondary {
  border: 1px solid #d6ddd8;
  background: #ffffff;
  color: #5f7168;
}

.business-modal__button--primary {
  border: 1px solid #2e7d53;
  background: #2f8f5b;
  color: #ffffff;
  box-shadow: none;
}

.business-modal__button:hover {
  transform: translateY(-1px);
}

.business-trial-modal-enter-active,
.business-trial-modal-leave-active {
  transition: opacity 280ms cubic-bezier(0.22, 1, 0.36, 1);
}

.business-trial-modal-enter-from,
.business-trial-modal-leave-to {
  opacity: 0;
}

.business-trial-modal-enter-from .business-modal__card,
.business-trial-modal-leave-to .business-modal__card {
  opacity: 0;
  transform: translateY(14px) scale(0.97);
}

.business-trial-modal-enter-active .business-modal__card,
.business-trial-modal-leave-active .business-modal__card {
  transition:
    opacity 280ms cubic-bezier(0.22, 1, 0.36, 1),
    transform 280ms cubic-bezier(0.22, 1, 0.36, 1);
}

@keyframes business-card-sheen {
  0% {
    background-position: 140% 0;
  }

  100% {
    background-position: -120% 0;
  }
}

@keyframes business-loading-dot {
  0%,
  100% {
    transform: translateY(0);
    opacity: 0.45;
  }

  50% {
    transform: translateY(-6px);
    opacity: 1;
  }
}

.business-payment-enter-active,
.business-payment-leave-active {
  transition:
    opacity 240ms cubic-bezier(0.22, 1, 0.36, 1),
    transform 240ms cubic-bezier(0.22, 1, 0.36, 1);
}

.business-payment-enter-from,
.business-payment-leave-to {
  opacity: 0;
  transform: translateY(16px) scale(0.99);
}

.business-summary__card,
.business-results__card {
  padding: 1.2rem;
  border: 1px solid #dce7df;
  border-radius: 20px;
  background: #ffffff;
}

.business-results__card p {
  margin: 0.65rem 0 0;
  color: #617267;
  line-height: 1.7;
}

@media (max-width: 1080px) {
  .business-workspace {
    grid-template-columns: 1fr;
  }

  .business-dashboard-analytics__hero,
  .business-dashboard-analytics__donut-wrap {
    grid-template-columns: 1fr;
    flex-direction: column;
  }

  .business-dashboard-analytics__progress,
  .business-dashboard-analytics__grid {
    grid-template-columns: 1fr;
  }

  .business-dashboard-analytics__panel--trend {
    grid-row: auto;
  }

  .business-sidebar {
    position: static;
    top: auto;
    height: auto;
    grid-template-columns: 1fr;
    border-right: 0;
    border-bottom: 1px solid #d9e4dc;
    overflow: visible;
  }

  .business-sidebar__rail {
    display: none;
  }

  .business-summary,
  .business-results,
  .business-dashboard-analytics__progress,
  .business-dashboard-analytics__grid,
  .business-pricing,
  .business-applicants__highlights,
  .business-applicants__grid,
  .business-template-builder,
  .business-job-post__highlights,
  .business-job-post__grid {
    grid-template-columns: 1fr;
  }

  .business-profile__grid,
  .business-profile__form {
    grid-template-columns: 1fr;
  }

  .business-profile__avatar-section {
    grid-template-columns: 1fr;
    justify-items: start;
  }

  .business-profile__avatar-actions {
    justify-content: flex-start;
  }

  .business-payment {
    grid-template-columns: 1fr;
  }

  .business-payment__methods {
    grid-template-columns: 1fr;
  }

  .business-template-builder__toolbar {
    grid-template-columns: 1fr;
  }

  .business-template-builder__toolbar-actions {
    flex-direction: column;
    align-items: stretch;
  }

  .business-template-builder__select-wrap {
    min-width: 0;
  }

  .business-payment__steps {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    row-gap: 1rem;
  }

  .business-pricing__card {
    min-height: auto;
  }

  .business-pricing__features {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 720px) {
  .business-subscription-overview,
  .business-pricing-header,
  .business-navbar,
  .business-applicants__lead,
  .business-hero,
  .business-template-builder__hero,
  .business-job-post__lead,
  .business-profile__header,
  .business-profile__actions {
    flex-direction: column;
    align-items: stretch;
  }

  .business-content {
    padding: 1rem;
  }

  .business-payment__actions {
    flex-direction: column;
  }

  .business-guide__actions {
    flex-direction: column;
  }

  .business-payment__panel--success {
    padding-inline: 0.85rem;
  }

  .business-payment__success-meta {
    grid-template-columns: 1fr;
  }

  .business-template-builder__question-top,
  .business-template-preview__topbar,
  .business-template-preview__question-head {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
