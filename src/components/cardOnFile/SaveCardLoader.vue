<template>
  <div class="save-card-loader" role="status" aria-live="polite">
    <div class="logo-box">
      <img :src="logo" alt="" width="72" height="28" />
      <span class="sweep" />
    </div>
    <span class="visually-hidden">Loading</span>
  </div>
</template>

<script setup lang="ts">
import logo from "@/assets/images/atoa_logo_primary.svg";
</script>

<style scoped>
.save-card-loader {
  display: flex;
  justify-content: center;
  align-items: center;
  /* Fixed height, so the sheet does not jump when the content arrives. */
  height: 200px;
}

.logo-box {
  position: relative;
  overflow: hidden;
  width: 72px;
  height: 28px;
}

.logo-box img {
  display: block;
  width: 72px;
  height: 28px;
  object-fit: contain;
}

.sweep {
  position: absolute;
  top: 0;
  left: 0;
  width: 18px;
  height: 100%;
  background: rgba(255, 255, 255, 0.9);
  filter: blur(4px);
  animation: sweep 1000ms linear infinite;
}

@keyframes sweep {
  from {
    transform: translateX(-200%) rotate(25deg);
  }

  to {
    transform: translateX(350%) rotate(25deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .sweep {
    animation: none;
    display: none;
  }
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}
</style>
