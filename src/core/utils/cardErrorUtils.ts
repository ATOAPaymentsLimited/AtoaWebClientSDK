/**
 * Card error code to user-friendly message mapping
 * Error codes are extracted from Rapyd response format: "ERROR_PROCESSING_CARD - [XX]"
 */

const CARD_ERROR_MESSAGES: Record<string, string> = {
  "12": "This card isn't eligible to be saved for future payments. Please try adding a different card.",
  "13": "Something went wrong while verifying your card. Please try again.",
  "14": "The card details you entered are invalid. Please check and try again.",
  "15": "The card details you entered are invalid. Please check and try again.",
  "17": "The request was cancelled. Please try adding a different card.",
  "19": "Your bank is temporarily unavailable. Please try again later or try adding a different card.",
  "41": "This card has been reported lost. Please try adding a different card.",
  "42": "This card has been reported stolen. Please try adding a different card.",
  "43": "This card has been reported stolen. Please try adding a different card.",
  "46": "The bank account linked to this card has been closed. Please try adding a different card.",
  "50": "We couldn't verify your card due to a timeout or authentication issue. Please try again.",
  "51": "Your card couldn't be verified due to insufficient funds. Please try adding a different card.",
  "54": "This card has expired. Please try adding a different card.",
  "56": "Your card details couldn't be verified. Please check the details and try again.",
  "57": "This card isn't eligible to be saved for future payments. Please try adding a different card.",
  "58": "Something went wrong on our end. Please try again later or contact support.",
  "59": "Your card was declined due to security restrictions on your account. Please try adding a different card.",
  "61": "The verification amount exceeds your card's limit. Please try adding a different card.",
  "62": "This card isn't authorised for use in this region. Please try adding a different card.",
  "63": "The security details entered are incorrect. Please check your CVV and try again.",
  "65": "Your bank declined the request without providing further details. Please try again or try adding a different card.",
  "68": "There was a temporary delay in the card network. Please try again shortly.",
  "70": "Card verification failed due to an authentication issue. Please try adding a different card.",
  "75": "This card has been temporarily blocked after multiple failed attempts. Please try again later or try adding a different card.",
  "78": "This card hasn't been activated yet. Please activate it with your bank or try adding a different card.",
  "83": "Your card was declined due to a security restriction. Please try adding a different card.",
  "91": "Your bank's system is temporarily unavailable. Please try again later.",
  "93": "Your card couldn't be saved due to an issue with your account. Please try adding a different card.",
  "94": "Your bank is experiencing a temporary issue. Please try again later or try adding a different card.",
  "96": "Your bank's network is temporarily unavailable. Please try again later.",
  "01": "Your bank declined the request. Please try adding a different card.",
  "02": "Your bank declined the request. Please try adding a different card.",
  "03": "Something went wrong on our end. Please try again later or contact support.",
  "04": "This card has been blocked by your bank. Please try adding a different card.",
  "05": "Your bank declined the request. Please try adding a different card.",
  "06": "Your bank is experiencing a temporary issue. Please try again later or try adding a different card.",
  "07": "This card has been blocked by your bank due to security restrictions. Please try adding a different card.",
  M9: "This card type isn't supported. Please try adding a Visa or Mastercard.",
};

export const DEFAULT_CARD_ERROR_MESSAGE =
  "Something went wrong while saving your card. Please try again or try adding a different card.";

/**
 * Extracts error code from Rapyd error string format
 * Example: "ERROR_PROCESSING_CARD - [43]" → "43"
 * @param errorString - The error string from Rapyd
 * @returns The extracted error code or null if not found
 */
export function extractErrorCode(errorString: string): string | null {
  if (!errorString) return null;

  // Match pattern: [XX] where XX can be numbers or alphanumeric (e.g., M9)
  const match = errorString.match(/\[([A-Za-z0-9]+)\]/);
  return match?.[1] ?? null;
}

/**
 * Gets the user-friendly error message for a card error code
 * @param errorCode - The error code (e.g., "43", "M9")
 * @returns The mapped error message or default message if not found
 */
export function getCardErrorMessage(errorCode: string | null): string {
  if (!errorCode) return DEFAULT_CARD_ERROR_MESSAGE;

  return CARD_ERROR_MESSAGES[errorCode] || DEFAULT_CARD_ERROR_MESSAGE;
}

/**
 * Extracts error code from Rapyd error string and returns the mapped message
 * @param errorString - The error string from Rapyd (e.g., "ERROR_PROCESSING_CARD - [43]")
 * @returns The user-friendly error message
 */
export function getCardErrorMessageFromString(errorString: string): string {
  const errorCode = extractErrorCode(errorString);
  return getCardErrorMessage(errorCode);
}
