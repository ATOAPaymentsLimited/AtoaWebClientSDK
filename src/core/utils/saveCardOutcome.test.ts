/// <reference types="jest" />

import {
  outcomeFromCardSession,
  outcomeFromConsumedSession,
  outcomeFromLookupError,
  outcomeFromMissingPaymentMethod,
  outcomeFromPageLoadFailure,
  outcomeFromRapydFailure,
  outcomeFromToolkitLoadFailure,
  outcomeFromSandboxLoadError,
  outcomeFromSandboxSession,
  resultFromSandboxSaveError,
} from "./saveCardOutcome";
import {
  DEFAULT_CARD_ERROR_MESSAGE,
  extractErrorCode,
  getCardErrorMessageFromString,
} from "./cardErrorUtils";
import { SAVE_CARD_COPY } from "./saveCardMessages";

describe("cardErrorUtils", () => {
  it("extracts the Rapyd code from the error string", () => {
    expect(extractErrorCode("ERROR_PROCESSING_CARD - [05]")).toBe("05");
    expect(extractErrorCode("ERROR_PROCESSING_CARD - [M9]")).toBe("M9");
    expect(extractErrorCode("")).toBeNull();
  });

  it("maps known codes and falls back to the default message", () => {
    expect(getCardErrorMessageFromString("ERROR_PROCESSING_CARD - [05]")).toBe(
      "Your bank declined the request. Please try adding a different card.",
    );
    expect(getCardErrorMessageFromString("ERROR_PROCESSING_CARD - [99]")).toBe(
      DEFAULT_CARD_ERROR_MESSAGE,
    );
  });
});

describe("saveCardOutcome", () => {
  it("allows a retry after a decline", () => {
    expect(outcomeFromRapydFailure("ERROR_PROCESSING_CARD - [05]")).toMatchObject({
      view: "failed",
      retryable: true,
      code: "CARD_SAVE_FAILED",
      raw: "ERROR_PROCESSING_CARD - [05]",
    });
  });

  it("offers only Close after a 3DS failure, because the token is spent", () => {
    expect(outcomeFromRapydFailure("ERROR_TOKENIZE_CARD_FAIL_ON_3DS")).toMatchObject({
      retryable: false,
      code: "CARD_3DS_FAILED",
      message: SAVE_CARD_COPY.verificationNotCompletedClose,
    });
  });

  it("maps Rapyd page errors", () => {
    expect(outcomeFromPageLoadFailure("ERROR_HOSTED_PAGE_PAGE_EXPIRED")).toMatchObject({
      view: "expired",
      code: "SESSION_EXPIRED",
      retryable: false,
    });
    expect(outcomeFromPageLoadFailure("ERROR_HOSTED_PAGE_GET_CUSTOMER")).toMatchObject({
      view: "failed",
      code: "SESSION_INVALID",
      retryable: false,
    });
    expect(outcomeFromPageLoadFailure(undefined)).toMatchObject({
      retryable: true,
      message: DEFAULT_CARD_ERROR_MESSAGE,
    });
  });

  it("fails a success event without payment_method, with no retry", () => {
    expect(outcomeFromMissingPaymentMethod()).toMatchObject({
      view: "failed",
      retryable: false,
      code: "CARD_NO_PAYMENT_METHOD",
    });
  });

  it("describes a reopened session by how it ended", () => {
    expect(outcomeFromConsumedSession("saved")).toMatchObject({
      view: "used",
      code: "SESSION_USED",
    });
    expect(outcomeFromConsumedSession("failed")).toMatchObject({
      view: "failed",
      code: "CARD_3DS_FAILED",
      retryable: false,
      message: SAVE_CARD_COPY.verificationNotCompletedClose,
    });
  });
});

describe("session lookup mapping", () => {
  it("lets a pending session with a token mount the form, whatever the browser clock says", () => {
    expect(
      outcomeFromCardSession({ status: "PENDING", cardToken: "hp_card_x", expiresInSeconds: 600 }),
    ).toBeNull();
    expect(outcomeFromCardSession({ status: "PENDING", cardToken: "hp_card_x" })).toBeNull();
  });

  it("maps EXPIRED, SAVED and a pending session past its expiry", () => {
    expect(outcomeFromCardSession({ status: "EXPIRED" })).toMatchObject({
      view: "expired",
      code: "SESSION_EXPIRED",
    });
    expect(outcomeFromCardSession({ status: "SAVED" })).toMatchObject({
      view: "used",
      code: "SESSION_USED",
      message: SAVE_CARD_COPY.alreadySaved,
    });
    expect(
      outcomeFromCardSession({ status: "PENDING", cardToken: "hp_card_x", expiresInSeconds: 0 }),
    ).toMatchObject({ code: "SESSION_EXPIRED" });
  });

  it("treats a malformed session as a retryable lookup failure", () => {
    expect(outcomeFromCardSession({ status: "PENDING" })).toMatchObject({
      code: "SESSION_LOOKUP_FAILED",
      retryable: true,
      retryAction: "lookup",
    });
    expect(outcomeFromCardSession({ status: "WHATEVER" })).toMatchObject({
      code: "SESSION_LOOKUP_FAILED",
    });
  });

  it("separates 404 (invalid link) from network and server errors (retry)", () => {
    expect(outcomeFromLookupError({ statusCode: 404 })).toMatchObject({
      code: "SESSION_INVALID",
      retryable: false,
      message: SAVE_CARD_COPY.invalidLink,
    });
    for (const status of [400, 403, 410]) {
      expect(outcomeFromLookupError({ statusCode: status })).toMatchObject({ code: "SESSION_INVALID" });
    }
    for (const error of [{ statusCode: 500 }, { statusCode: 1000 }, new Error("Unexpected token"), undefined]) {
      expect(outcomeFromLookupError(error)).toMatchObject({
        code: "SESSION_LOOKUP_FAILED",
        retryable: true,
        message: SAVE_CARD_COPY.sessionLookupFailure,
      });
    }
  });
});

describe("lookup retry limit", () => {
  it("stops offering Retry once the retries are used up", () => {
    expect(outcomeFromLookupError({ statusCode: 500 }, true)).toMatchObject({
      retryable: false,
      message: SAVE_CARD_COPY.sessionLookupFailureClose,
    });
  });
});

describe("toolkit load failure", () => {
  it("is one retryable failure that keeps the technical message in raw", () => {
    expect(outcomeFromToolkitLoadFailure(new Error("blocked by CSP"))).toMatchObject({
      view: "failed",
      retryable: true,
      code: "CARD_TOOLKIT_LOAD_FAILED",
      message: SAVE_CARD_COPY.toolkitLoadFailure,
      raw: "blocked by CSP",
    });
  });
});

describe("sandbox mapping", () => {
  it("shows the same view for the same state as production", () => {
    expect(outcomeFromSandboxSession({ valid: true, expired: true, used: false })).toMatchObject({
      view: "expired",
      message: SAVE_CARD_COPY.expiredLink,
    });
    expect(outcomeFromSandboxSession({ valid: true, expired: false, used: true })).toMatchObject({
      view: "used",
      message: SAVE_CARD_COPY.alreadySaved,
    });
    expect(outcomeFromSandboxSession({ valid: false, expired: false, used: false })).toMatchObject({
      view: "failed",
      code: "SESSION_INVALID",
    });
    expect(outcomeFromSandboxSession({ valid: true, expired: false, used: false })).toBeNull();
  });

  it("never shows raw engine or backend text when the session cannot load", () => {
    expect(outcomeFromSandboxLoadError({ statusCode: 404, message: "Session not found" })).toMatchObject({
      code: "SESSION_INVALID",
      message: SAVE_CARD_COPY.invalidLink,
    });
    const outcome = outcomeFromSandboxLoadError(new Error("Expected property name or '}' in JSON"));
    expect(outcome.message).toBe(SAVE_CARD_COPY.sandboxSessionLoadFailure);
    expect(outcome.retryable).toBe(true);
  });

  it("keeps a typed card problem inline and ends the session only for link errors", () => {
    expect(
      resultFromSandboxSaveError({ statusCode: 400, message: "The card has expired. Please choose a different payment method." }),
    ).toEqual({ inlineError: "The card has expired. Please choose a different payment method." });
    expect(
      resultFromSandboxSaveError({ statusCode: 400, message: "This add-card link has expired" }),
    ).toMatchObject({ outcome: { code: "SESSION_EXPIRED" } });
    expect(
      resultFromSandboxSaveError({ statusCode: 400, message: "Link already used" }),
    ).toMatchObject({ outcome: { code: "SESSION_USED" } });
    expect(resultFromSandboxSaveError(new Error("Oops! An unknown error occurred."))).toEqual({
      inlineError: SAVE_CARD_COPY.sandboxSaveFailure,
    });
  });
});
