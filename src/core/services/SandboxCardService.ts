import { ApiClient, API_METHODS } from "@/core/utils/http-client";
import { guardedRequest } from "@/core/utils/requestGuard";
import { apiCall, api_urls } from "@/core/utils/http-utils";

export interface SandboxTestCard {
  number: string;
  brand: string;
  description: string;
}

export interface SandboxAddCardSession {
  valid: boolean;
  expired: boolean;
  used: boolean;
  businessName?: string;
  customerName?: string;
  testCards: SandboxTestCard[];
}

export interface SandboxSaveCardRequest {
  cardToken: string;
  cardNumber: string;
  expiryMonth: number;
  expiryYear: number;
  cvc: string;
  name: string;
}

export interface SandboxSaveCardResult {
  status: "success" | "failed";
  paymentMethodId?: string;
}

export class SandboxCardService {
  private http: ApiClient;

  constructor(httpClient?: ApiClient) {
    this.http = httpClient ?? new ApiClient();
  }

  getAddCardSession(
    cardToken: string,
    signal?: AbortSignal,
  ): Promise<SandboxAddCardSession> {
    const guard = guardedRequest(signal);
    return apiCall<SandboxAddCardSession>(async () => {
      return this.http.makeRequest({
        ...guard.options,
        method: API_METHODS.GET,
        url: api_urls.GET_SANDBOX_ADD_CARD_SESSION,
        params: { cardToken },
      });
    }).finally(guard.done);
  }

  saveCard(
    request: SandboxSaveCardRequest,
    signal?: AbortSignal,
  ): Promise<SandboxSaveCardResult> {
    const guard = guardedRequest(signal);
    return apiCall<SandboxSaveCardResult>(async () => {
      return this.http.makeRequest({
        ...guard.options,
        method: API_METHODS.POST,
        url: api_urls.SAVE_SANDBOX_CARD,
        json: {
          cardToken: request.cardToken,
          cardNumber: request.cardNumber,
          expiryMonth: request.expiryMonth,
          expiryYear: request.expiryYear,
          cvc: request.cvc,
          name: request.name,
        },
      });
    }).finally(guard.done);
  }
}
