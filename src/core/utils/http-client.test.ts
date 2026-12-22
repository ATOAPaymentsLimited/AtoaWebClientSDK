/// <reference types="jest" />

import { ApiClient, API_METHODS } from "./http-client";

type Reply = { ok: boolean; status: number; contentType: string; body: unknown };

function mockFetch(reply: Reply) {
  const requests: Array<{ url: string; init: Record<string, unknown> }> = [];
  (window as unknown as { Request: unknown }).Request = class {
    constructor(public url: string, public init: Record<string, unknown>) {
      requests.push({ url, init });
    }
  };
  (window as unknown as { fetch: unknown }).fetch = jest.fn(async () => ({
    ok: reply.ok,
    status: reply.status,
    headers: {
      has: () => true,
      get: () => reply.contentType,
    },
    json: async () => reply.body,
    text: async () => reply.body,
    blob: async () => reply.body,
  }));
  return requests;
}

describe("ApiClient existing behaviour (the one-off payment flow)", () => {
  const client = new ApiClient();

  it("rejects a JSON error body exactly as received, without adding a status", async () => {
    mockFetch({ ok: false, status: 400, contentType: "application/json", body: { message: "Bad thing", name: "X" } });
    const error = await client.makeRequest({ url: "http://api/x", method: API_METHODS.GET }).catch((e) => e);
    expect(error).toEqual({ message: "Bad thing", name: "X" });
    expect("status" in error).toBe(false);
  });

  it("rejects a text or HTML error body as the raw string", async () => {
    mockFetch({ ok: false, status: 502, contentType: "text/html", body: "<html>Bad gateway</html>" });
    const error = await client.makeRequest({ url: "http://api/x", method: API_METHODS.GET }).catch((e) => e);
    expect(error).toBe("<html>Bad gateway</html>");
  });

  it("builds URLs exactly as before, including the empty first pair, with cookies and redirects", async () => {
    const requests = mockFetch({ ok: true, status: 200, contentType: "application/json", body: {} });
    await client.makeRequest({ url: "http://api/x", method: API_METHODS.GET, params: { env: "sandbox" } });
    expect(requests[0].url).toBe("http://api/x?&env=sandbox");
    expect(requests[0].init.credentials).toBe("include");
    expect(requests[0].init.redirect).toBe("follow");
  });
});

describe("ApiClient strict requests (the save card services)", () => {
  const client = new ApiClient();

  it("adds the HTTP status to a JSON error body and gives text bodies a status", async () => {
    mockFetch({ ok: false, status: 404, contentType: "application/json", body: { message: "Not found" } });
    const error = await client.makeRequest({ url: "http://api/x", method: API_METHODS.GET, strict: true }).catch((e) => e);
    expect(error.status).toBe(404);
    expect(error.message).toBe("Not found");

    mockFetch({ ok: false, status: 503, contentType: "text/html", body: "<html></html>" });
    const textError = await client.makeRequest({ url: "http://api/x", method: API_METHODS.GET, strict: true }).catch((e) => e);
    expect(textError.status).toBe(503);
  });

  it("builds URLs without the empty first pair and honours credentials and redirect", async () => {
    const requests = mockFetch({ ok: true, status: 200, contentType: "application/json", body: {} });
    await client.makeRequest({
      url: "http://api/x",
      method: API_METHODS.GET,
      params: { env: "production" },
      strict: true,
      credentials: "omit",
      redirect: "error",
    });
    expect(requests[0].url).toBe("http://api/x?env=production");
    expect(requests[0].init.credentials).toBe("omit");
    expect(requests[0].init.redirect).toBe("error");
  });
});
