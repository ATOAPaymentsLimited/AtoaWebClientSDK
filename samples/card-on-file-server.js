/**
 * Card on file sample server for the Atoa Web SDK (mode SAVE_CARD).
 *
 * The API secret never reaches the browser. Keys are read from the environment only:
 *   ATOA_SANDBOX_KEY, ATOA_PRODUCTION_KEY  (each is the value you send after "Bearer ")
 *   ATOA_API_BASE   (default https://devapi.atoa.me/api)
 *   PORT            (default 3100)
 *   LOOKUP          local (default, stand-in lookup below) or remote (real dev API)
 *   SDK_BUNDLE_DIR  folder holding atoa-web-client-sdk.js (default ../node_modules/.cache/card-on-file-sample)
 *
 * It holds live keys, so it listens on 127.0.0.1 only, checks the Host header and requires a
 * custom header on every /api/cof call, which a cross-site form post cannot send.
 */
const express = require("express");
const crypto = require("crypto");
const path = require("path");

const API_BASE = (process.env.ATOA_API_BASE || "https://devapi.atoa.me/api").replace(/\/$/, "");
const PORT = Number(process.env.PORT || 3100);
const HOST = "127.0.0.1";
const BUNDLE_DIR = path.resolve(process.env.SDK_BUNDLE_DIR || path.join(__dirname, "..", "node_modules", ".cache", "card-on-file-sample"));
const KEYS = {
  sandbox: process.env.ATOA_SANDBOX_KEY,
  production: process.env.ATOA_PRODUCTION_KEY,
};
const ALLOWED_HOSTS = new Set([`localhost:${PORT}`, `127.0.0.1:${PORT}`]);
const SAMPLE_HEADER = "x-sample-request";
const ENV_HEADER = "x-sample-env";

const app = express();
app.disable("x-powered-by");

app.use((req, res, next) => {
  if (!ALLOWED_HOSTS.has(req.headers.host)) return res.status(403).end();
  next();
});

app.get(["/", "/card-on-file.html"], (req, res) => res.sendFile(path.join(__dirname, "card-on-file.html")));
app.get("/fake-acs.html", (req, res) => res.sendFile(path.join(__dirname, "fake-acs.html")));
app.get("/dist/atoa-web-client-sdk.js", (req, res) => res.sendFile(path.join(BUNDLE_DIR, "atoa-web-client-sdk.js")));

app.use("/api/cof", (req, res, next) => {
  if (req.headers[SAMPLE_HEADER] !== "1") return res.status(403).json({ error: "Missing sample header" });
  next();
});

/*
 * The dev API refuses browser calls from localhost (403) and its sandbox add-card endpoints only
 * allow Atoa origins. The sample bundle is built with VITE_BASE_URL=/devapi, so the SDK calls this
 * same-origin proxy instead. It only relays the paths the SDK uses and never adds credentials.
 */
const PROXY_PATHS = [/^\/sdk-payment\//, /^\/payments\//, /^\/business\/countries\//];
const PROXY_METHODS = new Set(["GET", "POST"]);

function proxyTarget(requestUrl) {
  let url;
  let decoded;
  try {
    url = new URL(requestUrl, "http://proxy.invalid");
    decoded = decodeURIComponent(url.pathname);
  } catch {
    return null;
  }
  if (decoded.includes("..") || decoded.includes("\\") || decoded.includes("//")) return null;
  if (!PROXY_PATHS.some((pattern) => pattern.test(decoded))) return null;
  return `${API_BASE}${url.pathname}${url.search}`;
}

// Only the sample page itself may use the proxy; a cross-site page cannot reach it.
const sameOriginOnly = (req, res, next) => {
  const site = req.headers["sec-fetch-site"];
  if (site && site !== "same-origin") return res.status(403).end();
  next();
};

/*
 * TEMPORARY STAND-IN for the card session lookup that the backend does not have yet.
 * LOOKUP=local (default): this server answers GET /devapi/sdk-payment/card-session/:sessionId
 * with { status, expiresAt, businessName, country, cardToken? } and a 30 minute expiry.
 * LOOKUP=remote: the request is forwarded to the real dev API through the generic proxy below.
 * Delete this block, resolveHostedPage and the /api/cof/session routes once /cards/authorize
 * returns a sessionId and the real lookup exists.
 */
const LOOKUP = (process.env.LOOKUP || "local").toLowerCase();
const DEFAULT_TTL_SECONDS = 30 * 60;
let ttlSeconds = DEFAULT_TTL_SECONDS;
// Test switch: how the sandbox add-card-session call answers (none, 404, 500, abort, malformed).
let sandboxSim = "none";
const sessions = new Map();

const remainingSeconds = (session) => {
  const end = session.expiresAt ? Date.parse(session.expiresAt) : session.createdAt + session.ttlSeconds * 1000;
  return Math.max(0, Math.round((end - Date.now()) / 1000));
};

const statusOfSession = (session) => {
  if (session.status === "SAVED") return "SAVED";
  const expired = session.forced === "EXPIRED" || remainingSeconds(session) <= 0;
  return expired ? "EXPIRED" : "PENDING";
};

app.get("/devapi/sdk-payment/card-session/:sessionId", sameOriginOnly, (req, res, next) => {
  if (LOOKUP !== "local") return next();
  const session = sessions.get(req.params.sessionId);
  if (!session) return res.status(404).json({ message: "Card session not found" });
  const status = statusOfSession(session);
  const body = { status, expiresInSeconds: remainingSeconds(session), businessName: session.businessName, country: session.country };
  if (status === "PENDING") body.cardToken = session.cardToken;
  // Test switch: SAMPLE_THEME=#1e5b47 answers like a business that has the custom checkout colours add-on.
  if (process.env.SAMPLE_THEME) body.merchantThemeDetails = { colorCode: process.env.SAMPLE_THEME, foregroundColor: process.env.SAMPLE_THEME_FG || "#ffffff" };
  res.json(body);
});

// Test switch for sandbox sessions: the lookup the SDK makes for a sandbox_ id can be made to fail.
app.get("/devapi/payments/card/sandbox/add-card-session", sameOriginOnly, (req, res, next) => {
  if (sandboxSim === "none") return next();
  if (sandboxSim === "abort") return req.socket.destroy();
  if (sandboxSim === "malformed") return res.type("application/json").send("{bad json");
  return res.status(Number(sandboxSim)).json({ message: "Simulated failure" });
});

app.use("/devapi", sameOriginOnly, express.raw({ type: () => true, limit: "1mb" }), async (req, res) => {
  const target = PROXY_METHODS.has(req.method) ? proxyTarget(req.originalUrl.slice("/devapi".length)) : null;
  if (!target) return res.status(404).json({ error: "Not proxied" });
  const hasBody = req.method !== "GET" && req.body?.length;
  try {
    const upstream = await fetch(target, {
      method: req.method,
      headers: { "Content-Type": req.headers["content-type"] || "application/json" },
      body: hasBody ? req.body : undefined,
      redirect: "error",
    });
    res.status(upstream.status);
    res.set("Content-Type", upstream.headers.get("content-type") || "application/json");
    res.send(Buffer.from(await upstream.arrayBuffer()));
  } catch {
    res.status(502).json({ error: "Upstream request failed" });
  }
});

app.use("/api", express.json());

const customers = {};
const stores = {};

const envOf = (req) => {
  const env = String(req.headers[ENV_HEADER] || "sandbox").toLowerCase();
  if (!KEYS[env]) {
    const error = new Error(`No API key configured for ${env}`);
    error.status = 400;
    throw error;
  }
  return env;
};

async function atoa(env, method, apiPath, body) {
  const response = await fetch(`${API_BASE}${apiPath}`, {
    method,
    headers: {
      Authorization: `Bearer ${KEYS[env]}`,
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: "error",
  });
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!response.ok) {
    const error = new Error(response.status < 500 && data?.message ? data.message : `Atoa API ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return data;
}

async function ensureCustomer(env) {
  if (customers[env]) return customers[env];
  const stamp = Date.now();
  const created = await atoa(env, "POST", "/customers", {
    fullName: `SDK Card Test ${stamp}`,
    email: `sdk-card-test-${stamp}@example.com`,
    phoneNumber: "7598570522",
    phoneCountryCode: "44",
  });
  customers[env] = { id: created.id, fullName: created.fullName };
  return customers[env];
}

/**
 * /cards/authorize returns only a shortened hostedPageUrl. The short link page redirects with
 * window.location.href, and the target carries cardToken, businessName and country. Resolving it
 * here is a stop gap until the authorize response returns a sessionId (see LOOKUP above).
 */
const HOSTED_PAGE_HOSTS = new Set(["devurl.atoa.me", "devapp.atoa.me", "url.atoa.me", "app.atoa.me"]);
const MAX_REDIRECTS = 3;

async function resolveHostedPage(hostedPageUrl) {
  let url = new URL(hostedPageUrl);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    if (url.protocol !== "https:" || !HOSTED_PAGE_HOSTS.has(url.hostname)) {
      throw new Error("Unexpected hosted page host");
    }
    const response = await fetch(url, { redirect: "manual" });
    const location = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && location) {
      url = new URL(location, url);
      continue;
    }
    const page = await response.text();
    const match = page.match(/window\.location\.href\s*=\s*"([^"]+)"/);
    if (!match) throw new Error("Could not resolve the hosted page link");
    const target = new URL(JSON.parse(`"${match[1]}"`));
    if (!HOSTED_PAGE_HOSTS.has(target.hostname)) throw new Error("Unexpected hosted page host");
    return {
      cardToken: target.searchParams.get("cardToken"),
      businessName: target.searchParams.get("businessName"),
      country: target.searchParams.get("country"),
    };
  }
  throw new Error("Too many redirects");
}

const route = (handler) => async (req, res) => {
  try {
    res.json(await handler(req));
  } catch (error) {
    res.status(error.status || 500).json({ error: error.status && error.status < 500 ? error.message : "Request failed" });
  }
};

app.get("/api/cof/config", route(async () => ({
  apiBase: API_BASE,
  lookup: LOOKUP,
  environments: { sandbox: Boolean(KEYS.sandbox), production: Boolean(KEYS.production) },
})));

// Test switches, see the sample page: sandbox lookup failures and the lifetime of new sessions.
app.post("/api/cof/sim/sandbox-lookup", route(async (req) => {
  const mode = String(req.body?.mode || "none");
  if (!["none", "404", "500", "abort", "malformed"].includes(mode)) {
    throw Object.assign(new Error("Unknown mode"), { status: 400 });
  }
  sandboxSim = mode;
  return { sandboxLookup: sandboxSim };
}));

app.post("/api/cof/sim/ttl", route(async (req) => {
  const seconds = Number(req.body?.seconds);
  ttlSeconds = Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds, 24 * 3600) : DEFAULT_TTL_SECONDS;
  return { ttlSeconds };
}));

app.post("/api/cof/customer", route(async (req) => ensureCustomer(envOf(req))));

app.post("/api/cof/authorize", route(async (req) => {
  const env = envOf(req);
  const customer = await ensureCustomer(env);
  const authorised = await atoa(env, "POST", `/customers/${customer.id}/cards/authorize`, {
    sendLinkToCustomer: false,
  });
  if (authorised.sessionId) return { sessionId: authorised.sessionId };

  // Stand-in until /cards/authorize returns a sessionId (see LOOKUP above).
  const page = await resolveHostedPage(authorised.hostedPageUrl);
  if (page.cardToken.startsWith("sandbox_")) return { sessionId: page.cardToken };
  if (LOOKUP !== "local") throw new Error("authorize does not return a sessionId yet; use LOOKUP=local");
  const sessionId = crypto.randomUUID();
  sessions.set(sessionId, { ...page, env, customerId: customer.id, createdAt: Date.now(), ttlSeconds, status: "PENDING" });
  return { sessionId };
}));

// Stand-in only: the sample page reports success, and can force a session to EXPIRED for testing.
app.post("/api/cof/session/:sessionId/saved", route(async (req) => {
  const session = sessions.get(req.params.sessionId);
  if (session) session.status = "SAVED";
  return { updated: Boolean(session) };
}));


app.post("/api/cof/session/:sessionId/force-expired", route(async (req) => {
  const session = sessions.get(req.params.sessionId);
  if (session) session.forced = "EXPIRED";
  return { updated: Boolean(session) };
}));

// Test helper: register a hosted token created elsewhere (for example one that already expired).
app.post("/api/cof/session/custom", route(async (req) => {
  if (LOOKUP !== "local") throw Object.assign(new Error("Only with LOOKUP=local"), { status: 400 });
  const { cardToken, businessName = "Test business", country = "GB", expiresAt } = req.body || {};
  if (typeof cardToken !== "string" || !cardToken.startsWith("hp_card_")) {
    throw Object.assign(new Error("cardToken must be a hosted card token"), { status: 400 });
  }
  const sessionId = crypto.randomUUID();
  sessions.set(sessionId, { cardToken, businessName, country, expiresAt, createdAt: Date.now(), ttlSeconds, status: "PENDING" });
  return { sessionId };
}));

app.get("/api/cof/cards", route(async (req) => {
  const env = envOf(req);
  const customer = await ensureCustomer(env);
  return atoa(env, "GET", `/customers/${customer.id}/cards`);
}));

app.delete("/api/cof/cards/:cardId", route(async (req) => {
  const env = envOf(req);
  const customer = await ensureCustomer(env);
  return atoa(env, "DELETE", `/customers/${customer.id}/cards/${encodeURIComponent(req.params.cardId)}`);
}));

app.post("/api/cof/charge", route(async (req) => {
  const env = envOf(req);
  const customer = await ensureCustomer(env);
  const { paymentMethodId, amount = 1, captureType = "AUTO_CAPTURE" } = req.body;
  return atoa(env, "POST", "/payments/card/process-payment", {
    customerId: customer.id,
    paymentMethodId,
    captureType,
    amount: Number(amount),
    orderId: `cof-${Date.now()}`,
  });
}));

app.post("/api/cof/payment/:action", route(async (req) => {
  const env = envOf(req);
  const action = req.params.action === "cancel" ? "cancel" : "capture";
  return atoa(env, "POST", `/payments/card/payment-request/${encodeURIComponent(req.body.paymentRequestId)}/${action}`, {});
}));

app.post("/api/cof/cleanup", route(async (req) => {
  const env = envOf(req);
  const customer = customers[env];
  if (!customer) return { deleted: false };
  const cards = await atoa(env, "GET", `/customers/${customer.id}/cards`).catch(() => []);
  for (const card of cards?.data || cards || []) {
    await atoa(env, "DELETE", `/customers/${customer.id}/cards/${card.id}`).catch(() => null);
  }
  await atoa(env, "DELETE", `/customers/${customer.id}`).catch(() => null);
  delete customers[env];
  return { deleted: true };
}));

app.post("/api/cof/pay-now", route(async (req) => {
  const env = envOf(req);
  if (!stores[env]) {
    const list = await atoa(env, "GET", "/payments/stores");
    stores[env] = (list?.data || list)[0]?.id;
  }
  return atoa(env, "POST", "/payments/process-payment", {
    customerId: crypto.randomUUID(),
    orderId: `order-${Date.now()}`,
    amount: 1,
    currency: "GBP",
    paymentType: "TRANSACTION",
    autoRedirect: false,
    expiresIn: 600000,
    storeId: stores[env],
  });
}));

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  res.status(400).json({ error: "Bad request" });
});

app.listen(PORT, HOST, () => {
  const ready = Object.keys(KEYS).filter((name) => KEYS[name]).join(", ") || "none";
  console.log(`Card on file sample on http://localhost:${PORT}/card-on-file.html (API ${API_BASE}, keys: ${ready}, lookup: ${LOOKUP})`);
});
