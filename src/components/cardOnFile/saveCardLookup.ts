import { sanitiseTheme } from "@/components/cardOnFile/saveCardTheme";
import type MerchantThemeDetails from "@/core/types/MerchantThemeDetails";
import type { Ref } from "vue";
import type { EnvironmentTypeEnum } from "@/core/types/Environment";
import type {
  CardSession,
  CardSessionService,
} from "@/core/services/CardSessionService";
import type {
  CountryProfile,
  CountryService,
} from "@/core/services/CountryService";
import type { SaveCardOutcome } from "@/core/utils/saveCardMessages";
import {
  outcomeFromCardSession,
  outcomeFromLookupError,
} from "@/core/utils/saveCardOutcome";

export interface SaveCardLookupContext {
  sessionId: string;
  environment: EnvironmentTypeEnum;
  cardSessions: Pick<CardSessionService, "getCardSession">;
  countries: Pick<CountryService, "getCountry">;
  isDisposed: () => boolean;
  /** Retries already used, so the lookup can stop offering Retry. */
  retriesExhausted: () => boolean;
  isLookingUp: Ref<boolean>;
  cardToken: Ref<string>;
  businessName: Ref<string>;
  theme: Ref<MerchantThemeDetails | undefined>;
  countryProfile: Ref<CountryProfile | undefined>;
  countryReady: Ref<boolean>;
  onOutcome: (outcome: SaveCardOutcome) => void;
  /** Called with the server's remaining time in milliseconds, when it is known. */
  onRemaining: (remainingMs: number) => void;
}

const remainingFrom = (session: {
  expiresInSeconds?: number;
  expiresAt?: string;
}): number | undefined => {
  if (typeof session.expiresInSeconds === "number") {
    return session.expiresInSeconds * 1000;
  }
  // Fallback for a server that sends only a timestamp: the difference is taken once, here.
  const at = Date.parse(session.expiresAt ?? "");
  const remaining = at - Date.now();
  return Number.isNaN(at) || remaining <= 0 ? undefined : remaining;
};

/** The session lookup and the country copy. */
export function createSaveCardLookup(ctx: SaveCardLookupContext) {
  let abort: AbortController | null = null;

  /** Copy only: the card form never waits for it, and any failure leaves the UK text. */
  async function loadCountry(code: string | undefined, signal: AbortSignal) {
    if (!code) {
      ctx.countryReady.value = true;
      return;
    }
    try {
      ctx.countryProfile.value = await ctx.countries.getCountry(code, signal);
    } catch {
      // The UK text stays, exactly as consumer web does.
    } finally {
      if (!ctx.isDisposed()) ctx.countryReady.value = true;
    }
  }

  async function lookup() {
    abort?.abort();
    const current = new AbortController();
    abort = current;
    ctx.isLookingUp.value = true;
    let session: CardSession;
    try {
      session = await ctx.cardSessions.getCardSession(
        ctx.sessionId,
        ctx.environment,
        current.signal,
      );
    } catch (error) {
      if (ctx.isDisposed()) return;
      ctx.isLookingUp.value = false;
      ctx.countryReady.value = true;
      ctx.onOutcome(outcomeFromLookupError(error, ctx.retriesExhausted()));
      return;
    }
    if (ctx.isDisposed()) return;
    ctx.businessName.value = session.businessName ?? "";
    ctx.theme.value = sanitiseTheme(session.merchantThemeDetails);
    ctx.isLookingUp.value = false;
    void loadCountry(session.country, current.signal);
    const blocked = outcomeFromCardSession(session);
    if (blocked) {
      ctx.onOutcome(blocked);
      return;
    }
    ctx.cardToken.value = session.cardToken as string;
    const remaining = remainingFrom(session);
    if (remaining !== undefined) ctx.onRemaining(remaining);
  }

  return { lookup, abort: () => abort?.abort() };
}
