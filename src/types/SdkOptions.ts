import type CustomerDetails from "./CustomerDetails";
import type { EnvironmentTypeEnum } from "./Environment";
import type { AtoaPayWebSDKError } from "./Error";

export type ErrorEventHandler = (error: AtoaPayWebSDKError) => void;

export type PaymentStatusEventHandler = (data: {
  status: string;
  paymentRequestId: string;
  paymentIdempotencyId?: string;
  callbackParams?: Record<string, string>;
  atoaSignature?: string;
  atoaSignatureHash?: string;
}) => void;

export type UserCancelPaymentEventHandler = (paymentRequestId: string) => void;

export type DialogCloseEventData = {
  status: string;
  paymentRequestId: string;
  paymentIdempotencyId: string;
  callbackParams?: Record<string, string>;
  atoaSignature?: string;
  atoaSignatureHash?: string;
};

export type DialogCloseEventHandler = (data?: DialogCloseEventData) => void;

export interface SdkOptions {
  environment: EnvironmentTypeEnum;
  paymentRequestId: string;
  customerDetails?: CustomerDetails;
  onError?: ErrorEventHandler;
  onPaymentStatusChange?: PaymentStatusEventHandler;
  onUserCancel?: UserCancelPaymentEventHandler;
  onClose?: DialogCloseEventHandler;
}

export type SdkMode = "PAYMENT" | "SAVE_CARD";

export type CardSavedEventHandler = (data: {
  sessionId: string;
  paymentMethodId: string;
}) => void;

/** What onClose receives in SAVE_CARD mode: only the fields that apply to saving a card. */
export type CardDialogCloseEventData = {
  status: "SAVED" | "FAILED" | "EXPIRED" | "USED";
  sessionId: string;
  paymentMethodId?: string;
  code?: string;
};

export type CardDialogCloseEventHandler = (data?: CardDialogCloseEventData) => void;

/** Options for mode SAVE_CARD, used with showSaveCardDialog(). */
export interface SaveCardSdkOptions {
  environment: EnvironmentTypeEnum;
  mode: "SAVE_CARD";
  sessionId: string;
  onError?: ErrorEventHandler;
  onCardSaved?: CardSavedEventHandler;
  onUserCancel?: UserCancelPaymentEventHandler;
  onClose?: CardDialogCloseEventHandler;
}

/** What the dialog element receives: every option of either mode, all optional. */
export interface SdkProps {
  environment: EnvironmentTypeEnum;
  mode?: SdkMode;
  paymentRequestId?: string;
  sessionId?: string;
  customerDetails?: CustomerDetails;
  onError?: ErrorEventHandler;
  onPaymentStatusChange?: PaymentStatusEventHandler;
  onCardSaved?: CardSavedEventHandler;
  onUserCancel?: UserCancelPaymentEventHandler;
  onClose?: DialogCloseEventHandler | CardDialogCloseEventHandler;
}
