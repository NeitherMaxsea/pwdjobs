import { collection, getDocs } from 'firebase/firestore'
import logoPwd from '@/assets/logo-pwd.png'
import { db } from '@/firebase'
import { mediaUrl } from '@/lib/media'

const JOBS_COLLECTION = 'jobs'
const JOBS_STORAGE_KEY = 'pwdFrontendJobs'
const LEGACY_JOBS_STORAGE_KEY = 'pwdFrontendMockJobs'

const cloneJson = (value) => JSON.parse(JSON.stringify(value))
const text = (value) => String(value || '').trim()

const seedJobs = () => ([
  {
    id: 'job-1',
    title: 'Administrative Assistant',
    companyName: 'Inclusive Business Solutions',
    logoUrl: logoPwd,
    location: 'Dasmarinas City, Cavite',
    category: 'Administration',
    type: 'Full-time',
    description: 'Support records handling, scheduling, and document preparation for a growing inclusive operations team.',
    setup: 'Hybrid',
    vacancies: 2,
    salary: 'PHP 18,000 - 22,000',
    disabilityType: 'Physical Disability',
    qualifications: ['Organized with strong filing skills', 'Comfortable with email and spreadsheets'],
    responsibilities: ['Prepare reports and daily updates', 'Coordinate schedules and internal requests'],
    languages: 'English, Filipino',
    preferredAgeRange: '21 - 45 years old',
    createdAt: '2026-03-29T08:00:00.000Z',
    status: 'open',
  },
  {
    id: 'job-2',
    title: 'Customer Support Associate',
    companyName: 'AccessWorks Contact Center',
    logoUrl: logoPwd,
    location: 'Remote',
    category: 'Customer Support',
    type: 'Full-time',
    description: 'Handle chat and email support requests with a focus on accessibility and empathy.',
    setup: 'Remote',
    vacancies: 4,
    salary: 'PHP 20,000 - 24,000',
    disabilityType: 'Deaf and Hard of Hearing Individuals',
    qualifications: ['Strong written communication', 'Basic ticketing system familiarity'],
    responsibilities: ['Respond to inbound customer concerns', 'Document every ticket clearly'],
    languages: 'English, Filipino',
    preferredAgeRange: '20 - 40 years old',
    createdAt: '2026-03-28T13:20:00.000Z',
    status: 'open',
  },
  {
    id: 'job-3',
    title: 'Data Encoder',
    companyName: 'Metro South Cooperative',
    logoUrl: logoPwd,
    location: 'Imus City, Cavite',
    category: 'Data Entry',
    type: 'Contract',
    description: 'Encode customer records, validate entries, and help maintain accurate internal databases.',
    setup: 'On-site',
    vacancies: 3,
    salary: 'PHP 16,000 - 19,000',
    disabilityType: 'Visually Impaired',
    qualifications: ['Attention to detail', 'Fast typing and accuracy'],
    responsibilities: ['Encode and verify records', 'Raise discrepancies for review'],
    languages: 'English, Filipino',
    preferredAgeRange: '18 - 35 years old',
    createdAt: '2026-03-27T15:40:00.000Z',
    status: 'open',
  },
])

const readStorage = (key, fallback) => {
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return cloneJson(fallback)
    const parsed = JSON.parse(raw)
    return parsed ?? cloneJson(fallback)
  } catch {
    return cloneJson(fallback)
  }
}

const writeStorage = (key, value) => {
  window.localStorage.setItem(key, JSON.stringify(value))
}

const normalizeJobRecord = (raw) => {
  const id = text(raw?.id)
  const title = text(raw?.title)
  if (!id || !title) return null

  return {
    id,
    title,
    companyName: text(raw?.companyName || raw?.company_name || raw?.company || raw?.department || 'Company'),
    logoUrl: mediaUrl(raw?.logoUrl || raw?.profileImageUrl || ''),
    location: text(raw?.location || 'Not specified'),
    category: text(raw?.category || 'General'),
    type: text(raw?.type || 'Open'),
    description: text(raw?.description || 'No description provided.'),
    setup: text(raw?.setup || raw?.type || 'On-site'),
    vacancies: Math.max(1, Number(raw?.vacancies || 1) || 1),
    salary: text(raw?.salary || 'Negotiable'),
    disabilityType: text(raw?.disabilityType || raw?.disability || 'PWD-friendly'),
    qualifications: Array.isArray(raw?.qualifications) ? raw.qualifications : raw?.qualifications || [],
    responsibilities: Array.isArray(raw?.responsibilities) ? raw.responsibilities : raw?.responsibilities || [],
    languages: raw?.languages || raw?.language || [],
    preferredAgeRange: text(raw?.preferredAgeRange || raw?.preferred_age_range || 'Not specified'),
    createdAt: text(raw?.createdAt || raw?.created_at || raw?.postedAt || ''),
    status: text(raw?.status || 'open').toLowerCase() === 'closed' ? 'closed' : 'open',
  }
}

const sortJobs = (jobs) =>
  [...jobs].sort((left, right) => {
    const leftTime = Date.parse(String(left?.createdAt || '')) || 0
    const rightTime = Date.parse(String(right?.createdAt || '')) || 0
    return rightTime - leftTime
  })

const getFallbackJobs = () => {
  const legacyJobs = readStorage(LEGACY_JOBS_STORAGE_KEY, [])
  const localJobs = Array.isArray(legacyJobs) && legacyJobs.length ? legacyJobs : readStorage(JOBS_STORAGE_KEY, [])
  const seededJobs = Array.isArray(localJobs) && localJobs.length ? localJobs : seedJobs()
  const normalizedJobs = seededJobs.map(normalizeJobRecord).filter(Boolean)

  writeStorage(JOBS_STORAGE_KEY, normalizedJobs)
  if (window.localStorage.getItem(LEGACY_JOBS_STORAGE_KEY)) {
    window.localStorage.removeItem(LEGACY_JOBS_STORAGE_KEY)
  }

  return sortJobs(normalizedJobs)
}

export const getPublicJobs = async () => {
  try {
    const snapshot = await getDocs(collection(db, JOBS_COLLECTION))
    const firestoreJobs = snapshot.docs
      .map((entry) => normalizeJobRecord({ id: entry.id, ...entry.data() }))
      .filter(Boolean)

    if (firestoreJobs.length) {
      const normalizedJobs = sortJobs(firestoreJobs)
      writeStorage(JOBS_STORAGE_KEY, normalizedJobs)
      return normalizedJobs
    }
  } catch {
    // Fall back to frontend-stored jobs when Firestore has no public jobs yet.
  }

  return getFallbackJobs()
}
