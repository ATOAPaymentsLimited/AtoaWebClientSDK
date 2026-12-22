import { ApiClient, API_METHODS } from "@/core/utils/http-client";
import { apiCall, api_urls } from "@/core/utils/http-utils";
import { guardedRequest } from "@/core/utils/requestGuard";
import type MerchantThemeDetails from "@/core/types/MerchantThemeDetails";
import type { EnvironmentTypeEnum } from "@/core/types/Environment";

export type CardSessionStatus = "PENDING" | "SAVED" | "EXPIRED";

export interface CardSession {
  status: CardSessionStatus;
  /** Remaining lifetime according to the server, preferred over the browser clock. */
  expiresInSeconds?: number;
  expiresAt?: string;
  businessName?: string;
  country?: string;
  cardToken?: string;
  /** Custom checkout colours, present only when the business has that add-on. */
  merchantThemeDetails?: MerchantThemeDetails;
}

export class CardSessionService {
  private http: ApiClient;

  constructor(httpClient?: ApiClient) {
    this.http = httpClient ?? new ApiClient();
  }

  getCardSession(
    sessionId: string,
    env: EnvironmentTypeEnum,
    signal?: AbortSignal,
  ): Promise<CardSession> {
    const guard = guardedRequest(signal);
    return apiCall<CardSession>(async () => {
      return this.http.makeRequest({
        ...guard.options,
        method: API_METHODS.GET,
        url: api_urls.GET_CARD_SESSION.replace(
          "$id",
          encodeURIComponent(sessionId),
        ),
        params: { env: env.toLowerCase() },
      });
    }).finally(guard.done);
  }
}
