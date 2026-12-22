import { computed, ref } from "vue";
import type MerchantThemeDetails from "@/core/types/MerchantThemeDetails";
import { EnvironmentTypeEnum } from "@/core/types/Environment";
import type {
  CardDialogCloseEventHandler,
  CardSavedEventHandler,
  ErrorEventHandler,
  UserCancelPaymentEventHandler,
} from "@/core/types/SdkOptions";
import { CardSessionService } from "@/core/services/CardSessionService";
import {
  CountryService,
  type CountryProfile,
} from "@/core/services/CountryService";
import {
  getConsumedState,
  markCardTokenConsumed,
} from "@/core/utils/consumedCardTokens";
import { cardStorageEntity, legalFooter } from "@/core/utils/regionContent";
import {
  MAX_LOOKUP_RETRIES,
  SPENT_SESSION_CODES,
  type SaveCardOutcome,
} from "@/core/utils/saveCardMessages";
import {
  announcementFor,
  withLookupRetryLimit,
  outcomeFromCardSession,
  outcomeFromConsumedSession,
  outcomeFromMissingPaymentMethod,
} from "@/core/utils/saveCardOutcome";
import { createHostNotifier } from "@/components/cardOnFile/saveCardHost";
import { createExpiryTimer } from "@/components/cardOnFile/saveCardExpiry";
import { createSaveCardLookup } from "@/components/cardOnFile/saveCardLookup";


export type SaveCardView = "form" | "success" | "failed" | "expired" | "used";

export interface SaveCardFlowDeps {
  sessionId: string;
  environment?: EnvironmentTypeEnum;
  onError?: ErrorEventHandler;
  onCardSaved?: CardSavedEventHandler;
  onUserCancel?: UserCancelPaymentEventHandler;
  onClose?: CardDialogCloseEventHandler;
  cardSessions?: Pick<CardSessionService, "getCardSession">;
  countries?: Pick<CountryService, "getCountry">;
  now?: () => number;
  /** Monotonic clock for the expiry deadline; the wall clock can be wrong or change. */
  monotonic?: () => number;
}

/**
 * The session, outcome and callback logic of the save card dialog. Every call to the host goes
 * through `notify`, so nothing reaches it after the dialog was cancelled or closed, and a host
 * callback that throws cannot break the dialog.
 */
export function createSaveCardFlow(deps: SaveCardFlowDeps) {
  const { sessionId } = deps;
  const environment = deps.environment ?? EnvironmentTypeEnum.PRODUCTION;
  const now = deps.now ?? Date.now;
  const monotonic = deps.monotonic ?? (() => performance.now());

  // A sandbox session id is Atoa's own sandbox_ token, so it needs no lookup.
  const isSandbox = sessionId.startsWith("sandbox_");

  const view = ref<SaveCardView>("form");
  const statusMessage = ref("");
  const canRetry = ref(false);
  const attempt = ref(0);
  const isIn3dsFlow = ref(false);
  const showCancellationDialog = ref(false);
  const isLookingUp = ref(!isSandbox);
  const isSandboxLoading = ref(isSandbox);
  const cardToken = ref("");
  const businessName = ref("");
  const theme = ref<MerchantThemeDetails | undefined>();
  const countryProfile = ref<CountryProfile>();
  const countryReady = ref(isSandbox);
  /** A save or a 3DS check is in progress. */
  const busy = ref(false);
  // Rapyd is processing a save request (before any 3DS step): leaving may still end with a saved card.
  const saving = ref(false);
  const inFlight = computed(() => busy.value || saving.value);

  let finished = false;
  let disposed = false;
  let retryAction: "form" | "lookup" = "form";
  let finalStatus: "SAVED" | "FAILED" | "EXPIRED" | "USED" = "FAILED";
  let savedPaymentMethodId: string | undefined;
  let finalCode: string | undefined;
  let lookupFailures = 0;

  const isPreparing = computed(() => isLookingUp.value || isSandboxLoading.value);
  const merchantName = computed(() => businessName.value || "Merchant");
  const storageEntity = computed(() => cardStorageEntity(countryProfile.value));
  const legalText = computed(() =>
    legalFooter(countryProfile.value, new Date(now()).getFullYear()),
  );
  const announcement = computed(() => {
    if (isPreparing.value) return "Loading";
    return view.value === "form"
      ? ""
      : announcementFor(view.value, statusMessage.value);
  });

  const { notify, reportError } = createHostNotifier(sessionId, deps.onError, () => disposed);

  const expiry = createExpiryTimer({
    monotonic,
    isStopped: () => finished || disposed,
    isBusy: () => busy.value,
    onExpired: () =>
      handleOutcome(outcomeFromCardSession({ status: "EXPIRED" }) as SaveCardOutcome),
  });

  /** After this many failed lookups Retry is withdrawn, so a permanent error cannot loop. */
  function limitLookupRetries(outcome: SaveCardOutcome): SaveCardOutcome {
    if (outcome.retryAction !== "lookup" || !outcome.retryable) return outcome;
    lookupFailures += 1;
    return withLookupRetryLimit(outcome, lookupFailures);
  }

  function showOutcome(raw: SaveCardOutcome) {
    const outcome = limitLookupRetries(raw);
    view.value = outcome.view;
    statusMessage.value = outcome.message;
    canRetry.value = outcome.retryable;
    retryAction = outcome.retryAction ?? "form";
    finished = !outcome.retryable;
    finalStatus = ({ expired: "EXPIRED", used: "USED", failed: "FAILED" } as const)[outcome.view];
    finalCode = outcome.code;
    isIn3dsFlow.value = false;
    busy.value = false;
    saving.value = false;
    showCancellationDialog.value = false;
    if (finished) expiry.clear();
    // A spent token must never be trusted again.
    if (SPENT_SESSION_CODES.includes(outcome.code) && !outcome.retryable) {
      markCardTokenConsumed(sessionId, "failed");
    }
    reportError("[Atoa Web SDK] Card could not be saved", {
      code: outcome.code,
      rawError: outcome.raw,
      errorMessage: outcome.message,
      retryable: outcome.retryable,
    });
  }

  function handleOutcome(outcome: SaveCardOutcome) {
    if (finished || disposed) return;
    if (expiry.passedWhileBusy() && outcome.retryable) {
      showOutcome(outcomeFromCardSession({ status: "EXPIRED" }) as SaveCardOutcome);
      return;
    }
    showOutcome(outcome);
  }

  function handleSaved(paymentMethodId: string) {
    if (finished || disposed) return;
    const spent = getConsumedState(sessionId);
    if (spent) {
      // Rapyd replays a success event for a spent token, which is never proof of a new card.
      showOutcome(outcomeFromConsumedSession(spent));
      return;
    }
    if (!paymentMethodId) {
      showOutcome(outcomeFromMissingPaymentMethod());
      return;
    }
    finished = true;
    finalStatus = "SAVED";
    finalCode = undefined;
    savedPaymentMethodId = paymentMethodId;
    expiry.clear();
    markCardTokenConsumed(sessionId, "saved");
    isIn3dsFlow.value = false;
    busy.value = false;
    saving.value = false;
    showCancellationDialog.value = false;
    view.value = "success";
    notify(deps.onCardSaved, { sessionId, paymentMethodId });
  }

  function close() {
    notify(deps.onClose, {
      status: finalStatus,
      sessionId,
      paymentMethodId: savedPaymentMethodId,
      code: finalCode,
    });
  }

  /** The X button and Escape: leave straight away after a final result, otherwise confirm. */
  function requestClose() {
    if (disposed) return;
    if (showCancellationDialog.value) {
      showCancellationDialog.value = false;
      return;
    }
    // A result screen, even one with Retry, has nothing in progress to confirm.
    if (finished || view.value !== "form") {
      close();
      return;
    }
    showCancellationDialog.value = true;
  }

  function confirmCancel() {
    showCancellationDialog.value = false;
    if (finished || disposed) return;
    notify(deps.onUserCancel, sessionId);
    dispose();
  }

  function dismissCancel() {
    showCancellationDialog.value = false;
  }

  function showSpentSession(): boolean {
    const spent = getConsumedState(sessionId);
    if (!spent) return false;
    isLookingUp.value = false;
    isSandboxLoading.value = false;
    countryReady.value = true;
    showOutcome(outcomeFromConsumedSession(spent));
    return true;
  }

  function handlePageShow(event: { persisted?: boolean }) {
    if (event.persisted && view.value === "form") showSpentSession();
  }

  const lookup = createSaveCardLookup({
    sessionId,
    environment,
    cardSessions: deps.cardSessions ?? new CardSessionService(),
    countries: deps.countries ?? new CountryService(),
    isDisposed: () => disposed,
    retriesExhausted: () => lookupFailures >= MAX_LOOKUP_RETRIES,
    isLookingUp,
    cardToken,
    businessName,
    theme,
    countryProfile,
    countryReady,
    onOutcome: (outcome) => showOutcome(outcome),
    onRemaining: expiry.arm,
  });

  /** The customer's tap on Retry: what it does depends on how the last attempt failed. */
  function handleRetry() {
    // Cleared at once, so a second tap before the screen changes does nothing.
    if (disposed || !canRetry.value) return;
    const action = retryAction;
    view.value = "form";
    statusMessage.value = "";
    canRetry.value = false;
    isIn3dsFlow.value = false;
    finished = false;
    if (action === "lookup" && !isSandbox) {
      void lookup.lookup();
      return;
    }
    if (isSandbox) isSandboxLoading.value = true;
    attempt.value += 1;
  }

  /** The customer left the card form through the provider's own Cancel button. */
  function handleLeftForm() {
    if (finished || disposed || busy.value) return;
    attempt.value += 1;
    showCancellationDialog.value = true;
  }

  function setSandboxSession(name?: string) {
    if (disposed) return;
    if (name) businessName.value = name;
    isSandboxLoading.value = false;
  }

  function setBusy(value: boolean) {
    if (!disposed && !finished) busy.value = value;
  }

  function setSaving(value: boolean) {
    if (!disposed && !finished) saving.value = value;
  }

  function start() {
    if (showSpentSession()) return;
    if (!isSandbox) void lookup.lookup();
  }

  function dispose() {
    disposed = true;
    lookup.abort();
    expiry.clear();
  }

  return {
    isSandbox,
    view,
    statusMessage,
    canRetry,
    attempt,
    isIn3dsFlow,
    showCancellationDialog,
    isPreparing,
    countryReady,
    busy,
    inFlight,
    setSaving,
    announcement,
    cardToken,
    merchantName,
    theme,
    storageEntity,
    legalText,
    start,
    dispose,
    handleOutcome,
    handleSaved,
    handleRetry,
    handlePageShow,
    requestClose,
    confirmCancel,
    dismissCancel,
    setSandboxSession,
    setBusy,
    handleLeftForm,
  };
}
