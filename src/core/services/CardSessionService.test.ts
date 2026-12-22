/// <reference types="jest" />

import { CardSessionService } from "./CardSessionService";
import { API_METHODS } from "@/core/utils/http-client";
import { EnvironmentTypeEnum } from "@/core/types/Environment";

jest.mock("@/core/utils/http-utils", () => ({
  api_urls: { GET_CARD_SESSION: "session-url/$id" },
  apiCall: jest.fn((callback: () => Promise<unknown>) => callback()),
}));

jest.mock("@/core/utils/http-client", () => ({
  API_METHODS: { GET: "get", POST: "post" },
  ApiClient: jest.fn(),
}));

describe("CardSessionService", () => {
  const makeRequest = jest.fn();
  const service = new CardSessionService({ makeRequest } as never);

  it("looks the session up with a lowercase env, an encoded id and no credentials", async () => {
    makeRequest.mockResolvedValue({ status: "PENDING" });
    await service.getCardSession("a/b", EnvironmentTypeEnum.PRODUCTION);
    expect(makeRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        method: API_METHODS.GET,
        url: "session-url/a%2Fb",
        params: { env: "production" },
        credentials: "omit",
        redirect: "error",
        signal: expect.any(AbortSignal),
      }),
    );
  });

  it("aborts the request when the caller aborts", async () => {
    makeRequest.mockImplementation(
      ({ signal }: { signal: AbortSignal }) =>
        new Promise((_, reject) => {
          signal.addEventListener("abort", () => reject(new Error("aborted")));
        }),
    );
    const controller = new AbortController();
    const pending = service.getCardSession("id", EnvironmentTypeEnum.SANDBOX, controller.signal);
    controller.abort();
    await expect(pending).rejects.toThrow("aborted");
  });
});
