<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppLoader from '@/components/AppLoader.vue'

const isLoading = ref(true)
const loaderProgress = ref(0)

let progressTimer = null
let finishTimer = null

const clearTimers = () => {
  if (progressTimer) {
    window.clearInterval(progressTimer)
    progressTimer = null
  }

  if (finishTimer) {
    window.clearTimeout(finishTimer)
    finishTimer = null
  }
}

watch(isLoading, (value) => {
  document.documentElement.classList.toggle('landing-loading-lock', value)
  document.body.classList.toggle('landing-loading-lock', value)
}, { immediate: true })

onMounted(() => {
  progressTimer = window.setInterval(() => {
    if (loaderProgress.value >= 100) {
      clearTimers()
      finishTimer = window.setTimeout(() => {
        isLoading.value = false
      }, 180)
      return
    }

    const increment = loaderProgress.value < 72 ? 7 : (loaderProgress.value < 92 ? 4 : 2)
    loaderProgress.value = Math.min(100, loaderProgress.value + increment)
  }, 95)
})

onBeforeUnmount(() => {
  clearTimers()
  document.documentElement.classList.remove('landing-loading-lock')
  document.body.classList.remove('landing-loading-lock')
})
</script>

<template>
  <transition name="app-loader-fade">
    <AppLoader v-if="isLoading" :progress="loaderProgress" />
  </transition>

  <router-view />
</template>

<style scoped>
.app-loader-fade-enter-active,
.app-loader-fade-leave-active {
  transition: opacity 0.4s ease;
}

.app-loader-fade-enter-from,
.app-loader-fade-leave-to {
  opacity: 0;
}
</style>
