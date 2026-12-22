<template>
  <Transition name="fade" :css="!instant">
    <div v-if="show" class="leave-overlay" :class="{ mobile: isMobileWidth }">
      <div
        ref="dialogRef"
        class="leave-dialog"
        :class="{ pointer: !usedKeyboard }"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="leave-title"
        aria-describedby="leave-text"
      >
        <h2 id="leave-title" class="dialog-title">Are you sure you want to leave?</h2>
        <p id="leave-text" class="dialog-warning">
          {{ busy ? SAVE_CARD_COPY.stillChecking : "Clicking continue will close this and take you back." }}
        </p>
        <div class="dialog-actions">
          <button ref="dismissRef" class="dialog-button dismiss" @click="$emit('dismiss')">
            Dismiss
          </button>
          <button class="dialog-button confirm" @click="$emit('confirm')">Continue</button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { inject, nextTick, onBeforeUnmount, onMounted, ref, watch, type ComputedRef } from "vue";
import { SAVE_CARD_COPY } from "@/core/utils/saveCardMessages";

// instant: a result view has replaced the form, so the sheet goes at once, with no fade.
const props = defineProps<{ show: boolean; busy: boolean; instant?: boolean }>();

defineEmits<{ dismiss: []; confirm: [] }>();

// The ring on Dismiss shows only when the sheet was opened from the keyboard, not by a tap or click.
const usedKeyboard = ref(false);
const markKeyboard = () => (usedKeyboard.value = true);
const markPointer = () => (usedKeyboard.value = false);
onMounted(() => {
  window.addEventListener("keydown", markKeyboard, true);
  window.addEventListener("pointerdown", markPointer, true);
});
onBeforeUnmount(() => {
  window.removeEventListener("keydown", markKeyboard, true);
  window.removeEventListener("pointerdown", markPointer, true);
});

const isMobileWidth = inject<ComputedRef<boolean>>("isMobileWidth");
const dialogRef = ref<HTMLElement | null>(null);
const dismissRef = ref<HTMLButtonElement | null>(null);

// Dismiss is the safe default. The parent returns focus to the control that opened this dialog.
watch(
  () => props.show,
  async (shown) => {
    if (!shown) return;
    await nextTick();
    dismissRef.value?.focus();
  },
);
</script>

<style scoped>
.leave-overlay {
  border-radius: 0 16px 16px 0; /* follows the dialog's corner, and clips the sheet to it */
  overflow: hidden;
  position: absolute;
  inset: 0;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  z-index: 1000;
}

.leave-overlay.mobile {
  border-radius: 0; /* a plain full-viewport scrim */
  position: fixed;
}

.leave-dialog {
  background-color: var(--base-white);
  border-radius: 12px 12px 0 0;
  padding: 24px 20px calc(24px + env(safe-area-inset-bottom, 0px));
  width: 100%;
  box-sizing: border-box;
}

.dialog-title {
  font-size: 18px;
  font-weight: 700;
  margin: 0 0 8px 0;
  color: var(--base-black);
}

.dialog-warning {
  text-wrap: balance; /* no short last line, such as "be saved." */
  font-size: 14px;
  color: var(--grey-500);
  margin: 0;
}

.dialog-actions {
  display: flex;
  gap: 12px;
  margin-top: 24px;
}

.dialog-button {
  flex: 1;
  height: 48px;
  padding: 0 24px;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;
  transition: background-color 0.2s ease;
}

.leave-dialog.pointer .dialog-button:focus-visible {
  outline: none;
  box-shadow: none;
}

@media (min-width: 481px) and (max-width: 1023px) {
  .leave-dialog {
    padding-inline: max(20px, calc((100% - 480px) / 2)); /* the sheet's content keeps the 480px column */
  }
}

.dialog-button:focus-visible {
  outline: 4px solid rgba(228, 38, 70, 0.16); /* the Regal focus ring */
  outline-offset: 0;
  box-shadow: 0 0 0 1px #29333a;
}

.dialog-button.dismiss {
  background-color: var(--base-white);
  border: 1px solid var(--grey-300);
  color: var(--base-black);
}

.dialog-button.dismiss:hover {
  background-color: var(--grey-50);
}

.dialog-button.confirm {
  background-color: var(--save-card-accent, var(--base-black));
  border: none;
  color: var(--save-card-on-accent, white);
}

.dialog-button.confirm:hover {
  background-color: var(--save-card-accent, var(--grey-900));
  filter: brightness(1.12);
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
