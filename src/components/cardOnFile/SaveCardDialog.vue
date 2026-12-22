<template>
  <div class="save-card-container" :style="[viewportStyle, themeStyle]">
    <div ref="dialogRef" class="save-card-dialog" tabindex="-1">
      <div class="visually-hidden" role="status" aria-live="polite">
        {{ flow.announcement.value }}
      </div>
      <div class="content-row">
        <SaveCardLeftPane
          v-if="!isMobileWidth"
          :name="flow.merchantName.value"
          :loading="flow.isPreparing.value"
          :themed="Boolean(flow.theme.value)"
        />

        <div class="content-right">
          <div class="right-pane">
            <div class="right-pane-header" :class="{ scrolled }">
              <div v-if="isMobileWidth" class="merchant-row">
                <div class="merchant-logo"><img :src="placeholder" alt="" /></div>
                <SaveCardSkeleton v-if="flow.isPreparing.value" />
                <p v-else class="merchant-name">{{ flow.merchantName.value }}</p>
              </div>
              <SaveCardCloseButton @click="flow.requestClose()" />
            </div>

            <div class="right-pane-body" @scroll="onBodyScroll">
              <SaveCardStatus
                v-if="flow.view.value !== 'form'"
                :status="flow.view.value"
                :message="flow.statusMessage.value"
                :show-retry="flow.canRetry.value"
                @retry="flow.handleRetry()"
                @close="flow.requestClose()"
              />
              <SaveCardLoader v-else-if="flow.isPreparing.value && !flow.isSandbox" class="prepare-loader" />
              <div v-else class="form-view" :class="{ loading: flow.isPreparing.value || rapydLoading }">
                <SaveCardConsent
                  v-if="!flow.isSandbox && flow.countryReady.value"
                  v-show="!rapydLoading"
                  :entity="flow.storageEntity.value"
                />
                <SaveCardSandbox
                  v-if="flow.isSandbox"
                  :key="flow.attempt.value"
                  :card-token="sessionId"
                  @saved="flow.handleSaved"
                  @outcome="flow.handleOutcome"
                  @loaded="flow.setSandboxSession"
                  @busy="flow.setBusy"
                />
                <SaveCardRapyd
                  v-else-if="flow.cardToken.value"
                  :key="flow.attempt.value"
                  :card-token="flow.cardToken.value"
                  :theme="flow.theme.value"
                  @saved="flow.handleSaved"
                  @outcome="flow.handleOutcome"
                  @three-ds="flow.isIn3dsFlow.value = true"
                  @busy="flow.setBusy"
                  @saving="flow.setSaving"
                  @left-form="flow.handleLeftForm()"
                  @initial-loading="rapydLoading = $event"
                />
              </div>
              <LeftPaneFooter
                v-if="isMobileWidth"
                class="mobile-footer"
                :show-trust-badges="false"
                help-lead="Need help?"
              />
            </div>

            <SaveCardLeaveDialog
              :show="flow.showCancellationDialog.value"
              :busy="flow.inFlight.value"
              :instant="flow.view.value !== 'form'"
              @dismiss="flow.dismissCancel()"
              @confirm="flow.confirmCancel()"
            />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, inject, nextTick, onBeforeUnmount, onMounted, provide, ref, watch } from "vue";
import { useVisualViewport } from "@/components/cardOnFile/useVisualViewport";
import SaveCardCloseButton from "@/components/cardOnFile/SaveCardCloseButton.vue";
import SaveCardConsent from "@/components/cardOnFile/SaveCardConsent.vue";
import SaveCardLeaveDialog from "@/components/cardOnFile/SaveCardLeaveDialog.vue";
import LeftPaneFooter from "@/components/leftPane/LeftPaneFooter.vue";
import SaveCardSkeleton from "@/components/cardOnFile/SaveCardSkeleton.vue";
import placeholder from "@/assets/images/store_image_placeholder.svg";
import SaveCardLeftPane from "@/components/cardOnFile/SaveCardLeftPane.vue";
import SaveCardLoader from "@/components/cardOnFile/SaveCardLoader.vue";
import SaveCardRapyd from "@/components/cardOnFile/SaveCardRapyd.vue";
import SaveCardSandbox from "@/components/cardOnFile/SaveCardSandbox.vue";
import SaveCardStatus from "@/components/cardOnFile/SaveCardStatus.vue";
import { createSaveCardFlow } from "@/components/cardOnFile/saveCardFlow";
import { useDialogA11y } from "@/components/cardOnFile/useDialogA11y";
import { useScrollLock } from "@/components/cardOnFile/useScrollLock";
import { EnvironmentTypeEnum } from "@/core/types/Environment";
import type {
  CardDialogCloseEventHandler,
  CardSavedEventHandler,
  ErrorEventHandler,
  UserCancelPaymentEventHandler,
} from "@/core/types/SdkOptions";

const sessionId = inject<string>("sessionId", "");

const flow = createSaveCardFlow({
  sessionId,
  environment: inject<EnvironmentTypeEnum>("environment"),
  onError: inject<ErrorEventHandler>("errorHandler"),
  onCardSaved: inject<CardSavedEventHandler>("cardSavedHandler"),
  onUserCancel: inject<UserCancelPaymentEventHandler>("cancelPaymentHandler"),
  onClose: inject<CardDialogCloseEventHandler>("closeHandler"),
});

const dialogRef = ref<HTMLElement | null>(null);
const rapydLoading = ref(false);
const scrolled = ref(false);
const onBodyScroll = (event: Event) => {
  scrolled.value = (event.currentTarget as HTMLElement).scrollTop > 0;
};
const width = ref(window.innerWidth);
const isMobileWidth = computed(() => width.value < 1024);
provide("isMobileWidth", isMobileWidth);

// Focus goes back to whatever opened the leave confirmation once it closes, however it closes.
let leaveOpener: HTMLElement | null = null;
watch(
  () => flow.showCancellationDialog.value,
  (shown) => {
    if (shown) {
      leaveOpener = (dialogRef.value?.getRootNode() as ShadowRoot | undefined)
        ?.activeElement as HTMLElement | null;
      return;
    }
    const target = leaveOpener ?? dialogRef.value;
    leaveOpener = null;
    nextTick(() => target?.focus({ preventScroll: true }));
  },
  { flush: "sync" },
);

useDialogA11y(
  dialogRef,
  () => (flow.showCancellationDialog.value ? flow.dismissCancel() : flow.requestClose()),
  () =>
    flow.showCancellationDialog.value
      ? (dialogRef.value?.querySelector(".leave-dialog") as HTMLElement | null)
      : null,
);
useScrollLock();
const viewportStyle = useVisualViewport();

// The footer text colour follows the merchant's checkout colours through the same injection key
// the payment dialog uses.
provide(
  "paymentRequestDetails",
  computed(() => ({ merchantThemeDetails: flow.theme.value })),
);
const themeStyle = computed(() =>
  flow.theme.value
    ? {
        "--save-card-accent": flow.theme.value.colorCode,
        "--save-card-on-accent": flow.theme.value.foregroundColor,
      }
    : {},
);

const handleResize = () => {
  width.value = window.innerWidth;
};

onMounted(() => {
  window.addEventListener("resize", handleResize);
  window.addEventListener("pageshow", flow.handlePageShow);
  flow.start();
});

onBeforeUnmount(() => {
  window.removeEventListener("resize", handleResize);
  window.removeEventListener("pageshow", flow.handlePageShow);
  flow.dispose();
});
</script>

<style scoped src="./SaveCardDialog.css"></style>
