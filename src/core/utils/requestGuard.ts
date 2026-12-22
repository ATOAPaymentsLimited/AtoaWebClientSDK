export const REQUEST_TIMEOUT_MS = 15000;

/** Unauthenticated SDK calls: no cookies, no redirects, and a hard timeout. */
export function guardedRequest(outer?: AbortSignal, timeoutMs = REQUEST_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onOuterAbort = () => controller.abort();
  if (outer) {
    if (outer.aborted) controller.abort();
    else outer.addEventListener("abort", onOuterAbort, { once: true });
  }
  return {
    options: {
      signal: controller.signal,
      credentials: "omit" as const,
      redirect: "error" as const,
      strict: true as const,
    },
    done() {
      clearTimeout(timer);
      outer?.removeEventListener("abort", onOuterAbort);
    },
  };
}
