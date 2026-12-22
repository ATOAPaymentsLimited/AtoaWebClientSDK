import { EnvironmentTypeEnum } from "@/core/types/Environment";
import { AtoaPayWebSDKError } from "@/core/types/Error";
import type {
  SaveCardSdkOptions,
  SdkOptions,
  SdkProps,
} from "@/core/types/SdkOptions";

type AnyOptions = SdkOptions | SaveCardSdkOptions;

const MODES = ["PAYMENT", "SAVE_CARD"];

const fail = (message: string): never => {
  throw new AtoaPayWebSDKError(`[Atoa Web SDK] ${message}`);
};

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.trim() !== "";

/**
 * Validates the SDK configuration and returns it normalised (trimmed ids).
 * @throws {AtoaPayWebSDKError} If configuration is invalid
 */
export function validateSdkOptions(options?: AnyOptions | null): AnyOptions {
  return validate(options as SdkProps | null | undefined) as AnyOptions;
}

function validate(options?: SdkProps | null): SdkProps {
  if (options === undefined || options === null) {
    return fail("SDK options required");
  }
  if (typeof options !== "object") {
    return fail("Options must be an object");
  }

  const allowedEnvironments = Object.values(EnvironmentTypeEnum);
  if (
    options.environment &&
    !allowedEnvironments.includes(options.environment)
  ) {
    fail(`Invalid environment. Must be one of: ${allowedEnvironments.join(", ")}`);
  }

  if (options.mode !== undefined && !MODES.includes(options.mode)) {
    fail("Invalid mode. Must be one of: PAYMENT, SAVE_CARD");
  }

  if (options.mode === "SAVE_CARD") {
    if (!options.environment) fail("Environment is required in SAVE_CARD mode");
    if (!isNonEmptyString(options.sessionId)) fail("Session Id is required");
    if (options.paymentRequestId !== undefined) {
      fail("Payment Request Id is not allowed in SAVE_CARD mode");
    }
    return { ...options, sessionId: options.sessionId?.trim() };
  }

  if (options.sessionId !== undefined) {
    fail("Session Id is only allowed in SAVE_CARD mode");
  }
  if (options.paymentRequestId === undefined || options.paymentRequestId === "") {
    fail("Payment Request Id is required");
  }
  return options;
}
