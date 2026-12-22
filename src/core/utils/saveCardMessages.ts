export const SAVE_CARD_COPY = {
  successTitle: "Card Added Successfully",
  successBody:
    "Your card has been securely saved and is ready for future payments.",
  failedTitle: "Unable to Add Card",
  expiredTitle: "This session has expired",
  usedTitle: "This session has already been used",
  retry: "Retry",
  close: "Close",
  addCard: "Add card",
  dialogLabel: "Add your card",
  invalidLink:
    "This session is no longer valid. Please close this window and try again from the business’s page.",
  expiredLink:
    "Please close this window and try adding your card again.",
  alreadySaved:
    "Your card was already saved. Close this window, or start again from the business’s page if you need to add another card.",
  verificationNotCompletedClose:
    "We couldn’t save your card because the verification wasn’t completed. Please close this window and try again.",
  sessionLookupFailure: "We couldn’t load the card form. Please try again.",
  sessionLookupFailureClose:
    "We couldn’t load the card form. Please close this window and try again.",
  stillChecking:
    "Your card is still being checked. If you leave now, it may still be saved.",
  sandboxSessionLoadFailure:
    "Unable to load the test card form. Please try again.",
  sandboxSaveFailure: "Unable to save card. Please try again.",
  toolkitLoadFailure: "Unable to load card save form. Please try again.",
} as const;

/** A server message that ends the session, as opposed to one about the card that was typed. */
export const SANDBOX_TERMINAL_ERROR =
  /already (been )?used|no longer valid|(link|session|token)\b.*\bexpired|\bexpired\b.*\b(link|session|token)/i;

export const RAPYD_3DS_FAILURE = "ERROR_TOKENIZE_CARD_FAIL_ON_3DS";
export const RAPYD_PAGE_EXPIRED = "ERROR_HOSTED_PAGE_PAGE_EXPIRED";
export const RAPYD_PAGE_CUSTOMER_ERROR = "ERROR_HOSTED_PAGE_GET_CUSTOMER";

export type SaveCardErrorCode =
  | "CARD_SAVE_FAILED"
  | "CARD_3DS_FAILED"
  | "CARD_NO_PAYMENT_METHOD"
  | "SESSION_EXPIRED"
  | "SESSION_USED"
  | "SESSION_INVALID"
  | "SESSION_LOOKUP_FAILED"
  | "CARD_PAGE_LOAD_FAILED"
  | "CARD_TOOLKIT_LOAD_FAILED";

export type SaveCardOutcome = {
  view: "failed" | "expired" | "used";
  message: string;
  retryable: boolean;
  code: SaveCardErrorCode;
  raw?: string;
  /** What Retry does: remount the card form (default) or run the session lookup again. */
  retryAction?: "form" | "lookup";
};

/** Outcomes after which the session can never save a card, whatever Rapyd replays later. */
export const SPENT_SESSION_CODES: readonly SaveCardErrorCode[] = [
  "CARD_3DS_FAILED",
  "CARD_NO_PAYMENT_METHOD",
];

export const MAX_LOOKUP_RETRIES = 3;
