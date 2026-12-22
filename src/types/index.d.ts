// Type definitions for Atoa Web Client SDK
// Project: https://github.com/ATOAPaymentsLimited/AtoaWebClientSDK

import { 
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
  CardDialogCloseEventHandler,
  CustomerDetails,
  EnvironmentTypeEnum,
  AtoaPayWebSDKError
} from './core';

export { 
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
  CardDialogCloseEventHandler,
  CustomerDetails,
  EnvironmentTypeEnum,
  AtoaPayWebSDKError
};

export declare class AtoaWebSdk {
  private dialogElement: HTMLElement | null;
  providedSdkOptions?: SdkOptions | SaveCardSdkOptions | null;
  
  constructor(options?: SdkOptions | SaveCardSdkOptions);
  validateSdkOptions(options?: SdkOptions | SaveCardSdkOptions): void;
  showPaymentDialog(): void;
  showSaveCardDialog(): void;
  removeDialog(): void;
  dispose(): void;
} 