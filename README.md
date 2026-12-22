# Atoa Web Client SDK

The official web client SDK for integrating Atoa Payments into web applications.

[![npm version](https://img.shields.io/npm/v/@atoapayments/atoa-web-client-sdk.svg)](https://www.npmjs.com/package/@atoapayments/atoa-web-client-sdk)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)

**Required:** Before using this SDK, you must follow the [Getting Started Guide](https://docs.atoa.me/introduction) to set up your Atoa developer account and obtain API credentials.

## Overview

The Atoa Web Client SDK allows merchants to easily integrate Atoa Payments into their web applications. The SDK provides a simple interface for showing a payment dialog that supports both **pay-by-bank** and **card payments** (including Visa, Mastercard, Apple Pay, and Google Pay), handling the entire payment flow securely and efficiently.

## Installation

```bash
npm install @atoapayments/atoa-web-client-sdk
```

## Usage

### ES Modules / TypeScript

```javascript
import { AtoaWebSdk } from "@atoapayments/atoa-web-client-sdk";

// Initialize the SDK with environment
const sdk = new AtoaWebSdk({
  environment: "PRODUCTION", // 'SANDBOX' for testing
  paymentRequestId: "your-payment-request-id",
  customerDetails: {
    phoneCountryCode: "44",
    phoneNumber: "1234567890",
    email: "test@mail.com",
  }, // Optional – enables one-click payments for return users
  onError: (error) => {
    // Optional: Show error message to user
    // Example: showToast(error.message || "Something went wrong");
  },
  onPaymentStatusChange: (data) => {
    // Optional: Handle real-time status updates
    if (data.status === "COMPLETED") {
      // Example: Redirect to confirmation page
      // window.location.href = `/payment-success?order=${data.paymentRequestId}`;
    }
  },
  onClose: (data) => {
    // Optional: Track close event or navigate to order summary
    // Example: window.location.href = '/order-summary';
  },
  onUserCancel: (paymentRequestId) => {
    // Optional: Track close event or navigate to order summary
    // Example: window.location.href = '/order-summary';
  },
});

// Show payment dialog
sdk.showPaymentDialog();
```

### HTML Script Tag

```html
<script type="module">
  import { AtoaWebSdk } from "https://unpkg.com/@atoapayments/atoa-web-client-sdk";

  // Initialize the SDK with environment
  const sdk = new AtoaWebSdk({
    environment: "PRODUCTION", // 'SANDBOX' for testing
    paymentRequestId: "your-payment-request-id",
    customerDetails: {
      phoneCountryCode: "44",
      phoneNumber: "1234567890",
      email: "test@mail.com",
    }, // Optional – enables one-click payments for return users
    onError: (error) => {
      // Optional: Show error message to user
      // Example: showToast(error.message || "Something went wrong");
    },
    onPaymentStatusChange: (data) => {
      // Optional: Handle real-time status updates
      if (data.status === "COMPLETED") {
        // Example: Redirect to confirmation page
        // window.location.href = `/payment-success?order=${data.paymentRequestId}`;
      }
    },
    onClose: (data) => {
      // Optional: Track close event or navigate to order summary
      // Example: window.location.href = '/order-summary';
    },
    onUserCancel: (paymentRequestId) => {
      // Optional: Track close event or navigate to order summary
      // Example: window.location.href = '/order-summary';
    },
  });

  document.getElementById("payment-button").addEventListener("click", () => {
    sdk.showPaymentDialog();
  });
</script>
```

### Customer Details for Previously Used Banks

The SDK supports displaying banks the customer has previously paid with through the `customerDetails` parameter:

#### Using Customer Details

```javascript
const sdk = new AtoaWebSdk({
  environment: "PRODUCTION",
  paymentRequestId: "your-payment-request-id",
  customerDetails: {
    phoneCountryCode: "44",
    phoneNumber: "1234567890",
    email: "test@mail.com",
  },
  // ... other options
});
```

#### Important Notes About Customer Details

- **Customer Identification**: Either email OR both phoneNumber and phoneCountryCode must be provided in customerDetails. `phoneCountryCode` is the **customer's** dialling code without a `+` — `"44"` for the UK, `"353"` for Ireland — and is unrelated to the merchant's own country. If both are provided, phoneNumber and phoneCountryCode will take precedence.
- **Returning Customers**: For returning customers, providing the same customerDetails allows the SDK to offer the option to pay with banks they've previously used.
- **Security**: The information about previously used banks is securely stored by Atoa, not in your application.
- **Optional**: This parameter is optional. If not provided, each payment will be treated as a new transaction without showing previously used banks.

#### Apple Pay Setup

To use Apple Pay with the Web SDK, please contact [Support](https://help.paywithatoa.co.uk). We’ll verify your domain ownership with Apple and get everything set up for you. This won’t impact your payments.

## Saving a card (card on file)

Use `mode: "SAVE_CARD"` to let a customer save a card without paying. The dialog shows the card form only: no amount and no pay by bank option.

```javascript
const sdk = new AtoaWebSdk({
  environment: "PRODUCTION", // or "SANDBOX"; required in this mode
  mode: "SAVE_CARD",
  sessionId: sessionId, // created by your server, see below
  onCardSaved: ({ sessionId, paymentMethodId }) => {},
  onError: (error) => console.log(error.details.code, error.details.sessionId),
  onUserCancel: (sessionId) => {},
  onClose: (data) => {}, // data: { status, sessionId, paymentMethodId?, code? }
});
sdk.showSaveCardDialog();
```

### Creating a session

Your server creates the Atoa customer, then calls `POST /customers/{customerId}/cards/authorize` with its API secret, and gives the browser only the `sessionId`. The SDK looks the session up itself, so you never handle the card form token, the business name or the country. Never send your API secret to the browser.

A `sessionId` that starts with `sandbox_` shows the Atoa test card form. Any other id shows the card form, including 3DS.

In the test card form, `4242 4242 4242 4242` and `5555 5555 5555 4444` save and later charges succeed (chip "Charges OK"). `4000 0000 0000 0002` saves (the dialog shows the success screen) and only a later charge is declined. `4000 0000 0000 0119` fails to save: the dialog shows the failure screen, reports `CARD_3DS_FAILED` once and offers only Close.

### Callbacks

| Callback | When | Payload |
|---|---|---|
| `onCardSaved` | The card was saved | `{ sessionId, paymentMethodId }` |
| `onError` | Every failure, including ones the customer can retry | `error.details`: `code`, `sessionId`, `rawError` (the provider's own code, for example `ERROR_PROCESSING_CARD - [05]`), `retryable` |
| `onUserCancel` | The customer left before a final result | `sessionId` |
| `onClose` | After a final result, once the dialog is closing | `{ status, sessionId, paymentMethodId?, code? }` where `status` is `SAVED`, `FAILED`, `EXPIRED` or `USED`. Closing from a failure screen reports `FAILED` and its `code`, without asking the customer to confirm |

`error.details.code` is one of `CARD_SAVE_FAILED` (a decline, the customer can retry), `CARD_3DS_FAILED`, `CARD_NO_PAYMENT_METHOD`, `SESSION_EXPIRED`, `SESSION_USED`, `SESSION_INVALID`, `SESSION_LOOKUP_FAILED`, `CARD_PAGE_LOAD_FAILED`, `CARD_TOOLKIT_LOAD_FAILED` or `DIALOG_ALREADY_OPEN`.

- After a successful save the dialog shows a confirmation for two seconds, then calls `onClose`.
- After a failed 3DS check the card token is spent, so the dialog shows a message asking the customer to close the window and try again, and reports `CARD_3DS_FAILED` once. There is no retry for it.
- A declined card keeps the same form, and Retry opens it again.
- Only one save card dialog can be open at a time. `showSaveCardDialog()` on a second instance reports `DIALOG_ALREADY_OPEN`, and `dispose()` removes every dialog the instance created.

### Starting again

The page decides what happens next, not the customer. When `onError` reports `SESSION_EXPIRED`, `SESSION_USED`, `SESSION_INVALID` or `CARD_3DS_FAILED`, ask your own server for a new `sessionId` (call authorize again) and call `showSaveCardDialog()` again with it. When `onUserCancel` fires, do not assume anything about whether a card was saved: reconcile with the customer's saved cards.

### Do not rely on a callback alone

`onCardSaved` comes from the browser, and a customer who leaves while a save is in progress can trigger `onUserCancel` for a card that is saved a moment later. Confirm on your server with List Payment Methods or the Card Added webhook before you use the card.

### Content security policy

If your page sets a content security policy, allow these:

| Directive | Allow |
|---|---|
| `script-src` | the card form provider's script, `checkouttoolkit.rapyd.net` |
| `frame-src` | `*.rapyd.net` (the card form and the 3DS pages inside it) |
| `connect-src` | your Atoa API origin (the session lookup and country copy calls) |
| `img-src` | `atoa-gifs.s3.eu-west-2.amazonaws.com` and `data:` |
| `style-src` | `'unsafe-inline'` (the dialog injects its styles) |
| `font-src` / `style-src` | `fonts.googleapis.com` and `fonts.gstatic.com` (the dialog font) |

The card form provider loads further third party scripts of its own inside its frame. Their hosts depend on the provider, so check them with a report-only policy before you enforce one.

### Notes

- The dialog locks page scrolling while it is open and puts it back exactly when it closes. Keyboard focus stays inside it, Escape asks the customer to confirm leaving, and focus returns to the control that opened it.
- A session is only valid for a short time. When the time runs out the dialog shows that the session has expired, unless a 3DS check is already in progress, in which case the real result is shown.
- If a customer already has a saved card, the card form shows the provider's own Cancel button next to Save Card. It cannot be hidden, so the dialog treats it as the customer leaving: it asks the customer to confirm, shows a fresh form behind the question, and reports `onUserCancel` if they confirm.
- A session whose 3DS check failed cannot be reopened with the same `sessionId`: create a new one.
- Card form pages from the provider also stop working on their own when their hosted page has expired.

## API Reference

### Constructor

```javascript
new AtoaWebSdk(options);
```

#### Parameters

- `options`: Configuration object (required)
  - `environment`: The Atoa environment to use (enum: 'SANDBOX', 'PRODUCTION')
  - `mode`: `"PAYMENT"` (default) or `"SAVE_CARD"`, see [Saving a card](#saving-a-card-card-on-file)
  - `paymentRequestId`: The payment request ID (required in `PAYMENT` mode)
  - `sessionId`: The card session ID (required in `SAVE_CARD` mode)
  - `onCardSaved`: Callback when a card was saved, `SAVE_CARD` mode only (optional)
  - `customerDetails`: Customer details for the payment (optional)
  - `onError`: Error callback function (optional)
  - `onPaymentStatusChange`: Callback for payment status updates (optional)
  - `onClose`: Callback when payment dialog is closed (optional)
  - `onUserCancel`: Callback when payment is cancelled by user (optional)

#### Detailed SDK Options

##### Environment

- Type: `EnvironmentTypeEnum`
- Required: Yes
- Values: 'SANDBOX' | 'PRODUCTION'
- Description: Specifies which Atoa environment to use for the payment

##### Payment Request ID

- Type: `string`
- Required: Yes
- Description: Unique identifier for the payment request

##### Customer Details

- Type: `CustomerDetails`
- Required: No
- Description: Customer information for the payment. When provided, the SDK will use this information to fetch the last bank used by the customer for payment, improving the user experience by showing their preferred bank first.

##### Event Handlers

###### onError

- Type: `(error: AtoaPayWebSDKError) => void`
- Description: Called when an error occurs during the payment process
- Parameters:
  - `error`: Error object containing:
    - `message`: Error message
    - `details`: Additional error details (if available)

###### onPaymentStatusChange

- Type:
  ```typescript
  (data: {
    status: string;
    paymentRequestId: string;
    paymentIdempotencyId?: string;
    callbackParams?: Record<string, string>;
    atoaSignature?: string;
    atoaSignatureHash?: string;
  }) => void
  ```
- Description: Called when the payment status changes
- Parameters:
  - `data`: Status data object containing:
    - `status`: Current payment status
    - `paymentRequestId`: The payment request ID
    - `paymentIdempotencyId`: (optional) Payment idempotency ID
    - `callbackParams`: (optional) Additional callback parameters
    - `atoaSignature`: (optional) Atoa signature for verification
    - `atoaSignatureHash`: (optional) Atoa signature hash for verification

###### onClose

- Type:
  ```typescript
  (data?: {
    status: string;
    paymentRequestId: string;
    paymentIdempotencyId: string;
    callbackParams?: Record<string, string>;
    atoaSignature?: string;
    atoaSignatureHash?: string;
  }) => void
  ```
- Description: Called when the payment dialog is closed
- Parameters:
  - `data`: Close data object containing:
    - `status`: Final payment status
    - `paymentRequestId`: The payment request ID
    - `paymentIdempotencyId`: Payment idempotency ID
    - `callbackParams`: (optional) Additional callback parameters
    - `atoaSignature`: (optional) Atoa signature for verification
    - `atoaSignatureHash`: (optional) Atoa signature hash for verification

###### onUserCancel

- Type: `(paymentRequestId: string) => void`
- Description: Called when the user cancels the payment
- Parameters:
  - `paymentRequestId`: The payment request ID

### Methods

#### showSaveCardDialog()

Opens the dialog in `SAVE_CARD` mode. It throws in any other mode, and `showPaymentDialog()` throws in `SAVE_CARD` mode.

#### showPaymentDialog()

Shows the payment dialog with the configured options.

```javascript
sdk.showPaymentDialog();
```

This method:

- Creates a custom web component for the payment dialog
- Appends the dialog to the document body
- Handles all payment flow interactions

**Returns:**

- `void`

#### dispose()

Cleans up resources used by the SDK.

```javascript
sdk.dispose();
```

This method:

- Removes the dialog element from the DOM
- Resets instance properties

### Event Callbacks

#### onError(error)

Called when an error occurs during the payment process.

**Parameters:**

- `error`: Error object with:
  - `message`: Error message
  - `details`: Additional error details (if available)

#### onPaymentStatusChange(data)

Called when the payment status changes.

**Parameters:**

- `data`: Status data object with:
  - `status`: Current payment status
  - `paymentRequestId`: The payment request ID
  - `paymentIdempotencyId`: (optional) Payment idempotency ID

#### onClose(data)

Called when the payment dialog is closed.

**Parameters:**

- `data`: Close data object with:
  - `paymentIdempotencyId`: Payment idempotency ID
  - `status`: Final payment status

#### onUserCancel(paymentRequestId)

Called when the user cancels the payment.

**Parameters:**

- `paymentRequestId`: The payment request ID

### Signature Verification

For enhanced security, Atoa provides signature data in the `onPaymentStatusChange` and `onClose` callbacks. This signature should be used to verify the authenticity of webhook notifications on your server.

#### Webhook Events

Atoa supports the following webhook events:

- `PAYMENT_STATUS`: Notifications for successful, pending, and failed payments
- `EXPIRED_STATUS`: Notifications for expired payments
- `REFUND_STATUS`: Notifications for refund processing (COMPLETED, CANCELLED, FAILED)

For detailed webhook implementation, including payload formats and endpoint setup, refer to the [Atoa Webhook Documentation](https://docs.atoa.me/api-reference/Webhook/CreateWebhookEvent).

### Error Handling

The SDK throws `AtoaPayWebSDKError` in the following cases:

- When SDK options are not provided
- When SDK options are not an object
- When environment is invalid
- When payment request ID is missing or empty
- When there's an error displaying the payment dialog

## License

MIT © [Atoa Payments Limited](https://paywithatoa.co.uk)
