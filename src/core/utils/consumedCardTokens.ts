/*
 * Per-tab memory of sessions that can no longer save a card, a client side guard that mirrors
 * consumer web. The server status (SAVED, EXPIRED) stays the source of truth: this only stops a
 * reopened dialog from trusting a success event that Rapyd replays for a spent token.
 * Entries are one-way fingerprints of the session id; a trailing "!" marks a failed session.
 */
const CONSUMED_KEY = "consumedCardTokenIds";
const CONSUMED_LIMIT = 5;
const FAILED_MARK = "!";

export type ConsumedState = "saved" | "failed";

export const fingerprintToken = (token: string): string => {
  let hash = 0x811c9dc5;
  for (let i = 0; i < token.length; i += 1) {
    hash ^= token.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16);
};

const readEntries = (): string[] => {
  try {
    const raw = sessionStorage.getItem(CONSUMED_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as string[]) : [];
  } catch {
    return [];
  }
};

export const getConsumedState = (token: string): ConsumedState | null => {
  if (!token) return null;
  const id = fingerprintToken(token);
  const entries = readEntries();
  if (entries.includes(id)) return "saved";
  if (entries.includes(id + FAILED_MARK)) return "failed";
  return null;
};

export const clearConsumedState = (token: string): void => {
  if (!token) return;
  const id = fingerprintToken(token);
  try {
    sessionStorage.setItem(
      CONSUMED_KEY,
      JSON.stringify(
        readEntries().filter((item) => item !== id && item !== id + FAILED_MARK),
      ),
    );
  } catch {
    /* storage unavailable */
  }
};

export const markCardTokenConsumed = (
  token: string | null | undefined,
  state: ConsumedState = "saved",
): void => {
  if (!token) return;
  const id = fingerprintToken(token);
  try {
    const entries = readEntries().filter(
      (item) => item !== id && item !== id + FAILED_MARK,
    );
    entries.push(state === "failed" ? id + FAILED_MARK : id);
    sessionStorage.setItem(
      CONSUMED_KEY,
      JSON.stringify(entries.slice(-CONSUMED_LIMIT)),
    );
  } catch {
    /* storage unavailable, the dialog keeps its default behaviour */
  }
};
