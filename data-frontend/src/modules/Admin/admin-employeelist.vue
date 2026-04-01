<script setup>
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import AdminSimpleModal from '@/modules/Admin/admin-simple-modal.vue'
import {
  deleteEmployerAccountRecord,
  updateEmployerAdminDetails,
  updateEmployerApprovalStatus,
  updateEmployerSortOrders,
} from '@/lib/auth'

const props = defineProps({
  employees: {
    type: Array,
    default: () => [],
  },
})

const employeeSearch = ref('')
const employeeStatusFilter = ref('all')
const activeModal = ref('')
const selectedEmployee = ref(null)
const editEmployeeStatus = ref('pending')
const modalError = ref('')
const isSubmitting = ref(false)
const actionNotice = ref(null)
const deletingEmployeeIds = ref([])
const employeeEditForm = ref({
  company_name: '',
  company_contact_number: '',
  company_location: '',
  company_category: '',
})
const draggedEmployeeId = ref('')
const draggedOverEmployeeId = ref('')
const previewEmployeeOrderIds = ref([])
const isDeleteDropZoneActive = ref(false)
const isSavingEmployeeOrder = ref(false)
const isDraggingEmployee = ref(false)
const freshEmployeeIds = ref([])
let freshEmployeeTimer = 0
let actionNoticeTimer = 0
let hasInitializedEmployees = false

const normalizeStatusValue = (value) => String(value || '').trim().toLowerCase()

const employeeDisplayName = (record) =>
  String(
    record?.company_name
    || record?.name
    || record?.user?.name
    || 'Employee',
  ).trim()

const employeeEmail = (record) =>
  String(record?.email || record?.user?.email || 'No email').trim() || 'No email'

const employeeInitials = (record) => {
  const parts = employeeDisplayName(record)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)

  if (!parts.length) return 'EM'
  return parts.map((part) => part.charAt(0).toUpperCase()).join('')
}

const formatEmployeeDate = (value) => {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Not set'
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  })
}

const employeeRecordId = (record) => String(record?.id || '').trim()

const findEmployeeById = (employeeId) =>
  (Array.isArray(props.employees) ? props.employees : []).find((record) => employeeRecordId(record) === employeeId) || null

const reorderEmployeeRows = (rows, sourceEmployeeId, targetEmployeeId) => {
  const nextRows = [...rows]
  const sourceIndex = nextRows.findIndex((record) => employeeRecordId(record) === sourceEmployeeId)
  const targetIndex = nextRows.findIndex((record) => employeeRecordId(record) === targetEmployeeId)

  if (sourceIndex < 0 || targetIndex < 0 || sourceIndex === targetIndex) {
    return nextRows
  }

  const [movedEmployee] = nextRows.splice(sourceIndex, 1)
  nextRows.splice(targetIndex, 0, movedEmployee)
  return nextRows
}

const sortEmployeeRows = (rows) =>
  [...rows].sort((left, right) => {
    const leftOrder = Number(left?.sort_order)
    const rightOrder = Number(right?.sort_order)
    const leftHasOrder = Number.isFinite(leftOrder)
    const rightHasOrder = Number.isFinite(rightOrder)

    if (leftHasOrder && rightHasOrder && leftOrder !== rightOrder) {
      return leftOrder - rightOrder
    }

    if (leftHasOrder !== rightHasOrder) {
      return leftHasOrder ? -1 : 1
    }

    const leftTime = Date.parse(left?.created_at || '') || 0
    const rightTime = Date.parse(right?.created_at || '') || 0
    return rightTime - leftTime
  })

const allEmployeesOrdered = computed(() =>
  sortEmployeeRows(Array.isArray(props.employees) ? props.employees : []),
)

const allEmployeesPreviewOrdered = computed(() => {
  if (!previewEmployeeOrderIds.value.length) return allEmployeesOrdered.value

  const orderedMap = new Map(
    allEmployeesOrdered.value.map((record) => [employeeRecordId(record), record]),
  )

  const previewRows = previewEmployeeOrderIds.value
    .map((id) => orderedMap.get(id))
    .filter(Boolean)

  const previewIdSet = new Set(previewRows.map((record) => employeeRecordId(record)))
  const remainingRows = allEmployeesOrdered.value.filter((record) => !previewIdSet.has(employeeRecordId(record)))

  return [...previewRows, ...remainingRows]
})

const filteredEmployees = computed(() => {
  const rows = allEmployeesPreviewOrdered.value
  const search = String(employeeSearch.value || '').trim().toLowerCase()
  const status = String(employeeStatusFilter.value || 'all').trim().toLowerCase()

  return rows
    .filter((record) => !deletingEmployeeIds.value.includes(employeeRecordId(record)))
    .filter((record) => {
      const matchesSearch = !search || [
        employeeDisplayName(record),
        employeeEmail(record),
        record?.company_contact_number,
        record?.company_location,
        record?.company_category,
      ]
        .map((value) => String(value || '').toLowerCase())
        .some((value) => value.includes(search))

      const matchesStatus = status === 'all' || normalizeStatusValue(record?.approval_status) === status
      return matchesSearch && matchesStatus
    })
})

const clearFreshEmployeeTimer = () => {
  if (typeof window === 'undefined' || !freshEmployeeTimer) return
  window.clearTimeout(freshEmployeeTimer)
  freshEmployeeTimer = 0
}

const clearActionNoticeTimer = () => {
  if (typeof window === 'undefined' || !actionNoticeTimer) return
  window.clearTimeout(actionNoticeTimer)
  actionNoticeTimer = 0
}

const queueFreshEmployees = (ids) => {
  if (!ids.length) return

  freshEmployeeIds.value = [...new Set([...freshEmployeeIds.value, ...ids])]
  clearFreshEmployeeTimer()

  if (typeof window !== 'undefined') {
    freshEmployeeTimer = window.setTimeout(() => {
      freshEmployeeIds.value = []
    }, 2200)
  }
}

const isFreshEmployee = (record) =>
  freshEmployeeIds.value.includes(employeeRecordId(record))

watch(
  () => (Array.isArray(props.employees) ? props.employees.map(employeeRecordId).filter(Boolean) : []),
  (nextIds, previousIds = []) => {
    previewEmployeeOrderIds.value = []
    deletingEmployeeIds.value = deletingEmployeeIds.value.filter((id) => nextIds.includes(id))

    if (!hasInitializedEmployees) {
      hasInitializedEmployees = true
      return
    }

    const previousIdSet = new Set(previousIds)
    const newIds = nextIds.filter((id) => !previousIdSet.has(id))
    queueFreshEmployees(newIds)
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  clearFreshEmployeeTimer()
  clearActionNoticeTimer()
})

const employeeModalTitle = computed(() => {
  if (activeModal.value === 'view') return 'Employee Details'
  if (activeModal.value === 'edit') return 'Edit Employee'
  if (activeModal.value === 'disable') return 'Disable Employee'
  if (activeModal.value === 'delete') return 'Delete Employee'
  return 'Employee'
})

const employeeModalSubtitle = computed(() => {
  const employee = selectedEmployee.value
  if (!employee) return ''

  if (activeModal.value === 'view') {
    return `Review the account information for ${employeeDisplayName(employee)}.`
  }

  if (activeModal.value === 'edit') {
    return `Update the profile details for ${employeeDisplayName(employee)}.`
  }

  if (activeModal.value === 'disable') {
    return `This will block ${employeeDisplayName(employee)} from using the account.`
  }

  if (activeModal.value === 'delete') {
    return `This will permanently delete ${employeeDisplayName(employee)} from the platform.`
  }

  return ''
})

const employeeDetailRows = computed(() => {
  const employee = selectedEmployee.value
  if (!employee) return []

  return [
    { label: 'Name', value: employeeDisplayName(employee) },
    { label: 'Email', value: employeeEmail(employee) },
    { label: 'Contact', value: employee?.company_contact_number || 'Not set' },
    { label: 'Status', value: employee?.approval_status || 'pending' },
    { label: 'Category', value: employee?.company_category || 'Not set' },
    { label: 'Location', value: employee?.company_location || 'Not set' },
    { label: 'Organization Type', value: employee?.company_organization_type || 'Not set' },
    { label: 'Created', value: formatEmployeeDate(employee?.created_at) },
  ]
})

const setActionNotice = (kind, text) => {
  actionNotice.value = { kind, text }
  clearActionNoticeTimer()

  if (typeof window !== 'undefined') {
    actionNoticeTimer = window.setTimeout(() => {
      actionNotice.value = null
      actionNoticeTimer = 0
    }, 2600)
  }
}

const actionNoticeTitle = computed(() =>
  actionNotice.value?.kind === 'error' ? 'Action failed' : 'Success',
)

const resetEmployeeModal = () => {
  activeModal.value = ''
  selectedEmployee.value = null
  editEmployeeStatus.value = 'pending'
  modalError.value = ''
  employeeEditForm.value = {
    company_name: '',
    company_contact_number: '',
    company_location: '',
    company_category: '',
  }
}

const handleEmployeeDragStart = (event, employee) => {
  if (isSavingEmployeeOrder.value) return

  const employeeId = employeeRecordId(employee)
  if (!employeeId) return

  isDraggingEmployee.value = true
  draggedEmployeeId.value = employeeId
  draggedOverEmployeeId.value = employeeId
  previewEmployeeOrderIds.value = allEmployeesOrdered.value.map((record) => employeeRecordId(record))

  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', employeeId)
  }
}

const handleEmployeeDragEnd = () => {
  isDraggingEmployee.value = false
  draggedEmployeeId.value = ''
  draggedOverEmployeeId.value = ''
  previewEmployeeOrderIds.value = []
  isDeleteDropZoneActive.value = false
}

const handleEmployeeRowDragEnter = (event, employee) => {
  if (!draggedEmployeeId.value || isSavingEmployeeOrder.value) return

  const employeeId = employeeRecordId(employee)
  if (!employeeId || employeeId === draggedEmployeeId.value) return

  event.preventDefault()
  if (draggedOverEmployeeId.value === employeeId) return

  draggedOverEmployeeId.value = employeeId
  isDeleteDropZoneActive.value = false
  previewEmployeeOrderIds.value = reorderEmployeeRows(
    allEmployeesPreviewOrdered.value,
    draggedEmployeeId.value,
    employeeId,
  ).map((record) => employeeRecordId(record))
}

const handleEmployeeRowDragOver = (event) => {
  if (!draggedEmployeeId.value || isSavingEmployeeOrder.value) return

  event.preventDefault()
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = 'move'
  }
}

const handleEmployeeRowDrop = async (event, employee) => {
  event.preventDefault()

  const targetEmployeeId = employeeRecordId(employee)
  const sourceEmployeeId = draggedEmployeeId.value || event.dataTransfer?.getData('text/plain') || ''

  isDraggingEmployee.value = false
  draggedEmployeeId.value = ''
  draggedOverEmployeeId.value = ''
  isDeleteDropZoneActive.value = false

  if (
    !sourceEmployeeId
    || !targetEmployeeId
    || sourceEmployeeId === targetEmployeeId
    || isSavingEmployeeOrder.value
  ) {
    previewEmployeeOrderIds.value = []
    return
  }

  const orderedMap = new Map(
    allEmployeesOrdered.value.map((record) => [employeeRecordId(record), record]),
  )
  const nextEmployees = previewEmployeeOrderIds.value.length
    ? previewEmployeeOrderIds.value.map((id) => orderedMap.get(id)).filter(Boolean)
    : reorderEmployeeRows(allEmployeesOrdered.value, sourceEmployeeId, targetEmployeeId)
  const movedEmployee = nextEmployees.find((record) => employeeRecordId(record) === sourceEmployeeId)

  if (!movedEmployee) {
    previewEmployeeOrderIds.value = []
    return
  }

  isSavingEmployeeOrder.value = true

  try {
    await updateEmployerSortOrders(nextEmployees.map((record) => employeeRecordId(record)))
    setActionNotice('success', `${employeeDisplayName(movedEmployee)} order was updated.`)
  } catch (error) {
    setActionNotice('error', String(error?.message || 'Unable to reorder employees right now.'))
  } finally {
    previewEmployeeOrderIds.value = []
    isSavingEmployeeOrder.value = false
  }
}

const handleDeleteDropZoneDragOver = (event) => {
  if (!draggedEmployeeId.value) return
  event.preventDefault()
  isDeleteDropZoneActive.value = true
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = 'move'
  }
}

const handleDeleteDropZoneDragLeave = () => {
  isDeleteDropZoneActive.value = false
}

const handleDeleteDropZoneDrop = (event) => {
  event.preventDefault()
  isDeleteDropZoneActive.value = false

  const employeeId = draggedEmployeeId.value || event.dataTransfer?.getData('text/plain') || ''
  const employee = findEmployeeById(employeeId)
  isDraggingEmployee.value = false
  draggedEmployeeId.value = ''
  draggedOverEmployeeId.value = ''
  previewEmployeeOrderIds.value = []

  if (!employee) return
  openEmployeeModal('delete', employee)
}

const closeEmployeeModal = () => {
  if (isSubmitting.value) return
  resetEmployeeModal()
}

const openEmployeeModal = (type, employee) => {
  activeModal.value = type
  selectedEmployee.value = employee
  editEmployeeStatus.value = normalizeStatusValue(employee?.approval_status) || 'pending'
  modalError.value = ''

  if (type === 'edit') {
    employeeEditForm.value = {
      company_name: String(employee?.company_name || employee?.name || '').trim(),
      company_contact_number: String(employee?.company_contact_number || '').trim(),
      company_location: String(employee?.company_location || '').trim(),
      company_category: String(employee?.company_category || '').trim(),
    }
  }
}

const buildEmployeeStatusPayload = (status) => {
  const nextStatus = normalizeStatusValue(status) || 'pending'
  const payload = { status: nextStatus }

  if (nextStatus === 'rejected') {
    payload.rejectionReason = 'Updated by admin.'
  }

  return payload
}

const handleEmployeeStatusUpdate = async (status, successMessage) => {
  if (!selectedEmployee.value?.id) return

  const currentEmployeeName = employeeDisplayName(selectedEmployee.value)
  isSubmitting.value = true
  modalError.value = ''

  try {
    await updateEmployerApprovalStatus(
      selectedEmployee.value.id,
      buildEmployeeStatusPayload(status),
    )
    resetEmployeeModal()
    setActionNotice('success', `${currentEmployeeName} ${successMessage}`)
  } catch (error) {
    modalError.value = String(error?.message || 'Unable to update this employee right now.')
  } finally {
    isSubmitting.value = false
  }
}

const handleEmployeeApprove = async () => {
  await handleEmployeeStatusUpdate('approved', 'was approved.')
}

const handleEmployeeReject = async () => {
  await handleEmployeeStatusUpdate('rejected', 'was rejected.')
}

const handleEmployeeQuickApprove = async (employee) => {
  selectedEmployee.value = employee
  activeModal.value = ''
  await handleEmployeeApprove()
}

const handleEmployeeQuickReject = async (employee) => {
  selectedEmployee.value = employee
  activeModal.value = ''
  await handleEmployeeReject()
}

const isEmployeePending = (employee) =>
  normalizeStatusValue(employee?.approval_status) === 'pending'

const isEmployeeApproved = (employee) =>
  normalizeStatusValue(employee?.approval_status) === 'approved'

const isEmployeeBanned = (employee) =>
  normalizeStatusValue(employee?.approval_status) === 'banned'

const handleEmployeeSaveEdit = async () => {
  if (!selectedEmployee.value?.id) return

  const currentEmployeeName = employeeDisplayName(selectedEmployee.value)
  isSubmitting.value = true
  modalError.value = ''

  try {
    await updateEmployerAdminDetails(selectedEmployee.value.id, employeeEditForm.value)
    resetEmployeeModal()
    setActionNotice('success', `${currentEmployeeName} was updated.`)
  } catch (error) {
    modalError.value = String(error?.message || 'Unable to save this employee right now.')
  } finally {
    isSubmitting.value = false
  }
}

const handleEmployeeDisable = async () => {
  if (!selectedEmployee.value?.id) return

  const currentEmployeeName = employeeDisplayName(selectedEmployee.value)
  isSubmitting.value = true
  modalError.value = ''

  try {
    await updateEmployerApprovalStatus(
      selectedEmployee.value.id,
      buildEmployeeStatusPayload('banned'),
    )
    resetEmployeeModal()
    setActionNotice('success', `${currentEmployeeName} was disabled.`)
  } catch (error) {
    modalError.value = String(error?.message || 'Unable to disable this employee right now.')
  } finally {
    isSubmitting.value = false
  }
}

const handleEmployeeDelete = async () => {
  if (!selectedEmployee.value?.id) return

  const deletedEmployeeId = selectedEmployee.value.id
  const currentEmployeeName = employeeDisplayName(selectedEmployee.value)
  isSubmitting.value = true
  modalError.value = ''

  try {
    await deleteEmployerAccountRecord(deletedEmployeeId)
    deletingEmployeeIds.value = [...new Set([...deletingEmployeeIds.value, deletedEmployeeId])]
    resetEmployeeModal()
    setActionNotice('success', `${currentEmployeeName} was deleted.`)
  } catch (error) {
    modalError.value = String(error?.message || 'Unable to delete this employee right now.')
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <section class="dashboard-employee-list" :class="{ 'is-dragging': isDraggingEmployee }">
    <article class="employee-list-toolbar-card">
      <div class="employee-list-toolbar">
        <label class="employee-list-filter employee-list-filter--search">
          <span>Search</span>
          <input
            v-model.trim="employeeSearch"
            type="text"
            placeholder="Employee name, email, contact, location, or category..."
          />
        </label>

        <label class="employee-list-filter employee-list-filter--status">
          <span>Status</span>
          <select v-model="employeeStatusFilter">
            <option value="all">All</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="banned">Banned</option>
          </select>
        </label>

        <div class="employee-list-toolbar__actions">
          <button type="button" class="employee-list-toolbar__filter-btn">Filter</button>
          <button type="button" class="employee-list-toolbar__ghost-btn">Archived Employees</button>
          <div
            class="employee-list-delete-dropzone"
            :class="{ 'is-active': isDeleteDropZoneActive }"
            @dragover="handleDeleteDropZoneDragOver"
            @dragleave="handleDeleteDropZoneDragLeave"
            @drop="handleDeleteDropZoneDrop"
          >
            <i class="bi bi-trash3" aria-hidden="true" />
            <span>{{ isDeleteDropZoneActive ? 'Drop to Delete' : 'Delete' }}</span>
          </div>
        </div>
      </div>

      <Transition name="employee-list-notice">
        <div
          v-if="actionNotice"
          class="employee-list-notice"
          :class="`is-${actionNotice.kind}`"
          role="status"
          aria-live="polite"
        >
          <div class="employee-list-notice__icon" :class="`is-${actionNotice.kind}`" aria-hidden="true">
            <i :class="actionNotice.kind === 'error' ? 'bi bi-x-circle-fill' : 'bi bi-check-circle-fill'" />
          </div>
          <div class="employee-list-notice__copy">
            <strong>{{ actionNoticeTitle }}</strong>
            <span>{{ actionNotice.text }}</span>
          </div>
          <button type="button" class="employee-list-notice__close" aria-label="Close notification" @click="actionNotice = null">
            <i class="bi bi-x-lg" aria-hidden="true" />
          </button>
        </div>
      </Transition>
    </article>

    <div class="employee-list-table-shell">
      <table class="employee-list-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Employee</th>
            <th>Contact</th>
            <th>Location</th>
            <th>Status</th>
            <th>Date</th>
            <th class="employee-list-table__actions-head">Actions</th>
          </tr>
        </thead>
        <TransitionGroup tag="tbody" name="employee-row">
          <tr
            v-for="(employee, index) in filteredEmployees"
            :key="employee.id || `${employeeEmail(employee)}-${index}`"
            :class="{
              'is-fresh': isFreshEmployee(employee),
              'is-drop-target': draggedOverEmployeeId === employeeRecordId(employee) && draggedEmployeeId !== employeeRecordId(employee),
              'is-dragging-source': draggedEmployeeId === employeeRecordId(employee),
            }"
            :draggable="!isSavingEmployeeOrder"
            @click="openEmployeeModal('view', employee)"
            @dragstart="handleEmployeeDragStart($event, employee)"
            @dragenter="handleEmployeeRowDragEnter($event, employee)"
            @dragover="handleEmployeeRowDragOver($event)"
            @drop="handleEmployeeRowDrop($event, employee)"
            @dragend="handleEmployeeDragEnd"
          >
            <td>{{ index + 1 }}</td>
            <td>
              <div class="employee-list-table__name">
                <span class="employee-list-table__avatar" aria-hidden="true">{{ employeeInitials(employee) }}</span>
                <span class="employee-list-table__identity">
                  <strong>{{ employeeDisplayName(employee) }}</strong>
                  <span>{{ employeeEmail(employee) }}</span>
                </span>
              </div>
            </td>
            <td>{{ employee.company_contact_number || 'Not set' }}</td>
            <td>{{ employee.company_location || employee.company_category || 'Not set' }}</td>
            <td>
              <span class="employee-status-pill" :class="`is-${normalizeStatusValue(employee.approval_status) || 'pending'}`">
                {{ employee.approval_status || 'pending' }}
              </span>
            </td>
            <td>{{ formatEmployeeDate(employee.created_at) }}</td>
            <td class="employee-list-table__actions-cell">
              <div class="employee-list-actions">
                <button
                  type="button"
                  class="employee-list-action-btn"
                  title="View"
                  aria-label="View"
                  @click.stop="openEmployeeModal('view', employee)"
                >
                  <i class="bi bi-eye" aria-hidden="true" />
                </button>
                <button
                  v-if="isEmployeePending(employee)"
                  type="button"
                  class="employee-list-action-btn employee-list-action-btn--approve"
                  title="Approve"
                  aria-label="Approve"
                  @click.stop="handleEmployeeQuickApprove(employee)"
                >
                  <i class="bi bi-check2-circle" aria-hidden="true" />
                </button>
                <button
                  v-if="isEmployeePending(employee)"
                  type="button"
                  class="employee-list-action-btn employee-list-action-btn--reject"
                  title="Reject"
                  aria-label="Reject"
                  @click.stop="handleEmployeeQuickReject(employee)"
                >
                  <i class="bi bi-x-circle" aria-hidden="true" />
                </button>
                <button
                  v-if="isEmployeeApproved(employee)"
                  type="button"
                  class="employee-list-action-btn"
                  title="Edit"
                  aria-label="Edit"
                  @click.stop="openEmployeeModal('edit', employee)"
                >
                  <i class="bi bi-pencil-square" aria-hidden="true" />
                </button>
                <button
                  v-if="isEmployeeApproved(employee)"
                  type="button"
                  class="employee-list-action-btn"
                  title="Disable"
                  aria-label="Disable"
                  @click.stop="openEmployeeModal('disable', employee)"
                >
                  <i class="bi bi-slash-circle" aria-hidden="true" />
                </button>
                <button
                  v-if="isEmployeeApproved(employee) || isEmployeeBanned(employee)"
                  type="button"
                  class="employee-list-action-btn employee-list-action-btn--danger"
                  title="Delete"
                  aria-label="Delete"
                  @click.stop="openEmployeeModal('delete', employee)"
                >
                  <i class="bi bi-trash" aria-hidden="true" />
                </button>
              </div>
            </td>
          </tr>
          <tr v-if="!filteredEmployees.length">
            <td colspan="7">
              <div class="employee-list-empty">No employee records found.</div>
            </td>
          </tr>
        </TransitionGroup>
      </table>
    </div>

    <AdminSimpleModal
      :open="Boolean(activeModal && selectedEmployee)"
      :title="employeeModalTitle"
      :subtitle="employeeModalSubtitle"
      @close="closeEmployeeModal"
    >
      <div v-if="activeModal === 'view'" class="employee-modal__details">
        <div v-for="detail in employeeDetailRows" :key="detail.label" class="employee-modal__detail">
          <span>{{ detail.label }}</span>
          <strong>{{ detail.value }}</strong>
        </div>
      </div>

      <div v-else-if="activeModal === 'edit'" class="employee-modal__form">
        <label class="employee-modal__field">
          <span>Company Name</span>
          <input v-model.trim="employeeEditForm.company_name" type="text" placeholder="Enter company name" />
        </label>
        <label class="employee-modal__field">
          <span>Contact</span>
          <input v-model.trim="employeeEditForm.company_contact_number" type="text" placeholder="Enter contact number" />
        </label>
        <label class="employee-modal__field">
          <span>Location</span>
          <input v-model.trim="employeeEditForm.company_location" type="text" placeholder="Enter location" />
        </label>
        <label class="employee-modal__field">
          <span>Category</span>
          <input v-model.trim="employeeEditForm.company_category" type="text" placeholder="Enter category" />
        </label>
      </div>

      <div v-else-if="activeModal === 'disable'" class="employee-modal__panel">
        <p class="employee-modal__copy">
          Are you sure you want to disable {{ employeeDisplayName(selectedEmployee) }}?
        </p>
        <p class="employee-modal__warning">
          This sets the account status to banned.
        </p>
      </div>

      <div v-else-if="activeModal === 'delete'" class="employee-modal__panel">
        <p class="employee-modal__copy">
          Are you sure you want to delete {{ employeeDisplayName(selectedEmployee) }}?
        </p>
        <p class="employee-modal__warning">
          This permanently removes the account and cannot be undone.
        </p>
      </div>

      <div v-if="modalError" class="employee-modal__error">
        {{ modalError }}
      </div>

      <template #actions>
        <button
          type="button"
          class="employee-modal__button employee-modal__button--ghost"
          :disabled="isSubmitting"
          @click="closeEmployeeModal"
        >
          {{ activeModal === 'view' ? 'Done' : 'Cancel' }}
        </button>

        <button
          v-if="activeModal === 'edit'"
          type="button"
          class="employee-modal__button employee-modal__button--primary"
          :disabled="isSubmitting"
          @click="handleEmployeeSaveEdit"
        >
          {{ isSubmitting ? 'Saving...' : 'Save Changes' }}
        </button>

        <button
          v-if="activeModal === 'view' && normalizeStatusValue(selectedEmployee?.approval_status) === 'pending'"
          type="button"
          class="employee-modal__button employee-modal__button--primary"
          :disabled="isSubmitting"
          @click="handleEmployeeApprove"
        >
          {{ isSubmitting ? 'Approving...' : 'Approve' }}
        </button>

        <button
          v-if="activeModal === 'view' && normalizeStatusValue(selectedEmployee?.approval_status) === 'pending'"
          type="button"
          class="employee-modal__button employee-modal__button--warn"
          :disabled="isSubmitting"
          @click="handleEmployeeReject"
        >
          {{ isSubmitting ? 'Rejecting...' : 'Reject' }}
        </button>

        <button
          v-else-if="activeModal === 'disable'"
          type="button"
          class="employee-modal__button employee-modal__button--warn"
          :disabled="isSubmitting"
          @click="handleEmployeeDisable"
        >
          {{ isSubmitting ? 'Disabling...' : 'Disable Employee' }}
        </button>

        <button
          v-else-if="activeModal === 'delete'"
          type="button"
          class="employee-modal__button employee-modal__button--danger"
          :disabled="isSubmitting"
          @click="handleEmployeeDelete"
        >
          <span v-if="isSubmitting" class="employee-modal__button-spinner" aria-hidden="true" />
          {{ isSubmitting ? 'Deleting...' : 'Delete Employee' }}
        </button>
      </template>
    </AdminSimpleModal>
  </section>
</template>

<style scoped>
.dashboard-employee-list {
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.95rem;
}

.employee-list-toolbar-card {
  padding: 0.95rem;
  border: 1px solid rgba(140, 187, 156, 0.18);
  border-radius: 0.8rem;
  background: #fff;
  box-shadow: none;
}

.employee-list-toolbar {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 180px auto;
  gap: 0.9rem;
  margin-bottom: 1rem;
}

.employee-list-filter {
  display: grid;
  gap: 0.38rem;
}

.employee-list-filter span {
  color: #5c7b69;
  font-size: 0.76rem;
  font-weight: 700;
}

.employee-list-filter input,
.employee-list-filter select {
  min-height: 2.65rem;
  border: 1px solid rgba(122, 179, 145, 0.18);
  border-radius: 0.55rem;
  padding: 0 0.9rem;
  outline: none;
  background: #fff;
  color: #274234;
  font: inherit;
}

.employee-list-filter input:focus,
.employee-list-filter select:focus {
  border-color: rgba(55, 151, 102, 0.34);
  box-shadow: 0 0 0 4px rgba(55, 151, 102, 0.08);
}

.employee-list-toolbar__actions {
  display: flex;
  align-items: end;
  gap: 0.6rem;
  flex-wrap: wrap;
}

.employee-list-toolbar__filter-btn,
.employee-list-toolbar__ghost-btn {
  min-height: 2.65rem;
  border-radius: 0.55rem;
  padding: 0 0.95rem;
  font: inherit;
  font-size: 0.84rem;
  font-weight: 700;
  cursor: pointer;
}

.employee-list-toolbar__filter-btn {
  border: 0;
  background: #2c8a62;
  color: #fff;
  box-shadow: none;
}

.employee-list-toolbar__ghost-btn {
  border: 1px solid rgba(122, 179, 145, 0.18);
  background: #fff;
  color: #476857;
}

.employee-list-delete-dropzone {
  min-height: 2.65rem;
  padding: 0 0.95rem;
  border: 1px dashed rgba(169, 72, 72, 0.3);
  border-radius: 0.55rem;
  background: rgba(255, 246, 246, 0.92);
  color: #975252;
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.84rem;
  font-weight: 700;
  user-select: none;
  transition: background-color 0.18s ease, border-color 0.18s ease, color 0.18s ease, transform 0.18s ease;
}

.employee-list-delete-dropzone.is-active {
  border-color: rgba(169, 72, 72, 0.78);
  background: rgba(255, 234, 234, 0.98);
  color: #7c2525;
  transform: translateY(-1px);
}

.employee-list-notice {
  position: fixed;
  bottom: 2rem;
  left: 1.5rem;
  z-index: 24;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 0.85rem;
  align-items: center;
  width: min(28rem, calc(100% - 1.5rem));
  padding: 0.95rem 1rem;
  border: 1px solid rgba(220, 38, 38, 0.14);
  border-radius: 1rem;
  transform: none;
  background: rgba(255, 255, 255, 0.98);
  box-shadow: 0 20px 40px rgba(15, 23, 42, 0.16);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
}

.employee-list-notice.is-success {
  border-color: rgba(22, 163, 74, 0.16);
}

.employee-list-notice.is-error {
  border-color: rgba(171, 70, 70, 0.22);
}

.employee-list-notice__icon {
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

.employee-list-notice__icon.is-success {
  background: linear-gradient(180deg, rgba(240, 253, 244, 0.96) 0%, rgba(220, 252, 231, 0.82) 100%);
  color: #16a34a;
  box-shadow: inset 0 0 0 1px rgba(74, 222, 128, 0.24);
}

.employee-list-notice__icon i {
  font-size: 1.1rem;
  line-height: 1;
}

.employee-list-notice__copy {
  display: grid;
  gap: 0.12rem;
  min-width: 0;
}

.employee-list-notice__copy strong,
.employee-list-notice__copy span {
  margin: 0;
}

.employee-list-notice__copy strong {
  color: #1f2937;
  font-size: 0.92rem;
  font-weight: 800;
}

.employee-list-notice__copy span {
  color: #64748b;
  font-size: 0.78rem;
  line-height: 1.45;
}

.employee-list-notice__close {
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

.employee-list-notice__close:hover {
  background: #fff5f5;
  border-color: #fecaca;
  color: #dc2626;
  transform: rotate(90deg);
}

.employee-list-notice-enter-active,
.employee-list-notice-leave-active {
  transition: opacity 0.2s ease, transform 0.22s ease;
}

.employee-list-notice-enter-from,
.employee-list-notice-leave-to {
  opacity: 0;
  transform: translate3d(0, -10px, 0);
}

.employee-list-table-shell {
  overflow: hidden;
  border: 1px solid rgba(122, 179, 145, 0.14);
  border-radius: 0.8rem;
  background: #fff;
  box-shadow: none;
}

.employee-list-table {
  width: 100%;
  border-collapse: collapse;
}

.employee-list-table thead th {
  padding: 0.82rem 0.9rem;
  text-align: left;
  color: #6d8576;
  font-size: 0.76rem;
  font-weight: 700;
  background: #f7fbf8;
}

.employee-list-table tbody tr {
  cursor: pointer;
  transition: transform 0.2s ease, filter 0.2s ease;
}

.employee-list-table tbody tr:active {
  cursor: grabbing;
}

.employee-list-table tbody td {
  padding: 0.82rem 0.9rem;
  color: #35503f;
  font-size: 0.84rem;
  border-top: 1px solid rgba(122, 179, 145, 0.1);
  vertical-align: middle;
  transition: background-color 0.2s ease, border-color 0.2s ease;
}

.employee-list-table tbody tr:hover {
  transform: translateY(-2px);
  filter: drop-shadow(0 8px 14px rgba(15, 23, 42, 0.08));
}

.employee-list-table tbody tr:hover td {
  background: #f2f4f5;
  border-color: rgba(203, 213, 225, 0.7);
}

.dashboard-employee-list.is-dragging .employee-list-table tbody tr:hover {
  transform: none;
  filter: none;
}

.dashboard-employee-list.is-dragging .employee-list-table tbody tr:hover td {
  background: inherit;
  border-color: rgba(122, 179, 145, 0.1);
}

.employee-list-table tbody tr.is-drop-target td {
  background: rgba(228, 246, 236, 0.95);
  border-top-color: rgba(44, 138, 98, 0.35);
  border-bottom: 1px solid rgba(44, 138, 98, 0.35);
}

.employee-list-table tbody tr[draggable="true"] {
  user-select: none;
}

.employee-list-table tbody tr[draggable="true"]:active td,
.employee-list-table tbody tr.is-dragging-source td {
  opacity: 0.45;
}

.employee-row-enter-active,
.employee-row-leave-active,
.employee-row-move {
  transition:
    transform 0.36s ease,
    opacity 0.36s ease;
}

.employee-row-enter-from,
.employee-row-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}

.employee-list-table tbody tr.is-fresh td {
  animation: employee-row-glow 2.2s ease;
}

@keyframes employee-row-glow {
  0% {
    background: rgba(214, 240, 225, 0.94);
  }

  100% {
    background: transparent;
  }
}

.employee-list-table__name {
  display: flex;
  align-items: center;
  gap: 0.72rem;
}

.employee-list-table__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 2.3rem;
  width: 2.3rem;
  height: 2.3rem;
  border-radius: 0.6rem;
  background: linear-gradient(135deg, #355aa8, #6d8fd3);
  color: #fff;
  font-size: 0.8rem;
  font-weight: 800;
  letter-spacing: 0.04em;
}

.employee-list-table__identity {
  display: grid;
  gap: 0.16rem;
  min-width: 0;
}

.employee-list-table__identity strong {
  color: #1f3a2d;
  font-size: 0.88rem;
  font-weight: 700;
}

.employee-list-table__identity span {
  color: #7a9383;
  font-size: 0.76rem;
  overflow: hidden;
  text-overflow: ellipsis;
}

.employee-status-pill {
  display: inline-flex;
  align-items: center;
  justify-content: flex-start;
  min-width: 6.25rem;
  padding: 0.42rem 0.72rem 0.4rem;
  border: 1px solid transparent;
  border-left-width: 0.28rem;
  border-radius: 0;
  font-size: 0.68rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  line-height: 1;
  text-transform: uppercase;
  background: #f6f1e6;
}

.employee-status-pill.is-pending {
  background: #fbf5e8;
  border-color: rgba(192, 136, 34, 0.16);
  border-left-color: #c08822;
  color: #9f6813;
}

.employee-status-pill.is-approved {
  background: #eef8f1;
  border-color: rgba(30, 125, 78, 0.14);
  border-left-color: #1e7d4e;
  color: #17633d;
}

.employee-status-pill.is-rejected,
.employee-status-pill.is-banned {
  background: #fbefef;
  border-color: rgba(171, 70, 70, 0.14);
  border-left-color: #ab4646;
  color: #913838;
}

.employee-list-empty {
  padding: 1.2rem;
  text-align: center;
  color: #6f8578;
}

.employee-list-actions {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 0.28rem;
}

.employee-list-action-btn {
  width: 2.2rem;
  height: 2.2rem;
  border: 0;
  border-radius: 0.45rem;
  display: grid;
  place-items: center;
  background: transparent;
  color: #8a978f;
  cursor: pointer;
  transition:
    transform 0.2s ease,
    background-color 0.2s ease,
    color 0.2s ease;
}

.employee-list-action-btn i {
  font-size: 1rem;
}

.employee-list-action-btn:hover {
  transform: none;
  background: rgba(235, 247, 240, 0.98);
  color: #2d684d;
}

.employee-list-action-btn--approve:hover {
  background: rgba(235, 247, 240, 0.98);
  color: #228454;
}

.employee-list-action-btn--reject:hover {
  background: rgba(252, 239, 239, 0.98);
  color: #a54545;
}

.employee-list-action-btn--danger:hover {
  background: rgba(252, 239, 239, 0.98);
  color: #a54545;
}

.employee-list-table__actions-head,
.employee-list-table__actions-cell {
  width: 8rem;
}

.employee-modal__details {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
}

.employee-modal__form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
}

.employee-modal__field {
  display: grid;
  gap: 0.38rem;
}

.employee-modal__field span {
  color: #5c7b69;
  font-size: 0.76rem;
  font-weight: 700;
}

.employee-modal__field input {
  min-height: 2.7rem;
  border: 1px solid rgba(122, 179, 145, 0.18);
  border-radius: 0.55rem;
  padding: 0 0.85rem;
  outline: none;
  background: #fff;
  color: #274234;
  font: inherit;
}

.employee-modal__field input:focus {
  border-color: rgba(55, 151, 102, 0.34);
  box-shadow: 0 0 0 4px rgba(55, 151, 102, 0.08);
}

.employee-modal__detail {
  padding: 0.75rem 0.8rem;
  border: 1px solid rgba(122, 179, 145, 0.12);
  border-radius: 0.8rem;
  background: #f8fbf9;
  display: grid;
  gap: 0.25rem;
}

.employee-modal__detail span,
.employee-modal__field span {
  color: #6b8574;
  font-size: 0.75rem;
  font-weight: 700;
}

.employee-modal__detail strong {
  color: #264333;
  font-size: 0.84rem;
  line-height: 1.45;
}

.employee-modal__panel {
  display: grid;
  gap: 0.85rem;
}

.employee-modal__field {
  display: grid;
  gap: 0.4rem;
}

.employee-modal__field select {
  min-height: 2.7rem;
  border: 1px solid rgba(122, 179, 145, 0.18);
  border-radius: 0.7rem;
  padding: 0 0.85rem;
  background: #fff;
  color: #274234;
  font: inherit;
}

.employee-modal__copy,
.employee-modal__warning {
  margin: 0;
  color: #567062;
  font-size: 0.83rem;
  line-height: 1.55;
}

.employee-modal__warning {
  color: #8f5656;
}

.employee-modal__error {
  margin-top: 0.9rem;
  padding: 0.8rem 0.9rem;
  border-radius: 0.8rem;
  background: rgba(253, 241, 241, 0.98);
  color: #9c4545;
  font-size: 0.8rem;
  line-height: 1.5;
}

.employee-modal__button {
  min-height: 2.6rem;
  border: 0;
  border-radius: 0.75rem;
  padding: 0 0.95rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  font: inherit;
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
}

.employee-modal__button:disabled {
  cursor: wait;
  opacity: 0.7;
}

.employee-modal__button--ghost {
  background: #eef4f0;
  color: #476857;
}

.employee-modal__button--primary {
  background: #2c8a62;
  color: #fff;
}

.employee-modal__button--warn {
  background: #a56a11;
  color: #fff;
}

.employee-modal__button--danger {
  background: #a54545;
  color: #fff;
}

.employee-modal__button-spinner {
  width: 0.9rem;
  height: 0.9rem;
  border: 2px solid rgba(255, 255, 255, 0.35);
  border-top-color: #fff;
  border-radius: 999px;
  animation: employee-button-spin 0.75s linear infinite;
}

@keyframes employee-button-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 900px) {
  .employee-list-toolbar {
    grid-template-columns: 1fr;
  }

  .employee-list-toolbar__actions {
    align-items: stretch;
    flex-wrap: wrap;
  }

  .employee-list-notice {
    align-items: flex-start;
    flex-direction: column;
  }

  .employee-list-table-shell {
    overflow-x: auto;
  }

  .employee-list-table {
    min-width: 780px;
  }

  .employee-modal__details {
    grid-template-columns: 1fr;
  }
}
</style>
