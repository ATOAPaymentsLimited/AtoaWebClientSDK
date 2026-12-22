<template>
  <script type="application/javascript" defer src="qrcode.vue.browser.min.js"></script>

  <link rel="preload" as="image" href="https://atoa-gifs.s3.eu-west-2.amazonaws.com/animated_grid.gif"
    fetchpriority="high" type="image/gif">
  <link rel="preload" as="image" href="https://atoa-gifs.s3.eu-west-2.amazonaws.com/loading_dots.gif"
    fetchpriority="high" type="image/gif">
  <link rel="preload" as="image" href="https://atoa-gifs.s3.eu-west-2.amazonaws.com/icon_processing.gif"
    fetchpriority="high" type="image/gif">
  <link rel="preload" as="image" href="https://atoa-gifs.s3.eu-west-2.amazonaws.com/payment_success.gif"
    fetchpriority="high" type="image/gif">
  <link rel="preload" as="image" href="https://atoa-gifs.s3.eu-west-2.amazonaws.com/scan_qr_mobile.gif"
    fetchpriority="high" type="image/gif">
  <meta
    name="viewport"
    content="width=device-width, initial-scale=1.0"
  />

  <div class="sdk-dialog-container" ref="dialogContainer">
    <div class="sdk-dialog" role="dialog" aria-modal="true" :aria-label="isSaveCardMode ? SAVE_CARD_COPY.dialogLabel : undefined">
      <SaveCardDialog v-if="isSaveCardMode" />
      <PaymentDialog v-else />
    </div>
  </div>
</template>

<script setup lang="ts">
import { onErrorCaptured, onMounted, provide, ref } from 'vue';
import PaymentDialog from '@/components/PaymentDialog.vue';
import SaveCardDialog from '@/components/cardOnFile/SaveCardDialog.vue';
import { sdkTheme } from "@/assets/colors/colors";
import type {
  SdkProps,
} from '@/core/types/SdkOptions';
import { AtoaPayWebSDKError } from '@/core/types/Error';
import { loadFigtreeFont } from '@/core/utils/common';
import { SAVE_CARD_COPY } from '@/core/utils/saveCardMessages';

const dialogContainer = ref<HTMLElement | null>(null);

const props = defineProps<SdkProps>();
const isSaveCardMode = props.mode === 'SAVE_CARD';

provide('environment', props.environment);
provide('paymentRequestId', props.paymentRequestId);
provide('customerDetails', props.customerDetails);
provide('errorHandler', props.onError);
provide('paymentStatusChangeHandler', props.onPaymentStatusChange);
provide('cancelPaymentHandler', props.onUserCancel);
provide('closeHandler', props.onClose);
provide('sessionId', props.sessionId);
provide('cardSavedHandler', props.onCardSaved);

onErrorCaptured((error, instance) => {
  if (props.onError) {
    props.onError(new AtoaPayWebSDKError(
      error.message || String(error),
      {
        componentName: instance?.$options?.name || 'Dialog',
        name: 'Atoa Pay SDK Error'
      }
    ));
  }

  // Return false to prevent error from propagating
  return false;
});

onMounted(() => {
  loadFigtreeFont();

  Object.entries(sdkTheme).forEach(([key, value]) => {
    document.documentElement.style.setProperty(`--${key}`, String(value));
  });
});
</script>

<style>
.sdk-dialog-container {
  font-family: 'Figtree', sans-serif;
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: rgba(0, 0, 0, 0.1);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 9999;
}

</style>