<template>
  <button
    class="save-card-button"
    :type="type"
    :aria-busy="loading || undefined"
    :disabled="disabled"
    @click="onClick"
  >
    <span v-if="loading" class="spinner" aria-hidden="true">
      <i v-for="spoke in 12" :key="spoke" :style="{ '--spoke': spoke }" />
    </span>
    <slot />
  </button>
</template>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{ type?: "button" | "submit"; loading?: boolean; disabled?: boolean }>(),
  { type: "button", loading: false, disabled: false },
);

const emit = defineEmits<{ click: [event: MouseEvent] }>();

// A loading button stays black and full strength, it just ignores taps.
function onClick(event: MouseEvent) {
  if (props.loading) {
    event.preventDefault();
    return;
  }
  emit("click", event);
}
</script>

<style scoped>
.save-card-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  height: 48px;
  padding: 0 24px;
  border: none;
  border-radius: 10px;
  background: var(--save-card-accent, var(--base-black));
  color: var(--save-card-on-accent, var(--base-white));
  font-family: inherit;
  font-size: 16px;
  font-weight: 700;
  line-height: 150%;
  transition: background-color 0.2s ease;
  cursor: pointer;
}

.save-card-button:hover {
  background: var(--save-card-accent, #29333a);
  filter: brightness(1.12);
}

.save-card-button[aria-busy="true"] {
  cursor: default;
}

.save-card-button:focus-visible {
  outline: 4px solid rgba(228, 38, 70, 0.16); /* the Regal focus ring */
  outline-offset: 0;
  box-shadow: 0 0 0 1px #29333a;
}

.spinner {
  position: relative;
  width: 24px;
  height: 24px;
  flex: none;
}

.spinner i {
  position: absolute;
  left: 11px;
  top: 2px;
  width: 2px;
  height: 6px;
  border-radius: 1px;
  background: #fff;
  transform-origin: 1px 10px;
  transform: rotate(calc(var(--spoke) * 30deg));
  opacity: 0.2;
  animation: spoke 1.2s linear infinite;
  animation-delay: calc(var(--spoke) * 0.1s - 1.2s);
}

@keyframes spoke {
  from {
    opacity: 1;
  }

  to {
    opacity: 0.2;
  }
}

@media (prefers-reduced-motion: reduce) {
  .spinner i {
    animation: none;
    opacity: 0.6;
  }
}
</style>
