<template>
  <div class="status-container">
    <div class="status-content">
      <img :src="status === 'success' ? checkMark : info" alt="" width="58" height="58" />
      <div class="text">
        <p class="title">{{ titles[status] }}</p>
        <p class="description">
          {{ status === "success" ? SAVE_CARD_COPY.successBody : message || DEFAULT_CARD_ERROR_MESSAGE }}
        </p>
      </div>
      <SaveCardButton v-if="showRetry" @click="$emit('retry')">
        <img class="retry-icon" :src="refresh" alt="" width="20" height="20" />
        {{ SAVE_CARD_COPY.retry }}
      </SaveCardButton>
      <SaveCardButton v-else @click="$emit('close')">
        {{ SAVE_CARD_COPY.close }}
      </SaveCardButton>
    </div>
  </div>
</template>

<script setup lang="ts">
import SaveCardButton from "@/components/cardOnFile/SaveCardButton.vue";
import checkMark from "@/assets/images/save-card/save-card-check-mark.svg";
import info from "@/assets/images/save-card/save-card-info.svg";
import refresh from "@/assets/images/save-card/save-card-refresh.svg";
import { DEFAULT_CARD_ERROR_MESSAGE } from "@/core/utils/cardErrorUtils";
import { SAVE_CARD_COPY } from "@/core/utils/saveCardMessages";

defineProps<{
  status: "failed" | "expired" | "used" | "success";
  message?: string;
  showRetry?: boolean;
}>();

defineEmits<{ retry: []; close: [] }>();

const titles = {
  success: SAVE_CARD_COPY.successTitle,
  failed: SAVE_CARD_COPY.failedTitle,
  expired: SAVE_CARD_COPY.expiredTitle,
  used: SAVE_CARD_COPY.usedTitle,
};
</script>

<style scoped>
/* Content sized, so a bottom sheet has no blank space; the desktop pane centres it below. */
.status-container {
  display: flex;
  justify-content: center;
}

.status-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24px;
  width: 100%;
  text-align: center;
}

.text {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.title {
  text-wrap: balance; /* no single word alone on the last line */
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  line-height: 140%;
  color: var(--base-black);
}

.description {
  text-wrap: pretty; /* no single word alone on the last line */
  margin: 0;
  font-size: 14px;
  line-height: 150%;
  color: #29333a;
}

/* A sheet wider than a phone: the text keeps the 480px column too. */
@media (min-width: 481px) and (max-width: 1023px) {
  .status-content {
    max-width: 480px;
  }
}

/* Short screens: smaller icon and gaps, so the result and its button fit. */
@media (max-height: 600px) {
  .status-content {
    gap: 16px;
  }

  .status-content > img:first-child {
    width: 44px;
    height: 44px;
  }
}

/* Landscape phones: the smallest rhythm. */
@media (max-height: 420px) {
  .status-content {
    gap: 12px;
  }

  .status-content > img:first-child {
    width: 40px;
    height: 40px;
  }

  .text {
    gap: 4px;
  }

  .title {
    font-size: 16px;
  }

  .description {
    font-size: 13px;
    line-height: 140%;
  }

  .status-content :deep(.save-card-button) {
    height: 44px;
  }
}

@media (min-width: 1024px) {
  .status-container {
    flex: 1;
    align-items: center;
  }
}
</style>
