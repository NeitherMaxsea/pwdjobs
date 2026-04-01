<script setup>
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import { computed, ref } from 'vue'
import {
  restoreDeletedUserHistoryRecord,
  updateDeletedUserArchiveState,
} from '@/lib/auth'

const props = defineProps({
  records: {
    type: Array,
    default: () => [],
  },
})

const searchValue = ref('')
const archiveFilter = ref('active')
const actionNotice = ref(null)
const activeActionId = ref('')
const activeActionType = ref('')

const formatDate = (value) => {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Not set'
  return date.toLocaleString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

const setActionNotice = (kind, message) => {
  actionNotice.value = { kind, message }

  if (typeof window !== 'undefined') {
    window.clearTimeout(setActionNotice.timerId)
    setActionNotice.timerId = window.setTimeout(() => {
      actionNotice.value = null
    }, 2600)
  }
}

setActionNotice.timerId = 0

const filteredRecords = computed(() => {
  const search = String(searchValue.value || '').trim().toLowerCase()

  return (Array.isArray(props.records) ? props.records : [])
    .filter((record) => {
      if (archiveFilter.value === 'active') return record?.archived !== true
      if (archiveFilter.value === 'archived') return record?.archived === true
      return true
    })
    .filter((record) => {
      if (!search) return true

      return [
        record?.name,
        record?.email,
        record?.role,
        record?.status,
      ]
        .map((value) => String(value || '').toLowerCase())
        .some((value) => value.includes(search))
    })
})

const isBusy = (recordId, actionType) =>
  activeActionId.value === recordId && activeActionType.value === actionType

const handleArchiveToggle = async (record) => {
  const recordId = String(record?.id || '').trim()
  if (!recordId) return

  activeActionId.value = recordId
  activeActionType.value = 'archive'

  try {
    const nextArchived = record?.archived !== true
    await updateDeletedUserArchiveState(recordId, nextArchived)
    setActionNotice('success', nextArchived ? 'User moved to archived history.' : 'User moved back to active history.')
  } catch (error) {
    setActionNotice('error', error instanceof Error ? error.message : 'Unable to update the archive state right now.')
  } finally {
    activeActionId.value = ''
    activeActionType.value = ''
  }
}

const handleRestore = async (record) => {
  const recordId = String(record?.id || '').trim()
  if (!recordId || String(record?.status || '').trim().toLowerCase() === 'restored') return

  activeActionId.value = recordId
  activeActionType.value = 'restore'

  try {
    await restoreDeletedUserHistoryRecord(recordId)
    setActionNotice('success', `${record?.name || 'User'} has been restored.`)
  } catch (error) {
    setActionNotice('error', error instanceof Error ? error.message : 'Unable to restore this deleted user right now.')
  } finally {
    activeActionId.value = ''
    activeActionType.value = ''
  }
}
</script>

<template>
  <section class="deleted-history">
    <header class="deleted-history__header">
      <div>
        <h2>History Delection User</h2>
        <p>Deleted user list with quick restore and archive controls.</p>
      </div>

      <div class="deleted-history__top-right">
        <button
          type="button"
          class="deleted-history__filter"
          :class="{ 'is-active': archiveFilter === 'active' }"
          @click="archiveFilter = 'active'"
        >
          Active
        </button>
        <button
          type="button"
          class="deleted-history__filter"
          :class="{ 'is-active': archiveFilter === 'archived' }"
          @click="archiveFilter = 'archived'"
        >
          Archived
        </button>
      </div>
    </header>

    <div class="deleted-history__toolbar">
      <label class="deleted-history__search">
        <i class="bi bi-search" aria-hidden="true" />
        <input
          v-model="searchValue"
          type="search"
          placeholder="Search deleted user"
        >
      </label>
    </div>

    <div v-if="filteredRecords.length" class="deleted-history__list">
      <article
        v-for="record in filteredRecords"
        :key="record.id"
        class="deleted-history__card"
      >
        <div class="deleted-history__main">
          <div class="deleted-history__identity">
            <div class="deleted-history__avatar">
              {{ String(record?.name || 'DU').trim().slice(0, 2).toUpperCase() }}
            </div>

            <div class="deleted-history__copy">
              <strong>{{ record.name || 'Deleted user' }}</strong>
              <span>{{ record.email || 'No email' }}</span>
            </div>
          </div>

          <div class="deleted-history__meta">
            <span class="deleted-history__pill">{{ record.role || 'user' }}</span>
            <span class="deleted-history__pill" :class="record.status === 'restored' ? 'is-restored' : 'is-deleted'">
              {{ record.status || 'deleted' }}
            </span>
            <span v-if="record.auth_state" class="deleted-history__pill is-muted">
              Auth: {{ record.auth_state }}
            </span>
            <span class="deleted-history__date">Deleted {{ formatDate(record.deleted_at) }}</span>
          </div>
        </div>

        <div class="deleted-history__actions">
          <button
            type="button"
            class="deleted-history__action deleted-history__action--restore"
            :disabled="isBusy(record.id, 'restore') || record.status === 'restored'"
            @click="handleRestore(record)"
          >
            <span v-if="isBusy(record.id, 'restore')" class="spinner-border spinner-border-sm" aria-hidden="true" />
            <template v-else>Restore</template>
          </button>

          <button
            type="button"
            class="deleted-history__action deleted-history__action--archive"
            :disabled="isBusy(record.id, 'archive')"
            @click="handleArchiveToggle(record)"
          >
            <span v-if="isBusy(record.id, 'archive')" class="spinner-border spinner-border-sm" aria-hidden="true" />
            <template v-else>{{ record.archived ? 'Unarchive' : 'Archive' }}</template>
          </button>
        </div>
      </article>
    </div>

    <div v-else class="deleted-history__empty">
      No deleted user history yet.
    </div>

    <transition name="history-toast">
      <div
        v-if="actionNotice"
        class="deleted-history__toast"
        :class="`is-${actionNotice.kind}`"
        role="status"
        aria-live="polite"
      >
        <div class="deleted-history__toast-icon">
          <i :class="actionNotice.kind === 'error' ? 'bi bi-exclamation-lg' : 'bi bi-check-lg'" aria-hidden="true" />
        </div>
        <div class="deleted-history__toast-copy">
          <strong>{{ actionNotice.kind === 'error' ? 'Action failed' : 'Done' }}</strong>
          <span>{{ actionNotice.message }}</span>
        </div>
      </div>
    </transition>
  </section>
</template>

<style scoped>
.deleted-history {
  display: grid;
  gap: 1rem;
  font-family: "Inter", "Segoe UI", sans-serif;
}

.deleted-history__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
}

.deleted-history__header h2 {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 700;
  color: #133122;
}

.deleted-history__header p {
  margin: 0.35rem 0 0;
  color: #678071;
}

.deleted-history__top-right {
  display: inline-flex;
  align-items: center;
  gap: 0.65rem;
}

.deleted-history__filter {
  border: 1px solid rgba(24, 79, 53, 0.12);
  background: #fff;
  color: #335645;
  border-radius: 999px;
  padding: 0.65rem 1rem;
  font-weight: 600;
}

.deleted-history__filter.is-active {
  background: linear-gradient(135deg, #1d8b5b, #2ba06d);
  color: #fff;
  border-color: transparent;
  box-shadow: 0 18px 34px rgba(29, 139, 91, 0.2);
}

.deleted-history__toolbar {
  display: flex;
  justify-content: flex-start;
}

.deleted-history__search {
  min-width: min(100%, 360px);
  display: inline-flex;
  align-items: center;
  gap: 0.65rem;
  padding: 0.8rem 1rem;
  border-radius: 16px;
  background: #fff;
  border: 1px solid rgba(24, 79, 53, 0.08);
  box-shadow: 0 16px 32px rgba(22, 58, 40, 0.07);
}

.deleted-history__search i {
  color: #6c8977;
}

.deleted-history__search input {
  border: 0;
  outline: 0;
  width: 100%;
  background: transparent;
  color: #143121;
}

.deleted-history__list {
  display: grid;
  gap: 0.9rem;
}

.deleted-history__card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 1.1rem 1.15rem;
  border-radius: 22px;
  background: rgba(255, 255, 255, 0.92);
  border: 1px solid rgba(26, 81, 55, 0.08);
  box-shadow: 0 16px 36px rgba(16, 53, 35, 0.08);
}

.deleted-history__main {
  min-width: 0;
  display: grid;
  gap: 0.8rem;
}

.deleted-history__identity {
  display: flex;
  align-items: center;
  gap: 0.9rem;
}

.deleted-history__avatar {
  width: 2.8rem;
  height: 2.8rem;
  display: grid;
  place-items: center;
  border-radius: 16px;
  background: linear-gradient(135deg, #3bba86, #27895f);
  color: #fff;
  font-weight: 700;
}

.deleted-history__copy {
  min-width: 0;
  display: grid;
  gap: 0.22rem;
}

.deleted-history__copy strong {
  color: #163a29;
}

.deleted-history__copy span,
.deleted-history__date {
  color: #6d8374;
}

.deleted-history__meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.55rem;
}

.deleted-history__pill {
  display: inline-flex;
  align-items: center;
  padding: 0.35rem 0.7rem;
  border-radius: 999px;
  background: #eef6f0;
  color: #27513d;
  font-size: 0.82rem;
  font-weight: 600;
}

.deleted-history__pill.is-deleted {
  background: #fff3f1;
  color: #b54c43;
}

.deleted-history__pill.is-restored {
  background: #ebf8f1;
  color: #18774d;
}

.deleted-history__pill.is-muted {
  background: #f3f6f4;
  color: #708478;
}

.deleted-history__actions {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.7rem;
}

.deleted-history__action {
  min-width: 108px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  border: 0;
  border-radius: 14px;
  padding: 0.78rem 1rem;
  font-weight: 700;
}

.deleted-history__action:disabled {
  opacity: 0.62;
  cursor: not-allowed;
}

.deleted-history__action--restore {
  background: linear-gradient(135deg, #1f965f, #36af77);
  color: #fff;
}

.deleted-history__action--archive {
  background: #f3f6f4;
  color: #305744;
}

.deleted-history__empty {
  padding: 2.1rem 1.25rem;
  border-radius: 22px;
  background: rgba(255, 255, 255, 0.88);
  border: 1px dashed rgba(38, 96, 68, 0.18);
  color: #678071;
  text-align: center;
}

.deleted-history__toast {
  position: fixed;
  left: 1.5rem;
  bottom: 1.5rem;
  display: inline-flex;
  align-items: center;
  gap: 0.9rem;
  max-width: min(92vw, 400px);
  padding: 0.95rem 1rem;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.96);
  border: 1px solid rgba(29, 105, 70, 0.08);
  box-shadow: 0 18px 40px rgba(16, 53, 35, 0.14);
  backdrop-filter: blur(16px);
  z-index: 2600;
}

.deleted-history__toast.is-error {
  border-color: rgba(196, 89, 89, 0.16);
}

.deleted-history__toast-icon {
  width: 2.3rem;
  height: 2.3rem;
  display: grid;
  place-items: center;
  border-radius: 999px;
  background: #ebf8f1;
  color: #18774d;
  flex-shrink: 0;
}

.deleted-history__toast.is-error .deleted-history__toast-icon {
  background: #fff1f1;
  color: #bf4f4f;
}

.deleted-history__toast-copy {
  display: grid;
  gap: 0.2rem;
}

.deleted-history__toast-copy strong {
  color: #153726;
}

.deleted-history__toast-copy span {
  color: #607769;
}

.history-toast-enter-active,
.history-toast-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.history-toast-enter-from,
.history-toast-leave-to {
  opacity: 0;
  transform: translateY(12px);
}

@media (max-width: 900px) {
  .deleted-history__header,
  .deleted-history__card {
    flex-direction: column;
    align-items: stretch;
  }

  .deleted-history__top-right,
  .deleted-history__actions {
    width: 100%;
  }

  .deleted-history__actions {
    justify-content: stretch;
  }

  .deleted-history__action {
    flex: 1 1 0;
  }
}
</style>
