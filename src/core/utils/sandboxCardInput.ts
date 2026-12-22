/** Keeps digits only, up to a maximum length. */
export const sanitizeDigits = (value: string, maxLength: number): string =>
  value.replace(/\D/g, "").slice(0, maxLength);

/** Groups digits in fours: "4242424242424242" becomes "4242 4242 4242 4242". */
export const formatCardNumber = (digits: string): string =>
  digits.replace(/(.{4})/g, "$1 ").trim();

/** What a card number field shows after any edit, typed, deleted or pasted. */
export const cardNumberFromInput = (value: string): string =>
  formatCardNumber(sanitizeDigits(value, 19));

/** The cardholder name is cleaned when it is submitted, never while it is typed. */
export const cardholderNameForSubmit = (value: string): string =>
  value.trim().replace(/\s+/g, " ");
