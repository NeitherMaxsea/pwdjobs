<script setup>
import mathLogo from '@/assets/math.png'

const props = defineProps({
  progress: {
    type: Number,
    default: 0,
  },
  fullscreen: {
    type: Boolean,
    default: true,
  },
  viewportPinned: {
    type: Boolean,
    default: false,
  },
  contentPinned: {
    type: Boolean,
    default: false,
  },
})
</script>

<template>
  <div
    class="app-loader"
    :class="{
      'app-loader--embedded': !props.fullscreen,
      'app-loader--viewport-pinned': props.viewportPinned,
      'app-loader--content-pinned': props.contentPinned,
    }"
    aria-live="polite"
    aria-label="Application loading"
  >
    <div class="app-loader__glow app-loader__glow--left" />
    <div class="app-loader__glow app-loader__glow--right" />

    <div class="app-loader__stage">
      <div class="app-loader__logo-shell">
        <div class="app-loader__logo-base" :style="{ '--loader-logo': `url(${mathLogo})` }" aria-hidden="true" />

        <div
          class="app-loader__logo-fill"
          :style="{ '--fill-level': `${Math.max(0, Math.min(100, progress))}%`, '--loader-logo': `url(${mathLogo})` }"
          role="img"
          aria-label="PWD Employment Assistant loading"
        >
          <div class="app-loader__water-depth" />
          <div class="app-loader__water-body" />
          <div class="app-loader__water-current" />
          <div class="app-loader__surface app-loader__surface--back" />
          <div class="app-loader__surface app-loader__surface--front" />
        </div>

        <div class="app-loader__logo-outline" :style="{ '--loader-logo': `url(${mathLogo})` }" aria-hidden="true" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.app-loader {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: grid;
  place-items: center;
  overflow: hidden;
  background:
    radial-gradient(circle at top left, rgba(44, 176, 116, 0.16), transparent 24%),
    radial-gradient(circle at bottom right, rgba(34, 150, 100, 0.12), transparent 22%),
    linear-gradient(180deg, #eefaf1 0%, #e4f5ea 46%, #f8fdf9 100%);
}

.app-loader--embedded {
  position: absolute;
  z-index: 30;
  border-radius: 0;
  inset: 0;
}

.app-loader--viewport-pinned {
  position: fixed;
  inset: 0;
}

.app-loader--content-pinned {
  position: fixed;
  top: 0;
  left: 258px;
  width: calc(100vw - 258px);
  height: 100vh;
  min-height: 100vh;
  z-index: 70;
}

@media (max-width: 900px) {
  .app-loader--content-pinned {
    left: 0;
    width: 100vw;
  }
}

.app-loader__glow {
  position: absolute;
  width: 28rem;
  height: 28rem;
  border-radius: 999px;
  filter: blur(52px);
  opacity: 0.4;
}

.app-loader__glow--left {
  top: -10rem;
  left: -8rem;
  background: rgba(32, 156, 104, 0.22);
}

.app-loader__glow--right {
  right: -10rem;
  bottom: -10rem;
  background: rgba(112, 224, 164, 0.18);
}

.app-loader__stage {
  position: relative;
  z-index: 1;
  width: min(92vw, 58rem);
  display: grid;
  justify-items: center;
}

.app-loader__logo-shell {
  position: relative;
  width: min(24vw, 10.5rem);
  aspect-ratio: 1440 / 541;
  filter: drop-shadow(0 12px 20px rgba(18, 92, 61, 0.1));
}

.app-loader__logo-base,
.app-loader__logo-fill,
.app-loader__logo-outline {
  position: absolute;
  inset: 0;
  -webkit-mask-image: var(--loader-logo);
  -webkit-mask-size: contain;
  -webkit-mask-repeat: no-repeat;
  -webkit-mask-position: center;
  mask-image: var(--loader-logo);
  mask-size: contain;
  mask-repeat: no-repeat;
  mask-position: center;
}

.app-loader__logo-base {
  background: rgba(24, 104, 69, 0.08);
}

.app-loader__logo-fill {
  overflow: hidden;
  isolation: isolate;
  --surface-top: calc(100% - var(--fill-level) - 0.95rem);
  --body-top: calc(100% - var(--fill-level) + 0.32rem);
}

.app-loader__water-depth,
.app-loader__water-body,
.app-loader__water-current {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  transition: top 0.52s cubic-bezier(0.22, 1, 0.36, 1);
}

.app-loader__water-depth {
  top: calc(100% - var(--fill-level) - 0.12rem);
  background:
    radial-gradient(circle at 18% 24%, rgba(74, 222, 128, 0.2) 0, transparent 24%),
    radial-gradient(circle at 76% 18%, rgba(52, 211, 153, 0.2) 0, transparent 22%),
    linear-gradient(180deg, rgba(134, 239, 172, 0.42) 0%, rgba(34, 197, 94, 0.58) 52%, rgba(5, 150, 105, 0.74) 100%);
  filter: blur(5px);
  opacity: 0.84;
}

.app-loader__water-body {
  top: var(--body-top);
  background:
    linear-gradient(180deg, rgba(110, 231, 183, 0.95) 0%, rgba(34, 197, 94, 0.96) 34%, rgba(5, 150, 105, 0.98) 70%, rgba(6, 95, 70, 1) 100%);
  background-size: 100% 165%;
  animation: app-loader-water-rise 2.8s ease-in-out infinite;
}

.app-loader__water-current {
  top: calc(100% - var(--fill-level) - 0.28rem);
  opacity: 0.5;
  background:
    repeating-linear-gradient(118deg, transparent 0 1.3rem, rgba(110, 231, 183, 0.22) 1.3rem 2.05rem, transparent 2.05rem 3.5rem),
    linear-gradient(180deg, rgba(52, 211, 153, 0.2) 0%, rgba(16, 185, 129, 0.14) 100%);
  filter: blur(1.2px);
  animation: app-loader-current-flow 3.6s linear infinite;
}

.app-loader__surface {
  position: absolute;
  left: -8%;
  width: 116%;
  height: 2.5rem;
  top: var(--surface-top);
  background-repeat: repeat-x;
  background-size: 10rem 100%;
  transition: top 0.52s cubic-bezier(0.22, 1, 0.36, 1);
  transform-origin: center bottom;
}

.app-loader__surface--back {
  opacity: 0.56;
  filter: blur(1px);
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 240 64' preserveAspectRatio='none'%3E%3Cpath fill='%234ade80' d='M0 41 C16 21 34 21 52 41 S88 61 106 41 S142 21 160 41 S196 61 214 41 S234 21 240 29 V64 H0 Z'/%3E%3C/svg%3E");
  animation: app-loader-surface-back 5.4s ease-in-out infinite;
}

.app-loader__surface--front {
  opacity: 0.92;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 240 64' preserveAspectRatio='none'%3E%3Cpath fill='%2316a34a' d='M0 44 C18 20 38 20 56 44 S94 68 112 44 S150 20 168 44 S206 68 224 44 S238 24 240 34 V64 H0 Z'/%3E%3C/svg%3E");
  animation: app-loader-surface-front 3.6s ease-in-out infinite;
}

.app-loader__logo-outline {
  background: rgba(22, 163, 74, 0.16);
  opacity: 0.22;
  filter: blur(0.32px);
}

@keyframes app-loader-surface-front {
  0%,
  100% {
    transform: translate3d(-4%, 0, 0) translateY(0) scaleY(1);
  }

  25% {
    transform: translate3d(0.5%, -5px, 0) scaleY(1.05);
  }

  50% {
    transform: translate3d(4%, 2px, 0) scaleY(0.93);
  }

  75% {
    transform: translate3d(1.2%, -3px, 0) scaleY(1.03);
  }
}

@keyframes app-loader-surface-back {
  0%,
  100% {
    transform: translate3d(-6%, 2px, 0) scaleY(0.98);
  }

  50% {
    transform: translate3d(3%, -4px, 0) scaleY(1.04);
  }
}

@keyframes app-loader-water-rise {
  0%,
  100% {
    background-position: 0 0;
    transform: translateY(0);
  }

  50% {
    background-position: 0 18%;
    transform: translateY(-2px);
  }
}

@keyframes app-loader-current-flow {
  0%,
  100% {
    transform: translate3d(-4%, 0, 0);
  }

  50% {
    transform: translate3d(4%, -2px, 0);
  }
}

@media (max-width: 700px) {
  .app-loader__logo-shell {
    width: min(34vw, 7.6rem);
  }
}
</style>
