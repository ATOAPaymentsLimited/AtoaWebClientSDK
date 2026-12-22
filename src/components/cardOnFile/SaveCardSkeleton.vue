<template>
  <span class="skeleton" :style="{ width }" aria-hidden="true" />
</template>

<script setup lang="ts">
withDefaults(defineProps<{ width?: string }>(), { width: "120px" });
</script>

<style scoped>
.skeleton {
  display: block;
  height: 20px;
  border-radius: 6px;
  background: linear-gradient(90deg, #f2f5f6 0%, #f6f8f9 50%, #f2f5f6 100%);
  background-size: 200% 100%;
  animation: skeleton 1500ms cubic-bezier(0.2, 0, 0, 1) infinite;
}

@keyframes skeleton {
  from {
    background-position: 200% 0;
  }

  to {
    background-position: -200% 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .skeleton {
    animation: none;
  }
}
</style>
