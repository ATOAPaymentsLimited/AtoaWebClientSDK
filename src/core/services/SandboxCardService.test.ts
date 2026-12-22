/// <reference types="jest" />

import { SandboxCardService } from "./SandboxCardService";
import { API_METHODS } from "@/core/utils/http-client";

jest.mock("@/core/utils/http-utils", () => ({
  api_urls: {
    GET_SANDBOX_ADD_CARD_SESSION: "session-url",
    SAVE_SANDBOX_CARD: "save-url",
  },
  apiCall: jest.fn((callback: () => Promise<unknown>) => callback()),
}));

jest.mock("@/core/utils/http-client", () => ({
  API_METHODS: { GET: "get", POST: "post" },
  ApiClient: jest.fn(),
}));

describe("SandboxCardService", () => {
  const makeRequest = jest.fn();
  const service = new SandboxCardService({ makeRequest } as never);

  beforeEach(() => makeRequest.mockReset());

  it("gets the add card session with the card token", async () => {
    makeRequest.mockResolvedValue({ valid: true });
    await service.getAddCardSession("sandbox_token");
    expect(makeRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        method: API_METHODS.GET,
        url: "session-url",
        params: { cardToken: "sandbox_token" },
        credentials: "omit",
      }),
    );
  });

  it("posts only the documented save card fields", async () => {
    makeRequest.mockResolvedValue({ status: "success", paymentMethodId: "pm_1" });
    await service.saveCard({
      cardToken: "sandbox_token",
      cardNumber: "4242424242424242",
      expiryMonth: 12,
      expiryYear: 34,
      cvc: "123",
      name: "Tester",
    });
    expect(makeRequest).toHaveBeenCalledWith(
      expect.objectContaining({
      method: API_METHODS.POST,
      url: "save-url",
      json: {
        cardToken: "sandbox_token",
        cardNumber: "4242424242424242",
        expiryMonth: 12,
        expiryYear: 34,
        cvc: "123",
        name: "Tester",
      },
      }),
    );
  });
});
