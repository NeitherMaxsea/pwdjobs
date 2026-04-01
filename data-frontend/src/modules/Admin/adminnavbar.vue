<script setup>
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'

defineEmits(['toggle-profile', 'logout', 'toggle-notifications', 'open-notification'])

const props = defineProps({
  title: {
    type: String,
    default: 'Dashboard',
  },
  breadcrumbParent: {
    type: String,
    default: 'Dashboard',
  },
  breadcrumbCurrent: {
    type: String,
    default: 'Dashboard',
  },
  subtitle: {
    type: String,
    default: 'Admin workspace',
  },
  profileName: {
    type: String,
    default: 'Admin User',
  },
  profileEmail: {
    type: String,
    default: 'admin@gmail.com',
  },
  profileInitials: {
    type: String,
    default: 'AU',
  },
  profileMenuOpen: {
    type: Boolean,
    default: false,
  },
  notifications: {
    type: Array,
    default: () => [],
  },
  notificationCount: {
    type: Number,
    default: 0,
  },
  notificationMenuOpen: {
    type: Boolean,
    default: false,
  },
})

const formatNotificationBadge = (value) => {
  const count = Number(value) || 0
  return count > 99 ? '99+' : String(count)
}

const formatNotificationTime = (value) => {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Just now'

  return date.toLocaleString('en-US', {
    month: 'short',
    day: '2-digit',
    hour: 'numeric',
    minute: '2-digit',
  })
}
</script>

<template>
  <header class="admin-navbar">
    <div class="admin-navbar__copy">
      <div class="admin-navbar__breadcrumb" aria-label="Breadcrumb">
        <span class="admin-navbar__breadcrumb-icon">
          <i class="bi bi-layout-sidebar-inset" aria-hidden="true" />
        </span>
        <span class="admin-navbar__breadcrumb-item">{{ breadcrumbParent }}</span>
        <i class="bi bi-chevron-right admin-navbar__breadcrumb-separator" aria-hidden="true" />
        <span class="admin-navbar__breadcrumb-current">{{ breadcrumbCurrent }}</span>
      </div>
    </div>

    <div class="admin-navbar__actions">
      <div class="admin-navbar__notification-wrap">
        <button
          class="admin-navbar__icon admin-navbar__icon--notification"
          type="button"
          aria-label="Notifications"
          :aria-expanded="notificationMenuOpen ? 'true' : 'false'"
          aria-haspopup="menu"
          @click.stop="$emit('toggle-notifications')"
        >
          <i class="bi bi-bell" aria-hidden="true" />
          <span v-if="notificationCount > 0" class="admin-navbar__icon-badge">
            {{ formatNotificationBadge(notificationCount) }}
          </span>
        </button>

        <div
          v-if="notificationMenuOpen"
          class="admin-navbar__notification-panel"
          role="menu"
          aria-label="Admin notifications"
        >
          <div class="admin-navbar__notification-head">
            <div>
              <strong>Notifications</strong>
              <span>Live applicant activity</span>
            </div>

            <span v-if="notificationCount > 0" class="admin-navbar__notification-pill">
              {{ formatNotificationBadge(notificationCount) }} new
            </span>
          </div>

          <div v-if="props.notifications.length" class="admin-navbar__notification-list">
            <button
              v-for="notification in props.notifications"
              :key="notification.id"
              class="admin-navbar__notification-item"
              :class="{ 'is-unread': !notification.read }"
              type="button"
              role="menuitem"
              @click="$emit('open-notification', notification.id)"
            >
              <span class="admin-navbar__notification-dot" :class="{ 'is-unread': !notification.read }" aria-hidden="true" />

              <div class="admin-navbar__notification-copy">
                <strong>{{ notification.title }}</strong>
                <span>{{ notification.message }}</span>
                <small>{{ formatNotificationTime(notification.createdAt) }}</small>
              </div>
            </button>
          </div>

          <div v-else class="admin-navbar__notification-empty">
            Waiting for new applicant accounts.
          </div>
        </div>
      </div>

      <button class="admin-navbar__icon" type="button" aria-label="Messages">
        <i class="bi bi-chat-left-text" aria-hidden="true" />
      </button>

      <div class="admin-user-menu admin-navbar__profile-wrap">
        <button
          class="admin-navbar__profile"
          type="button"
          :aria-expanded="profileMenuOpen ? 'true' : 'false'"
          aria-haspopup="menu"
          aria-label="Admin profile"
          @click.stop="$emit('toggle-profile')"
        >
          <div class="admin-navbar__avatar">{{ profileInitials }}</div>
        </button>

        <div v-if="profileMenuOpen" class="admin-navbar__dropdown" role="menu" aria-label="Profile menu">
          <button class="admin-navbar__dropdown-item" type="button" role="menuitem" @click="$emit('logout')">
            <i class="bi bi-box-arrow-right" aria-hidden="true" />
            <span>Log out</span>
          </button>
        </div>
      </div>
    </div>
  </header>
</template>

<style scoped>
.admin-navbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.95rem 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
  backdrop-filter: blur(12px);
  font-family: "Inter", "Segoe UI", sans-serif;
  position: relative;
  z-index: 20;
}

.admin-navbar__copy {
  min-width: 0;
}

.admin-navbar__breadcrumb {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.45rem;
  color: #8a93a5;
  font-size: 0.72rem;
  font-weight: 600;
}

.admin-navbar__breadcrumb-icon {
  width: 1.25rem;
  height: 1.25rem;
  display: grid;
  place-items: center;
  color: #677188;
}

.admin-navbar__breadcrumb-item {
  color: #8a93a5;
}

.admin-navbar__breadcrumb-separator {
  font-size: 0.62rem;
  color: #a0a8b8;
}

.admin-navbar__breadcrumb-current {
  color: #344055;
  font-weight: 700;
}

.admin-navbar__actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.7rem;
}

.admin-navbar__profile-wrap {
  position: relative;
  z-index: 25;
}

.admin-navbar__notification-wrap {
  position: relative;
  z-index: 25;
}

.admin-navbar__icon {
  width: 2.75rem;
  height: 2.75rem;
  border: 0;
  border-radius: 0;
  display: grid;
  place-items: center;
  background: rgba(240, 244, 251, 0.9);
  color: #4d5a72;
  cursor: pointer;
  transition:
    transform 0.22s ease,
    background-color 0.22s ease,
    box-shadow 0.22s ease,
    color 0.22s ease;
}

.admin-navbar__icon:hover {
  transform: translateY(-1px);
  background: rgba(221, 228, 241, 0.96);
  color: #2f3b51;
  box-shadow: 0 10px 20px rgba(113, 124, 144, 0.14);
}

.admin-navbar__icon--notification {
  position: relative;
}

.admin-navbar__icon-badge {
  position: absolute;
  top: -0.2rem;
  right: -0.18rem;
  min-width: 1.2rem;
  height: 1.2rem;
  padding: 0 0.28rem;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: #d95b5b;
  color: #fff;
  font-size: 0.65rem;
  font-weight: 700;
  box-shadow: 0 10px 18px rgba(217, 91, 91, 0.28);
}

.admin-navbar__profile {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-width: 0;
  margin-left: 0.2rem;
  padding: 0.35rem 0.4rem 0.35rem 0.45rem;
  border: 0;
  border-radius: 0;
  background: transparent;
  cursor: pointer;
}

.admin-navbar__avatar {
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 0;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  background: linear-gradient(135deg, #2d3952 0%, #5a74b0 100%);
  color: #fff;
  font-size: 0.85rem;
  font-weight: 700;
  box-shadow: 0 12px 22px rgba(45, 57, 82, 0.22);
}

.admin-navbar__dropdown {
  position: absolute;
  top: calc(100% + 0.55rem);
  right: 0;
  min-width: 10rem;
  padding: 0.38rem;
  border: 1px solid rgba(164, 171, 188, 0.36);
  border-radius: 0.9rem;
  background: rgba(255, 255, 255, 0.98);
  box-shadow: 0 16px 30px rgba(96, 108, 128, 0.16);
  backdrop-filter: blur(12px);
  z-index: 30;
}

.admin-navbar__dropdown-item {
  width: 100%;
  min-height: 2.5rem;
  border: 0;
  border-radius: 0.65rem;
  padding: 0.7rem 0.78rem;
  display: inline-flex;
  align-items: center;
  gap: 0.65rem;
  background: transparent;
  color: #374153;
  font-size: 0.86rem;
  font-weight: 600;
  cursor: pointer;
}

.admin-navbar__notification-panel {
  position: absolute;
  top: calc(100% + 0.65rem);
  right: 0;
  width: min(24rem, calc(100vw - 2rem));
  padding: 0.55rem;
  border: 1px solid rgba(164, 171, 188, 0.36);
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.98);
  box-shadow: 0 16px 30px rgba(96, 108, 128, 0.16);
  backdrop-filter: blur(12px);
  z-index: 30;
}

.admin-navbar__notification-head {
  padding: 0.45rem 0.55rem 0.7rem;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
}

.admin-navbar__notification-head strong {
  display: block;
  color: #2f3b51;
  font-size: 0.92rem;
  font-weight: 700;
}

.admin-navbar__notification-head span {
  color: #7b879a;
  font-size: 0.75rem;
}

.admin-navbar__notification-pill {
  flex-shrink: 0;
  padding: 0.3rem 0.55rem;
  border-radius: 999px;
  background: rgba(217, 91, 91, 0.1);
  color: #b24949;
  font-size: 0.7rem;
  font-weight: 700;
}

.admin-navbar__notification-list {
  display: grid;
  gap: 0.28rem;
}

.admin-navbar__notification-item {
  width: 100%;
  border: 0;
  border-radius: 0.8rem;
  padding: 0.72rem 0.75rem;
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: flex-start;
  gap: 0.7rem;
  background: transparent;
  text-align: left;
  cursor: pointer;
  transition:
    background-color 0.2s ease,
    transform 0.2s ease;
}

.admin-navbar__notification-item:hover {
  transform: translateY(-1px);
  background: #f2f5fb;
}

.admin-navbar__notification-item.is-unread {
  background: rgba(223, 239, 252, 0.55);
}

.admin-navbar__notification-dot {
  width: 0.55rem;
  height: 0.55rem;
  margin-top: 0.4rem;
  border-radius: 999px;
  background: rgba(122, 137, 160, 0.38);
}

.admin-navbar__notification-dot.is-unread {
  background: #2c8a62;
  box-shadow: 0 0 0 5px rgba(44, 138, 98, 0.12);
}

.admin-navbar__notification-copy {
  display: grid;
  gap: 0.18rem;
}

.admin-navbar__notification-copy strong {
  color: #2f3b51;
  font-size: 0.84rem;
  font-weight: 700;
}

.admin-navbar__notification-copy span {
  color: #58657c;
  font-size: 0.78rem;
  line-height: 1.45;
}

.admin-navbar__notification-copy small {
  color: #8a93a5;
  font-size: 0.7rem;
}

.admin-navbar__notification-empty {
  padding: 1rem 0.8rem;
  border-radius: 0.8rem;
  color: #6d788e;
  font-size: 0.8rem;
  background: #f7f9fc;
  text-align: center;
}

.admin-navbar__dropdown-item:hover {
  background: #f2f5fb;
}

@media (max-width: 900px) {
  .admin-navbar {
    flex-direction: column;
    align-items: flex-start;
  }

  .admin-navbar__actions {
    width: 100%;
    flex-wrap: wrap;
    justify-content: flex-start;
  }
}
</style>
