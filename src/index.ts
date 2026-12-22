import { defineCustomElement } from "vue";
import type {
  CardDialogCloseEventData,
  DialogCloseEventData,
  SaveCardSdkOptions,
  SdkOptions,
  SdkProps,
} from "./core/types/SdkOptions";
import { AtoaPayWebSDKError } from "./core/types/Error";
import AtoaPayDialog from "./dialog.vue";
import { validateSdkOptions } from "./core/utils/validateSdkOptions";

const AtoaPaySdkDialogElement = defineCustomElement(AtoaPayDialog);
customElements.define("atoa-pay-sdk-dialog", AtoaPaySdkDialogElement);

// Export types
export type { 
  SdkOptions,
  ErrorEventHandler,
  PaymentStatusEventHandler,
  UserCancelPaymentEventHandler,
  DialogCloseEventData,
  DialogCloseEventHandler,
  SdkMode,
  CardSavedEventHandler,
  SaveCardSdkOptions,
  CardDialogCloseEventData,
  CardDialogCloseEventHandler
} from "./core/types/SdkOptions";

export type { default as CustomerDetails } from "./core/types/CustomerDetails";
export { EnvironmentTypeEnum } from "./core/types/Environment";
export { AtoaPayWebSDKError } from "./core/types/Error";

const openSaveCardDialogs = new Set<HTMLElement>();

export class AtoaWebSdk {
  private dialogElement: HTMLElement | null;
  /** The options as the dialog sees them: every option of either mode. */
  private get opts(): SdkProps | null {
    return (this.providedSdkOptions as SdkProps | null | undefined) ?? null;
  }

  private openerElement: HTMLElement | null = null;
  private createdElements = new Set<HTMLElement>();
  providedSdkOptions?: SdkOptions | SaveCardSdkOptions | null;

  constructor(options?: SdkOptions | SaveCardSdkOptions) {
    this.dialogElement = null;
    this.providedSdkOptions = validateSdkOptions(options);
    return this;
  }

  /**
   * Validates the SDK configuration
   * @param {SdkOptions} options - Object to validate
   * @throws {AtoaPayWebSDKError} If configuration is invalid
   */
  validateSdkOptions(options?: SdkOptions | SaveCardSdkOptions) {
    validateSdkOptions(options);
  }

  /**
   * Shows the payment dialog with provided @param {SdkOptions}
   */
  showPaymentDialog() {
    if (this.opts?.mode === "SAVE_CARD") {
      throw new AtoaPayWebSDKError(
        "[Atoa Web SDK] Use showSaveCardDialog() in SAVE_CARD mode"
      );
    }
    this._showPaymentDialog();
  }

  /**
   * Shows the card saving dialog (mode SAVE_CARD)
   */
  showSaveCardDialog() {
    if (!this.providedSdkOptions) {
      throw new AtoaPayWebSDKError("[Atoa Web SDK] The SDK has been disposed");
    }
    if (this.opts!.mode !== "SAVE_CARD") {
      throw new AtoaPayWebSDKError(
        "[Atoa Web SDK] showSaveCardDialog() requires mode SAVE_CARD"
      );
    }
    if (this.dialogElement) return;
    if (this.isSaveCardDialogOpen()) {
      this.opts!.onError?.(
        new AtoaPayWebSDKError(
          "[Atoa Web SDK] Another save card dialog is already open",
          { code: "DIALOG_ALREADY_OPEN", sessionId: this.opts!.sessionId }
        )
      );
      return;
    }
    this._showPaymentDialog();
  }

  /** A second dialog would share the single Rapyd container id, so only one may be open. */
  private isSaveCardDialogOpen() {
    return [...openSaveCardDialogs].some((element) => element.isConnected);
  }

  _showPaymentDialog() {
    try {
      this.dialogElement = document.createElement("atoa-pay-sdk-dialog");

      Object.assign(this.dialogElement, {
        mode: this.opts?.mode,
        sessionId: this.opts?.sessionId,
        onCardSaved: this.opts?.onCardSaved,
        paymentRequestId: this.opts?.paymentRequestId,
        environment: this.opts?.environment,
        customerDetails: this.opts?.customerDetails,
        onError: this.opts?.onError,
        onPaymentStatusChange: this.opts?.onPaymentStatusChange,
        onUserCancel: this._onCancel.bind(this),
        onClose: this._onClose.bind(this),
      });

      this.createdElements.add(this.dialogElement);
      this.openerElement =
        this.opts?.mode === "SAVE_CARD"
          ? (document.activeElement as HTMLElement | null)
          : null;
      if (this.opts?.mode === "SAVE_CARD") {
        openSaveCardDialogs.add(this.dialogElement);
      }
      document.body.appendChild(this.dialogElement);
    } catch (error) {
      throw new AtoaPayWebSDKError(
        `[Atoa Web SDK] Error displaying payment dialog`,
        {
          originalError:
            error instanceof Error
              ? {
                  name: error.name,
                  message: error.message,
                }
              : String(error),
        }
      );
    }
  }

  _onCancel(paymentRequestId: string) {
    this.removeDialog();
    if (this.opts?.onUserCancel) {
      this.opts?.onUserCancel(paymentRequestId);
    }
  }

  _onClose(data?: DialogCloseEventData | CardDialogCloseEventData) {
    this.removeDialog();
    if (this.opts?.onClose) {
      (this.opts.onClose as (data?: unknown) => void)(data);
    }
  }

  removeDialog() {
    if (this.dialogElement) {
      openSaveCardDialogs.delete(this.dialogElement);
      this.createdElements.delete(this.dialogElement);
      this.dialogElement.remove();
      this.dialogElement = null;
      const opener = this.openerElement;
      this.openerElement = null;
      if (opener?.isConnected) opener.focus?.({ preventScroll: true });
    }
  }

  /**
   * Cleans up resources used by the SDK
   * Removes dialog element, clears event listeners, and resets instance properties
   */
  dispose() {
    this.removeDialog();
    this.createdElements.forEach((element) => {
      openSaveCardDialogs.delete(element);
      element.remove();
    });
    this.createdElements.clear();
    this.dialogElement = null;
    this.providedSdkOptions = null;
  }
}
