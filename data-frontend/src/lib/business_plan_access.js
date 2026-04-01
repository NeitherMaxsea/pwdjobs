export const ADMIN_PLAN_CATALOG_STORAGE_KEY = 'adminPlanCatalog'
export const PREMIUM_PLAN_ID = 'plan-premium'
export const PREMIUM_PLAN_NAME = 'Premium Plan'

export const BUSINESS_MODULE_CATALOG = [
  { id: 'dashboard', label: 'Dashboard', group: 'Workspace' },
  { id: 'user-management', label: 'User Management', group: 'Hiring' },
  { id: 'create-employee', label: 'Create Employee', group: 'Hiring' },
  { id: 'permission-rules', label: 'Permission Rules', group: 'Security' },
  { id: 'role-access', label: 'Role Access', group: 'Security' },
  { id: 'attendance-monitoring', label: 'Attendance Monitoring', group: 'Attendance' },
  { id: 'attendance-reports', label: 'Attendance Reports', group: 'Attendance' },
  { id: 'training-templates', label: 'Training Templates', group: 'Assessment' },
  { id: 'assessment-templates', label: 'Assessment Templates', group: 'Assessment' },
]

const BUSINESS_MODULE_IDS = new Set(BUSINESS_MODULE_CATALOG.map((module) => module.id))

export const DEFAULT_PREMIUM_MODULE_ACCESS = BUSINESS_MODULE_CATALOG.map((module) => module.id)

export const isPremiumPlanRecord = (plan) =>
  String(plan?.id || '').trim() === PREMIUM_PLAN_ID
  || String(plan?.name || '').trim().toLowerCase() === PREMIUM_PLAN_NAME.toLowerCase()

export const normalizePlanModuleAccess = (plan) => {
  if (Array.isArray(plan?.moduleAccess)) {
    return [...new Set(
      plan.moduleAccess
        .map((value) => String(value || '').trim())
        .filter((value) => BUSINESS_MODULE_IDS.has(value)),
    )]
  }

  return isPremiumPlanRecord(plan) ? [...DEFAULT_PREMIUM_MODULE_ACCESS] : []
}

export const normalizePlanRecord = (plan) => ({
  ...plan,
  moduleAccess: normalizePlanModuleAccess(plan),
})

export const resolvePremiumPlanRecord = (plans = []) =>
  plans.find((plan) => isPremiumPlanRecord(plan)) || null
