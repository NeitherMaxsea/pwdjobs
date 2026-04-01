<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'

const props = defineProps({
  title: {
    type: String,
    required: true,
  },
  applicantInitials: {
    type: String,
    required: true,
  },
  applicantFirstName: {
    type: String,
    required: true,
  },
  applicantLastName: {
    type: String,
    required: true,
  },
  applicantEmail: {
    type: String,
    required: true,
  },
})

const emit = defineEmits(['open-personalization', 'open-help-center', 'open-terms', 'open-upgrade-plan', 'logout'])

const isDropdownOpen = ref(false)
const profileMenuRef = ref(null)

const toggleDropdown = () => {
  isDropdownOpen.value = !isDropdownOpen.value
}

const closeDropdown = () => {
  isDropdownOpen.value = false
}

const handleMenuAction = (eventName) => {
  closeDropdown()
  emit(eventName)
}

const handleDocumentClick = (event) => {
  if (!profileMenuRef.value?.contains(event.target)) {
    closeDropdown()
  }
}

onMounted(() => {
  document.addEventListener('click', handleDocumentClick)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', handleDocumentClick)
})
</script>

<template>
  <header class="applicant-navbar">
    <div class="applicant-navbar__left">
      <p class="applicant-navbar__title">{{ title }}</p>
    </div>

    <div class="applicant-navbar__right">
      <div ref="profileMenuRef" class="applicant-navbar__profile-shell">
        <button type="button" class="applicant-navbar__profile" :aria-expanded="isDropdownOpen ? 'true' : 'false'" @click="toggleDropdown">
          <div class="applicant-navbar__avatar">
            {{ applicantInitials }}
          </div>
          <div class="applicant-navbar__profile-copy">
            <p class="applicant-navbar__name">{{ applicantFirstName }} {{ applicantLastName }}</p>
            <p class="applicant-navbar__email">{{ applicantEmail }}</p>
          </div>
          <i class="bi bi-chevron-down applicant-navbar__chevron" :class="{ 'is-open': isDropdownOpen }" aria-hidden="true" />
        </button>

        <transition name="applicant-navbar-dropdown">
          <div v-if="isDropdownOpen" class="applicant-navbar__dropdown">
            <div class="applicant-navbar__dropdown-group">
              <button type="button" class="applicant-navbar__dropdown-link" @click="handleMenuAction('open-personalization')">
                <i class="bi bi-sliders2" aria-hidden="true" />
                <span>Personalization</span>
              </button>
            </div>

            <div class="applicant-navbar__dropdown-group">
              <button type="button" class="applicant-navbar__dropdown-link" @click="handleMenuAction('open-help-center')">
                <i class="bi bi-life-preserver" aria-hidden="true" />
                <span>Help Center</span>
              </button>
              <button type="button" class="applicant-navbar__dropdown-link" @click="handleMenuAction('open-terms')">
                <i class="bi bi-shield-check" aria-hidden="true" />
                <span>Terms & Policies</span>
              </button>
            </div>

            <div class="applicant-navbar__dropdown-actions">
              <button type="button" class="applicant-navbar__dropdown-link applicant-navbar__dropdown-link--accent" @click="handleMenuAction('open-upgrade-plan')">
                <i class="bi bi-stars" aria-hidden="true" />
                <span>Upgrade Plan</span>
              </button>
              <button type="button" class="applicant-navbar__dropdown-link applicant-navbar__dropdown-link--danger" @click="handleMenuAction('logout')">
                <i class="bi bi-box-arrow-right" aria-hidden="true" />
                <span>Log Out</span>
              </button>
            </div>
          </div>
        </transition>
      </div>
    </div>
  </header>
</template>

<style scoped src="@/components/applicant_navbar.css"></style>
