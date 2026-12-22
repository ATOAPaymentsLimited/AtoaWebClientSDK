import {
  DEFAULT_CARD_ERROR_MESSAGE,
  getCardErrorMessageFromString,
} from "@/core/utils/cardErrorUtils";
import {
  RAPYD_3DS_FAILURE,
  RAPYD_PAGE_CUSTOMER_ERROR,
  MAX_LOOKUP_RETRIES,
  RAPYD_PAGE_EXPIRED,
  SANDBOX_TERMINAL_ERROR,
  SAVE_CARD_COPY,
  type SaveCardOutcome,
} from "@/core/utils/saveCardMessages";

const expired = (message: string, raw?: string): SaveCardOutcome => ({
  view: "expired",
  message,
  retryable: false,
  code: "SESSION_EXPIRED",
  raw,
});

const used = (message: string): SaveCardOutcome => ({
  view: "used",
  message,
  retryable: false,
  code: "SESSION_USED",
});

const invalid = (raw?: string): SaveCardOutcome => ({
  view: "failed",
  message: SAVE_CARD_COPY.invalidLink,
  retryable: false,
  code: "SESSION_INVALID",
  raw,
});

const statusOf = (error: unknown): unknown =>
  (error as { statusCode?: unknown } | undefined)?.statusCode;

/** After MAX_LOOKUP_RETRIES retries a lookup failure can only be closed. */
export function withLookupRetryLimit(
  outcome: SaveCardOutcome,
  failures: number,
): SaveCardOutcome {
  if (failures <= MAX_LOOKUP_RETRIES) return outcome;
  return {
    ...outcome,
    retryable: false,
    message: SAVE_CARD_COPY.sessionLookupFailureClose,
  };
}

/** What a screen reader hears for a result screen. */
export function announcementFor(
  view: "success" | "failed" | "expired" | "used",
  message: string,
): string {
  const titles = {
    success: SAVE_CARD_COPY.successTitle,
    failed: SAVE_CARD_COPY.failedTitle,
    expired: SAVE_CARD_COPY.expiredTitle,
    used: SAVE_CARD_COPY.usedTitle,
  };
  return view === "success" ? titles.success : `${titles[view]}. ${message}`;
}

/** Maps a Rapyd onSaveCardDetailsFailure error string to what the dialog shows. */
export function outcomeFromRapydFailure(rawError: string): SaveCardOutcome {
  if (rawError === RAPYD_3DS_FAILURE) {
    // The token is spent and there is no retry route: the customer starts again from the page.
    return {
      view: "failed",
      message: SAVE_CARD_COPY.verificationNotCompletedClose,
      retryable: false,
      code: "CARD_3DS_FAILED",
      raw: rawError,
    };
  }
  return {
    view: "failed",
    message: getCardErrorMessageFromString(rawError),
    retryable: true,
    code: "CARD_SAVE_FAILED",
    raw: rawError,
  };
}

/** The Rapyd toolkit script or its container could not be loaded. Reported once, as this outcome. */
export function outcomeFromToolkitLoadFailure(error: unknown): SaveCardOutcome {
  return {
    view: "failed",
    message: SAVE_CARD_COPY.toolkitLoadFailure,
    retryable: true,
    code: "CARD_TOOLKIT_LOAD_FAILED",
    raw: error instanceof Error ? error.message : undefined,
  };
}

/** Maps the Rapyd ON_GET_PAGE_FAIL postMessage error code to what the dialog shows. */
export function outcomeFromPageLoadFailure(
  errorCode?: string,
): SaveCardOutcome {
  if (errorCode === RAPYD_PAGE_EXPIRED) {
    return expired(SAVE_CARD_COPY.expiredLink, errorCode);
  }
  if (errorCode === RAPYD_PAGE_CUSTOMER_ERROR) return invalid(errorCode);
  return {
    view: "failed",
    message: DEFAULT_CARD_ERROR_MESSAGE,
    retryable: true,
    code: "CARD_PAGE_LOAD_FAILED",
    raw: errorCode,
  };
}

/** A success event without payment_method is treated as a failed verification. */
export function outcomeFromMissingPaymentMethod(): SaveCardOutcome {
  return {
    view: "failed",
    message: SAVE_CARD_COPY.verificationNotCompletedClose,
    retryable: false,
    code: "CARD_NO_PAYMENT_METHOD",
  };
}

/** The same session reopened after a save or a spent verification in this tab. */
export function outcomeFromConsumedSession(
  state: "saved" | "failed",
): SaveCardOutcome {
  if (state === "saved") return used(SAVE_CARD_COPY.alreadySaved);
  return {
    view: "failed",
    message: SAVE_CARD_COPY.verificationNotCompletedClose,
    retryable: false,
    code: "CARD_3DS_FAILED",
    raw: "SESSION_ALREADY_FAILED",
  };
}

/** Sandbox session flags to outcome, or null when the session is usable. */
export function outcomeFromSandboxSession(session: {
  valid: boolean;
  expired: boolean;
  used: boolean;
}): SaveCardOutcome | null {
  if (session.expired) return expired(SAVE_CARD_COPY.expiredLink);
  if (session.used) return used(SAVE_CARD_COPY.alreadySaved);
  if (!session.valid) return invalid();
  return null;
}

const REJECTED_STATUSES = [400, 403, 404, 410];

/**
 * The session lookup failed. A refused or unknown session is an invalid link; anything else may
 * succeed on retry, until the retries are used up and the dialog can only be closed.
 */
export function outcomeFromLookupError(
  error: unknown,
  retriesExhausted = false,
): SaveCardOutcome {
  const status = statusOf(error);
  if (typeof status === "number" && REJECTED_STATUSES.includes(status)) {
    return invalid(`HTTP ${status}`);
  }
  return {
    view: "failed",
    message: retriesExhausted
      ? SAVE_CARD_COPY.sessionLookupFailureClose
      : SAVE_CARD_COPY.sessionLookupFailure,
    retryable: !retriesExhausted,
    retryAction: "lookup",
    code: "SESSION_LOOKUP_FAILED",
    raw: String(status ?? "NETWORK"),
  };
}

/** Maps the card session lookup to what the dialog shows, or null when the form can mount. */
export function outcomeFromCardSession(session: {
  status?: string;
  cardToken?: string;
  expiresInSeconds?: number;
}): SaveCardOutcome | null {
  if (session.status === "EXPIRED") return expired(SAVE_CARD_COPY.expiredLink);
  if (session.status === "SAVED") return used(SAVE_CARD_COPY.alreadySaved);
  if (session.status !== "PENDING" || !session.cardToken) {
    return outcomeFromLookupError(undefined);
  }
  // Only the server's own remaining time is trusted here, never the browser clock.
  if (
    typeof session.expiresInSeconds === "number" &&
    session.expiresInSeconds <= 0
  ) {
    return expired(SAVE_CARD_COPY.expiredLink);
  }
  return null;
}

/** The sandbox session could not be loaded: a refused session is invalid, the rest is retryable. */
export function outcomeFromSandboxLoadError(error: unknown): SaveCardOutcome {
  const status = statusOf(error);
  if (typeof status === "number" && REJECTED_STATUSES.includes(status)) {
    return invalid(`HTTP ${status}`);
  }
  return {
    view: "failed",
    message: SAVE_CARD_COPY.sandboxSessionLoadFailure,
    retryable: true,
    retryAction: "lookup",
    code: "CARD_PAGE_LOAD_FAILED",
    raw: String(status ?? "NETWORK"),
  };
}

/**
 * A sandbox save failed. The server text is shown only for a 400 about the typed card, never an
 * engine or network message; a message that ends the session becomes a final outcome.
 */
export function resultFromSandboxSaveError(
  error: unknown,
): { outcome: SaveCardOutcome } | { inlineError: string } {
  const message = (error as { message?: string } | undefined)?.message ?? "";
  if (statusOf(error) !== 400) {
    return { inlineError: SAVE_CARD_COPY.sandboxSaveFailure };
  }
  if (!SANDBOX_TERMINAL_ERROR.test(message)) {
    return { inlineError: message || SAVE_CARD_COPY.sandboxSaveFailure };
  }
  if (/used/i.test(message)) return { outcome: used(message) };
  if (/expired/i.test(message)) return { outcome: expired(message) };
  return { outcome: invalid() };
}
