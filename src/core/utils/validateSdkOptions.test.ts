/// <reference types="jest" />

import { validateSdkOptions } from "./validateSdkOptions";
import { EnvironmentTypeEnum } from "@/core/types/Environment";
import type { SdkOptions } from "@/core/types/SdkOptions";

const save = (extra: Record<string, unknown> = {}) =>
  ({
    environment: EnvironmentTypeEnum.SANDBOX,
    mode: "SAVE_CARD",
    sessionId: "abc",
    ...extra,
  }) as unknown as SdkOptions;

describe("validateSdkOptions", () => {
  it("accepts payment and save card options and trims the session id", () => {
    expect(
      validateSdkOptions({ environment: EnvironmentTypeEnum.SANDBOX, paymentRequestId: "pr_1" }),
    ).toMatchObject({ paymentRequestId: "pr_1" });
    expect((validateSdkOptions(save({ sessionId: "  abc  " })) as { sessionId?: string }).sessionId).toBe("abc");
  });

  it("rejects missing options, a bad mode and a bad environment", () => {
    expect(() => validateSdkOptions(undefined)).toThrow("SDK options required");
    expect(() => validateSdkOptions("x" as never)).toThrow("must be an object");
    expect(() => validateSdkOptions(save({ mode: "OTHER" }))).toThrow("Invalid mode");
    expect(() => validateSdkOptions(save({ environment: "STAGING" }))).toThrow("Invalid environment");
  });

  it("requires a real session id and an environment in SAVE_CARD mode", () => {
    for (const sessionId of [undefined, "", "   ", 42, {}]) {
      expect(() => validateSdkOptions(save({ sessionId }))).toThrow("Session Id is required");
    }
    expect(() => validateSdkOptions(save({ environment: undefined }))).toThrow("Environment is required");
  });

  it("keeps the two modes apart", () => {
    expect(() => validateSdkOptions(save({ paymentRequestId: "pr_1" }))).toThrow("not allowed in SAVE_CARD");
    expect(() =>
      validateSdkOptions({ environment: EnvironmentTypeEnum.SANDBOX, paymentRequestId: "pr_1", sessionId: "abc" } as never),
    ).toThrow("only allowed in SAVE_CARD");
    expect(() => validateSdkOptions({ environment: EnvironmentTypeEnum.SANDBOX } as never)).toThrow(
      "Payment Request Id is required",
    );
  });

  it("is pure: the options passed in are never changed", () => {
    const options = save({ sessionId: "  abc  " });
    const copy = JSON.parse(JSON.stringify(options));
    validateSdkOptions(options);
    expect(options).toEqual(copy);
  });
});
