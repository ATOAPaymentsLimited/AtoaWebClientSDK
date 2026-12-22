import { ApiClient, API_METHODS } from "@/core/utils/http-client";
import { guardedRequest } from "@/core/utils/requestGuard";
import { apiCall, api_urls } from "@/core/utils/http-utils";

export const COUNTRY_TIMEOUT_MS = 3000;

export interface CountryText {
  legalFooter?: string;
  cardStorageEntity?: string;
}

export interface CountryProfile {
  regionCode?: string;
  countryCode?: string;
  text?: CountryText;
}

export class CountryService {
  private http: ApiClient;

  constructor(httpClient?: ApiClient) {
    this.http = httpClient ?? new ApiClient();
  }

  /** Copy only, so it gets a short timeout: the card form never waits on it. */
  getCountry(
    code: string,
    signal?: AbortSignal,
    timeoutMs = COUNTRY_TIMEOUT_MS,
  ): Promise<CountryProfile> {
    const guard = guardedRequest(signal, timeoutMs);
    return apiCall<CountryProfile>(async () => {
      return this.http.makeRequest({
        ...guard.options,
        method: API_METHODS.GET,
        url: api_urls.GET_COUNTRY_METADATA.replace(
          "$code",
          encodeURIComponent(code),
        ),
        params: { sections: "text" },
      });
    }).finally(guard.done);
  }
}
