import { AtoaPayWebSDKError } from "@/core/types/Error";
import type { ErrorEventHandler } from "@/core/types/SdkOptions";

/**
 * Every call to the host goes through here: nothing reaches it once the dialog is gone, and a
 * host callback that throws cannot break the dialog.
 */
export function createHostNotifier(
  sessionId: string,
  onError: ErrorEventHandler | undefined,
  isDisposed: () => boolean,
) {
  function notify<A extends unknown[]>(
    handler: ((...args: A) => void) | undefined,
    ...args: A
  ) {
    if (isDisposed() || !handler) return;
    try {
      handler(...args);
    } catch (error) {
      // Surface a host bug to the host without letting it break the dialog.
      setTimeout(() => {
        throw error;
      });
    }
  }

  function reportError(message: string, details: Record<string, unknown>) {
    notify(
      onError,
      new AtoaPayWebSDKError(message, {
        componentName: "SaveCardDialog",
        sessionId,
        ...details,
      }),
    );
  }

  return { notify, reportError };
}
