/// <reference types="jest" />

jest.mock("@/core/services/CardSessionService", () => ({ CardSessionService: jest.fn() }));
jest.mock("@/core/services/CountryService", () => ({ CountryService: jest.fn() }));

import { createSaveCardFlow } from "./saveCardFlow";
import { EnvironmentTypeEnum } from "@/core/types/Environment";
import { SAVE_CARD_COPY } from "@/core/utils/saveCardMessages";
import { getConsumedState } from "@/core/utils/consumedCardTokens";
import { outcomeFromRapydFailure, outcomeFromToolkitLoadFailure } from "@/core/utils/saveCardOutcome";

const pending = (extra = {}) => ({
  status: "PENDING",
  cardToken: "hp_card_x",
  businessName: "Shop",
  country: "GB",
  expiresInSeconds: 60,
  ...extra,
});

const THREE_DS = "ERROR_TOKENIZE_CARD_FAIL_ON_3DS";

function setup(
  options: {
    session?: unknown;
    lookupError?: unknown;
    sessionId?: string;
    clock?: { value: number };
  } = {},
) {
  const handlers = {
    onError: jest.fn(),
    onCardSaved: jest.fn(),
    onUserCancel: jest.fn(),
    onClose: jest.fn(),
  };
  const getCardSession = jest.fn(() =>
    options.lookupError ? Promise.reject(options.lookupError) : Promise.resolve(options.session ?? pending()),
  );
  const getCountry = jest.fn(() => Promise.resolve({ text: {} }));
  const flow = createSaveCardFlow({
    sessionId: options.sessionId ?? `session-${Math.random()}`,
    environment: EnvironmentTypeEnum.PRODUCTION,
    ...handlers,
    cardSessions: { getCardSession } as never,
    countries: { getCountry } as never,
    monotonic: () => options.clock?.value ?? 0,
  });
  return { flow, handlers, getCardSession };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const microtasks = async () => {
  for (let i = 0; i < 4; i += 1) await Promise.resolve();
};

describe("saveCardFlow", () => {
  beforeEach(() => {
    sessionStorage.clear();
    jest.useRealTimers();
  });

  it("mounts the form from a pending session", async () => {
    const { flow } = setup();
    flow.start();
    await flush();
    expect(flow.cardToken.value).toBe("hp_card_x");
    expect(flow.merchantName.value).toBe("Shop");
    expect(flow.isPreparing.value).toBe(false);
  });

  it("keeps onCardSaved and onUserCancel exclusive when the leave dialog is open", async () => {
    const { flow, handlers } = setup();
    flow.start();
    await flush();
    flow.requestClose();
    expect(flow.showCancellationDialog.value).toBe(true);
    flow.handleSaved("card_1");
    expect(flow.showCancellationDialog.value).toBe(false);
    flow.confirmCancel();
    expect(handlers.onCardSaved).toHaveBeenCalledTimes(1);
    expect(handlers.onCardSaved).toHaveBeenCalledWith({ sessionId: expect.any(String), paymentMethodId: "card_1" });
    expect(handlers.onUserCancel).not.toHaveBeenCalled();
  });

  it("keeps the success screen open until the customer closes it", async () => {
    jest.useFakeTimers();
    const { flow, handlers } = setup({ sessionId: "s-ok" });
    flow.handleSaved("card_1");
    jest.advanceTimersByTime(60_000);
    expect(handlers.onClose).not.toHaveBeenCalled();
    flow.requestClose();
    expect(handlers.onClose).toHaveBeenCalledWith(
      expect.objectContaining({ status: "SAVED", sessionId: "s-ok", paymentMethodId: "card_1" }),
    );
  });

  it("calls onUserCancel with the session id and nothing after it", async () => {
    const { flow, handlers } = setup({ sessionId: "s-cancel" });
    flow.start();
    flow.requestClose();
    flow.confirmCancel();
    expect(handlers.onUserCancel).toHaveBeenCalledWith("s-cancel");
    await flush();
    flow.handleOutcome(outcomeFromRapydFailure("ERROR_PROCESSING_CARD - [05]"));
    flow.handleSaved("card_1");
    expect(handlers.onError).not.toHaveBeenCalled();
    expect(handlers.onCardSaved).not.toHaveBeenCalled();
  });

  it("does not call the host after dispose, even when the lookup answers late", async () => {
    const { flow, handlers } = setup({ lookupError: { statusCode: 500 } });
    flow.start();
    flow.dispose();
    await flush();
    expect(handlers.onError).not.toHaveBeenCalled();
  });

  it("survives a host callback that throws", async () => {
    jest.useFakeTimers();
    const { flow, handlers } = setup();
    handlers.onCardSaved.mockImplementation(() => {
      throw new Error("host bug");
    });
    flow.handleSaved("card_1");
    expect(flow.view.value).toBe("success");
    expect(() => jest.advanceTimersByTime(1)).toThrow("host bug");
    flow.requestClose();
    expect(handlers.onClose).toHaveBeenCalledTimes(1);
  });

  describe("3DS failure and the new session", () => {
    it("marks the session spent, offers only Close, and refuses a replayed success", async () => {
      const { flow, handlers } = setup({ sessionId: "s-3ds" });
      flow.start();
      await flush();
      flow.handleOutcome(outcomeFromRapydFailure(THREE_DS));
      expect(getConsumedState("s-3ds")).toBe("failed");
      expect(flow.canRetry.value).toBe(false);
      expect(flow.statusMessage.value).toBe(SAVE_CARD_COPY.verificationNotCompletedClose);

      flow.handleSaved("card_old");
      expect(handlers.onCardSaved).not.toHaveBeenCalled();
    });

    it("refuses a reopened session whose 3DS failed, with the close wording and no lookup", async () => {
      const first = setup({ sessionId: "s-reopen" });
      first.flow.start();
      await flush();
      first.flow.handleOutcome(outcomeFromRapydFailure(THREE_DS));
      const reopened = setup({ sessionId: "s-reopen" });
      reopened.flow.start();
      expect(reopened.flow.view.value).toBe("failed");
      expect(reopened.flow.canRetry.value).toBe(false);
      expect(reopened.flow.statusMessage.value).toBe(SAVE_CARD_COPY.verificationNotCompletedClose);
      expect(reopened.getCardSession).not.toHaveBeenCalled();
    });

    it("shows the close-only failed view after a failed 3DS and reports it once", async () => {
      const { flow, handlers } = setup({ sessionId: "s-3ds-close" });
      flow.start();
      await flush();
      flow.handleOutcome(outcomeFromRapydFailure(THREE_DS));
      expect(flow.view.value).toBe("failed");
      expect(flow.canRetry.value).toBe(false);
      expect(flow.statusMessage.value).toBe(SAVE_CARD_COPY.verificationNotCompletedClose);
      expect(handlers.onError).toHaveBeenCalledTimes(1);
      expect(handlers.onError).toHaveBeenCalledWith(
        expect.objectContaining({ details: expect.objectContaining({ code: "CARD_3DS_FAILED", retryable: false }) }),
      );
      flow.handleRetry();
      expect(flow.view.value).toBe("failed");
    });

    it("keeps Retry on the same token after a decline", async () => {
      const { flow } = setup({ sessionId: "s-decline-retry" });
      flow.start();
      await flush();
      flow.handleOutcome(outcomeFromRapydFailure("ERROR_PROCESSING_CARD - [05]"));
      expect(getConsumedState("s-decline-retry")).toBeNull();
      const attempt = flow.attempt.value;
      flow.handleRetry();
      expect(flow.attempt.value).toBe(attempt + 1);
      expect(flow.cardToken.value).toBe("hp_card_x");
    });
  });

  describe("expiry", () => {
    it("shows the expired view when the server's remaining time passes, on a monotonic clock", async () => {
      jest.useFakeTimers();
      const clock = { value: 0 };
      const { flow, handlers } = setup({ session: pending({ expiresInSeconds: 5 }), clock });
      flow.start();
      await microtasks();
      clock.value = 5_001;
      jest.advanceTimersByTime(5_001);
      expect(flow.view.value).toBe("expired");
      expect(handlers.onError).toHaveBeenCalledWith(
        expect.objectContaining({ details: expect.objectContaining({ code: "SESSION_EXPIRED" }) }),
      );
    });

    it("cleans the expiry timer on dispose", async () => {
      jest.useFakeTimers();
      const clock = { value: 0 };
      const { flow, handlers } = setup({ session: pending({ expiresInSeconds: 5 }), clock });
      flow.start();
      await microtasks();
      flow.dispose();
      clock.value = 10_000;
      jest.advanceTimersByTime(10_000);
      expect(handlers.onError).not.toHaveBeenCalled();
    });

    it("never interrupts a save or a 3DS check in progress, the real outcome wins", async () => {
      jest.useFakeTimers();
      const clock = { value: 0 };
      const { flow, handlers } = setup({ session: pending({ expiresInSeconds: 5 }), clock });
      flow.start();
      await microtasks();
      flow.setBusy(true);
      clock.value = 5_001;
      jest.advanceTimersByTime(5_001);
      expect(flow.view.value).toBe("form");
      expect(handlers.onError).not.toHaveBeenCalled();

      flow.handleSaved("card_1");
      expect(flow.view.value).toBe("success");
      expect(handlers.onCardSaved).toHaveBeenCalledTimes(1);
    });

    it("shows the expired view when a retryable failure arrives after the deadline passed in flight", async () => {
      jest.useFakeTimers();
      const clock = { value: 0 };
      const { flow } = setup({ session: pending({ expiresInSeconds: 5 }), clock });
      flow.start();
      await microtasks();
      flow.setBusy(true);
      clock.value = 5_001;
      jest.advanceTimersByTime(5_001);
      flow.handleOutcome(outcomeFromRapydFailure("ERROR_PROCESSING_CARD - [05]"));
      expect(flow.view.value).toBe("expired");
    });
  });

  describe("lookup failures", () => {
    it("retries a failed lookup, but not an invalid link", async () => {
      const { flow, getCardSession } = setup({ lookupError: { statusCode: 500 } });
      flow.start();
      await flush();
      expect(flow.canRetry.value).toBe(true);
      flow.handleRetry();
      await flush();
      expect(getCardSession).toHaveBeenCalledTimes(2);

      const missing = setup({ lookupError: { statusCode: 404 } });
      missing.flow.start();
      await flush();
      expect(missing.flow.canRetry.value).toBe(false);
      expect(missing.flow.statusMessage.value).toBe(SAVE_CARD_COPY.invalidLink);
    });

    it("stops offering Retry after three failed retries of a permanent error", async () => {
      const { flow, getCardSession } = setup({ lookupError: { statusCode: 500 } });
      flow.start();
      await flush();
      for (let i = 0; i < 3; i += 1) {
        expect(flow.canRetry.value).toBe(true);
        flow.handleRetry();
        await flush();
      }
      expect(getCardSession).toHaveBeenCalledTimes(4);
      expect(flow.canRetry.value).toBe(false);
      expect(flow.statusMessage.value).toBe(SAVE_CARD_COPY.sessionLookupFailureClose);
    });

    it("shows an already saved session without a card token", async () => {
      const { flow, handlers } = setup({ session: { status: "SAVED", businessName: "Shop" } });
      flow.start();
      await flush();
      expect(flow.view.value).toBe("used");
      expect(flow.cardToken.value).toBe("");
      expect(handlers.onError).toHaveBeenCalledWith(
        expect.objectContaining({ details: expect.objectContaining({ code: "SESSION_USED", sessionId: expect.any(String) }) }),
      );
    });
  });

  it("closes straight away from a retryable failure screen, with the outcome and no confirmation", async () => {
    const { flow, handlers } = setup({ sessionId: "s-close-failed" });
    flow.start();
    await flush();
    flow.handleOutcome(outcomeFromRapydFailure("ERROR_PROCESSING_CARD - [05]"));
    flow.requestClose();
    expect(flow.showCancellationDialog.value).toBe(false);
    expect(handlers.onUserCancel).not.toHaveBeenCalled();
    expect(handlers.onClose).toHaveBeenCalledWith({ status: "FAILED", sessionId: "s-close-failed", paymentMethodId: undefined, code: "CARD_SAVE_FAILED" });
  });

  it("remounts the form once for a double tap on Retry after a decline", async () => {
    const { flow } = setup({ sessionId: "s-double" });
    flow.start();
    await flush();
    flow.handleOutcome(outcomeFromRapydFailure("ERROR_PROCESSING_CARD - [05]"));
    const attempt = flow.attempt.value;
    flow.handleRetry();
    flow.handleRetry();
    expect(flow.attempt.value).toBe(attempt + 1);
  });

  it("uses the busy wording for a save in flight, and drops it when a result arrives", async () => {
    const { flow } = setup({ sessionId: "s-saving" });
    flow.start();
    await flush();
    expect(flow.inFlight.value).toBe(false);
    flow.setSaving(true);
    expect(flow.inFlight.value).toBe(true);
    flow.handleOutcome(outcomeFromRapydFailure("ERROR_PROCESSING_CARD - [05]"));
    expect(flow.inFlight.value).toBe(false);
  });

  it("reports a toolkit load failure to onError exactly once", async () => {
    const { flow, handlers } = setup({ sessionId: "s-toolkit" });
    flow.start();
    await flush();
    flow.handleOutcome(outcomeFromToolkitLoadFailure(new Error("blocked")));
    expect(handlers.onError).toHaveBeenCalledTimes(1);
    expect(handlers.onError).toHaveBeenCalledWith(
      expect.objectContaining({ details: expect.objectContaining({ code: "CARD_TOOLKIT_LOAD_FAILED", retryable: true }) }),
    );
  });

  it("closes an open leave confirmation when a result arrives, so none is left over the result", async () => {
    const { flow } = setup({ sessionId: "s-leave-result" });
    flow.start();
    await flush();
    flow.setBusy(true);
    flow.requestClose();
    expect(flow.showCancellationDialog.value).toBe(true);
    flow.handleOutcome(outcomeFromRapydFailure("ERROR_PROCESSING_CARD - [05]"));
    expect(flow.showCancellationDialog.value).toBe(false);
    expect(flow.view.value).toBe("failed");
  });

  it("asks to confirm and remounts the form when the customer leaves it through the provider's Cancel", async () => {
    const { flow } = setup({ sessionId: "s-left" });
    flow.start();
    await flush();
    const attempt = flow.attempt.value;
    flow.handleLeftForm();
    expect(flow.showCancellationDialog.value).toBe(true);
    expect(flow.attempt.value).toBe(attempt + 1);
    flow.dismissCancel();
    flow.setBusy(true);
    flow.handleLeftForm();
    expect(flow.attempt.value).toBe(attempt + 1);
  });

  it("does not mark a retryable decline as spent", async () => {
    const { flow } = setup({ sessionId: "s-decline" });
    flow.start();
    await flush();
    flow.handleOutcome(outcomeFromRapydFailure("ERROR_PROCESSING_CARD - [05]"));
    expect(getConsumedState("s-decline")).toBeNull();
    expect(flow.canRetry.value).toBe(true);
  });

  it("renders the form before the country answers and hides the legal text until it does", async () => {
    let resolveCountry: (value: unknown) => void = () => {};
    const flow = createSaveCardFlow({
      sessionId: "s-country",
      environment: EnvironmentTypeEnum.PRODUCTION,
      cardSessions: {
        getCardSession: () => Promise.resolve(pending({ country: "IE" })),
      } as never,
      countries: {
        getCountry: () =>
          new Promise((resolve) => {
            resolveCountry = resolve;
          }),
      } as never,
    });
    flow.start();
    await flush();
    expect(flow.cardToken.value).toBe("hp_card_x");
    expect(flow.countryReady.value).toBe(false);
    resolveCountry({ text: { legalFooter: "EU text {year}", cardStorageEntity: "Rapyd Europe" } });
    await flush();
    expect(flow.countryReady.value).toBe(true);
    expect(flow.storageEntity.value).toBe("Rapyd Europe");
  });
});
