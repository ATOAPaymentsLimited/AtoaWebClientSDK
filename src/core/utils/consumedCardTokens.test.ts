/// <reference types="jest" />

import {
  clearConsumedState,
  fingerprintToken,
  getConsumedState,
  markCardTokenConsumed,
} from "./consumedCardTokens";

describe("consumedCardTokens", () => {
  beforeEach(() => sessionStorage.clear());

  it("stores a fingerprint, never the session id", () => {
    markCardTokenConsumed("session-secret");
    expect(getConsumedState("session-secret")).toBe("saved");
    expect(getConsumedState("session-other")).toBeNull();
    expect(sessionStorage.getItem("consumedCardTokenIds")).not.toContain("secret");
    expect(fingerprintToken("a")).toBe(fingerprintToken("a"));
  });

  it("remembers whether the session was saved or failed", () => {
    markCardTokenConsumed("saved-session");
    markCardTokenConsumed("failed-session", "failed");
    expect(getConsumedState("saved-session")).toBe("saved");
    expect(getConsumedState("failed-session")).toBe("failed");
    expect(getConsumedState("new-session")).toBeNull();
  });

  it("lets a session start again once its marker is cleared, and never blocks a new one", () => {
    markCardTokenConsumed("retried", "failed");
    clearConsumedState("retried");
    expect(getConsumedState("retried")).toBeNull();
    expect(getConsumedState("brand-new")).toBeNull();
  });

  it("keeps only the five most recent sessions", () => {
    for (let i = 0; i < 6; i += 1) markCardTokenConsumed(`token-${i}`);
    expect(getConsumedState("token-0")).toBeNull();
    expect(getConsumedState("token-5")).toBe("saved");
  });

  it("ignores an empty token", () => {
    markCardTokenConsumed(undefined);
    expect(getConsumedState("")).toBeNull();
  });
});
