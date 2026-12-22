<template>
  <div class="save-card-rapyd" ref="rootRef">
    <SaveCardLoader v-if="showLoader" class="state-block" />
    <div
      v-show="isVisible"
      ref="placeholderRef"
      class="toolkit-placeholder"
      :class="{ bank: isBankPage, sim: isIn3dsFlow && !isBankPage }"
      :style="cropStyle"
      @scroll="keepPlaceholderUnscrolled"
    />
  </div>
</template>

<script setup lang="ts">
import type MerchantThemeDetails from "@/core/types/MerchantThemeDetails";
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import SaveCardLoader from "@/components/cardOnFile/SaveCardLoader.vue";
import { loadRapydCheckoutToolkit } from "@/core/utils/rapydLoader";
import { RAPYD_BLANK_BELOW, RAPYD_BLANK_ABOVE, rapydHostCss } from "@/components/cardOnFile/saveCardRapydStyles";
import {
  SAVE_CARD_COPY,
  type SaveCardOutcome,
} from "@/core/utils/saveCardMessages";
import {
  outcomeFromMissingPaymentMethod,
  outcomeFromPageLoadFailure,
  outcomeFromToolkitLoadFailure,
  outcomeFromRapydFailure,
} from "@/core/utils/saveCardOutcome";

const props = defineProps<{ cardToken: string; theme?: MerchantThemeDetails }>();

const emit = defineEmits<{
  (e: "saved", paymentMethodId: string): void;
  (e: "outcome", outcome: SaveCardOutcome): void;
  (e: "three-ds", active: boolean): void;
  (e: "busy", active: boolean): void;
  (e: "left-form"): void;
  (e: "saving", active: boolean): void;
  /** True while the loader shows, so the dialog can centre it in the pane. */
  (e: "initial-loading", active: boolean): void;
}>();

const TOOLKIT_CONTAINER_ID = "rapyd-toolkit";
const SLOT_NAME = "rapyd-toolkit";
const RAPYD_ORIGIN = /(^|\.)rapyd\.net$/;
const OWNER_ATTRIBUTE = "data-atoa-sdk";
const rootRef = ref<HTMLElement | null>(null);
const placeholderRef = ref<HTMLElement | null>(null);
const loadingToolkit = ref(false);
const toolkitReady = ref(false);
const isToolkitTransitioning = ref(false);
const isIn3dsFlow = ref(false);
const showError = ref(false);
const isBankPage = ref(false);
const contentHeight = ref(0);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let rapydToolkit: any = null;
let lightContainer: HTMLDivElement | null = null;
let slotElement: HTMLSlotElement | null = null;
let hostStyle: HTMLStyleElement | null = null;
let unmounted = false;

// The form step is cropped to the content height Rapyd reports in ON_RESIZE; 3DS is never cropped.
const cropStyle = computed(() =>
  !isIn3dsFlow.value && contentHeight.value > 0
    ? { height: `${Math.max(0, Math.ceil(contentHeight.value) - RAPYD_BLANK_BELOW - RAPYD_BLANK_ABOVE)}px` }
    : undefined,
);

const isVisible = computed(
  () =>
    (toolkitReady.value || isIn3dsFlow.value) &&
    !isToolkitTransitioning.value &&
    !showError.value &&
    !loadingToolkit.value,
);
const showLoader = computed(
  () =>
    !showError.value &&
    (!toolkitReady.value ||
      loadingToolkit.value ||
      isToolkitTransitioning.value),
);
watch(showLoader, (active) => emit("initial-loading", active), { immediate: true });

// Rapyd finds its container with document.getElementById, so it lives in the light DOM and is slotted in.
function mountLightContainer() {
  const host = (rootRef.value?.getRootNode() as ShadowRoot | undefined)?.host;
  if (!host || !placeholderRef.value) throw new Error("Dialog host not found");

  // Rapyd finds its container by id, so an element of the page with that id cannot be shared.
  // Only containers this SDK created are cleaned up; anything else is the page's own.
  const existing = document.getElementById(TOOLKIT_CONTAINER_ID);
  if (existing?.hasAttribute(OWNER_ATTRIBUTE)) existing.remove();
  else if (existing) throw new Error("The page already has an element with id rapyd-toolkit");

  lightContainer = document.createElement("div");
  lightContainer.id = TOOLKIT_CONTAINER_ID;
  lightContainer.setAttribute(OWNER_ATTRIBUTE, "");
  lightContainer.slot = SLOT_NAME;
  lightContainer.style.cssText = "display:block;width:100%;";
  host.appendChild(lightContainer);

  hostStyle = document.createElement("style");
  hostStyle.textContent = rapydHostCss(TOOLKIT_CONTAINER_ID);
  host.appendChild(hostStyle);

  slotElement = document.createElement("slot");
  slotElement.name = SLOT_NAME;
  placeholderRef.value.appendChild(slotElement);
}

function unmountLightContainer() {
  lightContainer?.remove();
  hostStyle?.remove();
  slotElement?.remove();
  hostStyle = null;
  lightContainer = null;
  slotElement = null;
}

// Rapyd's Cancel (customers with a saved card) fires only a loading cycle: one that starts on a
// ready form and ends with no result, 3DS or page error is that exit, so the dialog asks to confirm.
const LEFT_FORM_GRACE_MS = 1200;
let resultSeen = false;
let cycleOnReadyForm = false;
let leftFormTimer: ReturnType<typeof setTimeout> | undefined;

const loadingHandler = (event: Event) => {
  const loading = Boolean((event as CustomEvent).detail?.loading);
  loadingToolkit.value = loading;
  if (loading) {
    cycleOnReadyForm = toolkitReady.value && !isIn3dsFlow.value;
    resultSeen = false;
    if (cycleOnReadyForm) emit("saving", true);
    return;
  }
  emit("saving", false);
  toolkitReady.value = true;
  if (!isIn3dsFlow.value) isToolkitTransitioning.value = false;
  if (!cycleOnReadyForm) return;
  cycleOnReadyForm = false;
  clearTimeout(leftFormTimer);
  leftFormTimer = setTimeout(() => {
    if (!resultSeen && !unmounted && !isIn3dsFlow.value && !isToolkitTransitioning.value) {
      emit("left-form");
    }
  }, LEFT_FORM_GRACE_MS);
};

const successHandler = (event: Event) => {
  resultSeen = true;
  isToolkitTransitioning.value = true;
  const paymentMethod = (event as CustomEvent).detail?.payment_method;
  if (typeof paymentMethod === "string" && paymentMethod) {
    emit("saved", paymentMethod);
  } else {
    emit("outcome", outcomeFromMissingPaymentMethod());
  }
};

const failureHandler = (event: Event) => {
  resultSeen = true;
  isToolkitTransitioning.value = true;
  const rawError = (event as CustomEvent).detail?.error || "";
  emit("outcome", outcomeFromRapydFailure(rawError));
};

function isRapydTestPage(): boolean {
  try {
    const src = lightContainer?.querySelector("iframe")?.src ?? "";
    return /(^|\.)sandbox/.test(new URL(src).hostname);
  } catch {
    return false;
  }
}

const pendingHandler = (event: Event) => {
  resultSeen = true;
  if ((event as CustomEvent).detail?.next_action !== "3d_verification") return;
  isIn3dsFlow.value = true;
  isToolkitTransitioning.value = true;
  // Rapyd's own test environment serves a simulator that keeps the form's inset; anything else
  // is a real bank page, which is shown as it is.
  isBankPage.value = !isRapydTestPage();
  lightContainer?.classList.add(isBankPage.value ? "atoa-3ds-bank" : "atoa-3ds-sim");
  emit("three-ds", true);
  emit("busy", true);

  const iframe = lightContainer?.querySelector("iframe");
  iframe?.addEventListener(
    "load",
    () => {
      isToolkitTransitioning.value = false;
    },
    { once: true },
  );
};

/** Only the toolkit's own iframe, served from rapyd.net, may end the form with a page error. */
const isFromToolkit = (event: MessageEvent) => {
  try {
    if (!RAPYD_ORIGIN.test(new URL(event.origin).hostname)) return false;
  } catch {
    return false;
  }
  const frame = lightContainer?.querySelector("iframe");
  return Boolean(frame) && event.source === frame?.contentWindow;
};

const messageHandler = (event: MessageEvent) => {
  const data = event.data;
  if (!data || typeof data !== "object") return;
  if (data.type === "ON_RESIZE") {
    const height = Number(data.data?.height ?? data.height);
    if (Number.isFinite(height) && height > 0 && isFromToolkit(event)) {
      contentHeight.value = height;
    }
    return;
  }
  if (data.type !== "ON_GET_PAGE_FAIL" || !isFromToolkit(event)) return;
  emit("outcome", outcomeFromPageLoadFailure(data?.data?.data?.error));
};

function addListeners() {
  window.addEventListener("onLoading", loadingHandler);
  window.addEventListener("onSaveCardDetailsSuccess", successHandler);
  window.addEventListener("onSaveCardDetailsFailure", failureHandler);
  window.addEventListener("onSaveCardDetailsPending", pendingHandler);
  window.addEventListener("message", messageHandler);
}

function removeListeners() {
  clearTimeout(leftFormTimer);
  window.removeEventListener("onLoading", loadingHandler);
  window.removeEventListener("onSaveCardDetailsSuccess", successHandler);
  window.removeEventListener("onSaveCardDetailsFailure", failureHandler);
  window.removeEventListener("onSaveCardDetailsPending", pendingHandler);
  window.removeEventListener("message", messageHandler);
}

async function initialize() {
  showError.value = false;
  contentHeight.value = 0;
  isBankPage.value = false;
  toolkitReady.value = false;
  isToolkitTransitioning.value = false;

  try {
    await loadRapydCheckoutToolkit();
    if (unmounted) return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const Toolkit = (window as any).RapydToolkit;
    if (!Toolkit) throw new Error("RapydToolkit not loaded");

    if (!lightContainer) mountLightContainer();
    addListeners();

    rapydToolkit = new Toolkit({
      button_text: SAVE_CARD_COPY.addCard,
      button_color: props.theme?.colorCode ?? "#0D1011",
      id: props.cardToken,
      close_on_complete: true,
      wait_on_payment_redirect: true,
      page_type: "card_token",
      mobile_view: true, // Rapyd otherwise picks its layout from the user agent (see saveCardRapydStyles)
      style: {
        container: { padding: "0px", margin: "0px" },
        submit: {
          base: {
            backgroundColor: props.theme?.colorCode ?? "#0D1011",
            color: props.theme?.foregroundColor ?? "#ffffff",
            borderRadius: "8px",
            height: "40px",
          },
        },
        cancel: { display: "none" },
        body: { boxShadow: "none", padding: "0px" },
      },
    });
    rapydToolkit.displayToolkit();
  } catch (error) {
    if (unmounted) return;
    showError.value = true;
    toolkitReady.value = false;
    emit("outcome", outcomeFromToolkitLoadFailure(error));
  }
}

function keepPlaceholderUnscrolled(event: Event) {
  const element = event.currentTarget as HTMLElement;
  element.scrollLeft = 0;
  element.scrollTop = 0;
}

function closeToolkit() {
  removeListeners();
  if (rapydToolkit) {
    try {
      rapydToolkit.closeToolkit();
    } catch {
      /* the toolkit may already be closed */
    }
    rapydToolkit = null;
  }
}

onMounted(initialize);

onBeforeUnmount(() => {
  unmounted = true;
  closeToolkit();
  unmountLightContainer();
});
</script>

<style scoped>
.save-card-rapyd { position: relative; width: 100%; min-height: 200px; }

.save-card-rapyd > .state-block {
  position: absolute;
  inset: 0;
  height: auto;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--base-white);
  z-index: 1;
}

.toolkit-placeholder {
  width: 100%;
  overflow: hidden; /* fallback: the scroll handler resets any scroll */
  overflow: clip; /* clip cannot be scrolled, not even by focusing a field */
  overflow-clip-margin: 1px; /* a field's last border pixel sits on the edge at fractional widths */
}

@media (max-width: 359px) { /* the simulator frame bleeds into the sheet's 20px side padding */
  .toolkit-placeholder.sim { margin-inline: -20px; width: calc(100% + 40px); }
}

/* 12px more room between the consent banner and the simulator title */
.toolkit-placeholder.sim { margin-top: 12px; }

.toolkit-placeholder.bank { overflow: visible; }
</style>
