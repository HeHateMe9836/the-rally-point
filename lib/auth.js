/* Discord OAuth2 helpers and HMAC-SHA256 session cookies.
   Secrets stay on the server. Tokens are never written into cookies or JSON. */

const crypto = require("crypto");

const SESSION_COOKIE = "rp_session";
const STATE_COOKIE = "rp_oauth_state";
const SESSION_TTL_SEC = 14 * 24 * 60 * 60;
const STATE_TTL_SEC = 10 * 60;
const DISCORD_AUTHORIZE = "https://discord.com/oauth2/authorize";
const DISCORD_TOKEN = "https://discord.com/api/oauth2/token";
const DISCORD_ME = "https://discord.com/api/users/@me";
const ALLOWED_HOSTS = {
  "www.hllrallypoint.com": true,
  "hllrallypoint.com": true,
  localhost: true,
  "127.0.0.1": true
};

function envValue(name) {
  const value = process.env[name];
  if (typeof value !== "string") return "";
  return value.trim();
}

function isAuthConfigured() {
  return Boolean(envValue("DISCORD_CLIENT_ID") && envValue("DISCORD_CLIENT_SECRET") && envValue("SESSION_SECRET"));
}

function sessionSecret() {
  return envValue("SESSION_SECRET");
}

function ownerDiscordId() {
  return envValue("OWNER_DISCORD_ID");
}

function isOwner(discordId) {
  const owner = ownerDiscordId();
  if (!owner || !discordId) return false;
  return String(discordId) === owner;
}

function b64url(buffer) {
  return Buffer.from(buffer).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromB64url(value) {
  const padded = String(value || "").replace(/-/g, "+").replace(/_/g, "/");
  const pad = padded.length % 4 === 0 ? "" : "=".repeat(4 - (padded.length % 4));
  return Buffer.from(padded + pad, "base64");
}

function hmac(secret, value) {
  return crypto.createHmac("sha256", secret).update(value).digest();
}

function signPayload(payload, secret) {
  const body = b64url(JSON.stringify(payload));
  const sig = b64url(hmac(secret, body));
  return body + "." + sig;
}

function verifySigned(token, secret, nowSec) {
  if (!token || !secret) return null;
  const parts = String(token).split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  const expected = hmac(secret, parts[0]);
  let given;
  try {
    given = fromB64url(parts[1]);
  } catch (error) {
    return null;
  }
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;
  let payload;
  try {
    payload = JSON.parse(fromB64url(parts[0]).toString("utf8"));
  } catch (error) {
    return null;
  }
  if (!payload || typeof payload !== "object") return null;
  const now = nowSec == null ? Math.floor(Date.now() / 1000) : nowSec;
  if (!Number.isFinite(payload.exp) || payload.exp < now) return null;
  return payload;
}

function parseCookies(req) {
  const header = req && req.headers && (req.headers.cookie || req.headers.Cookie);
  const out = Object.create(null);
  if (!header) return out;
  String(header).split(";").forEach(function (part) {
    const idx = part.indexOf("=");
    if (idx === -1) return;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (!key) return;
    try {
      out[key] = decodeURIComponent(value);
    } catch (error) {
      out[key] = value;
    }
  });
  return out;
}

function cookieSecure(req) {
  const proto = req && req.headers && (req.headers["x-forwarded-proto"] || req.headers["X-Forwarded-Proto"]);
  if (proto) return String(proto).split(",")[0].trim() === "https";
  const host = requestHost(req);
  return host !== "localhost" && host !== "127.0.0.1";
}

function serializeCookie(name, value, options) {
  const parts = [name + "=" + encodeURIComponent(value)];
  parts.push("Path=/");
  parts.push("HttpOnly");
  parts.push("SameSite=Lax");
  if (options && options.secure) parts.push("Secure");
  if (options && options.maxAge != null) parts.push("Max-Age=" + String(options.maxAge));
  if (options && options.expires) parts.push("Expires=" + options.expires);
  return parts.join("; ");
}

function appendCookie(res, cookie) {
  const previous = res.getHeader && res.getHeader("Set-Cookie");
  if (!previous) {
    res.setHeader("Set-Cookie", cookie);
    return;
  }
  const list = Array.isArray(previous) ? previous.slice() : [previous];
  list.push(cookie);
  res.setHeader("Set-Cookie", list);
}

function requestHost(req) {
  const header = req && req.headers && (req.headers["x-forwarded-host"] || req.headers.host);
  const raw = Array.isArray(header) ? header[0] : header;
  if (!raw) return "www.hllrallypoint.com";
  return String(raw).split(",")[0].trim().split(":")[0].toLowerCase();
}

function publicOrigin(req) {
  const hostHeader = req && req.headers && (req.headers["x-forwarded-host"] || req.headers.host);
  const rawHost = Array.isArray(hostHeader) ? hostHeader[0] : hostHeader;
  const host = rawHost ? String(rawHost).split(",")[0].trim() : "www.hllrallypoint.com";
  const hostname = host.split(":")[0].toLowerCase();
  const protoHeader = req && req.headers && req.headers["x-forwarded-proto"];
  const proto = protoHeader ? String(protoHeader).split(",")[0].trim() : (hostname === "localhost" || hostname === "127.0.0.1" ? "http" : "https");
  if (ALLOWED_HOSTS[hostname] || hostname.endsWith(".vercel.app")) {
    return proto + "://" + host;
  }
  return "https://www.hllrallypoint.com";
}

function redirectUri(req) {
  return publicOrigin(req) + "/api/auth/callback";
}

function safeNextPath(value) {
  const raw = String(value == null ? "" : value).trim();
  if (!raw) return "/";
  if (raw.charAt(0) !== "/") return "/";
  if (raw.indexOf("//") === 0) return "/";
  if (raw.indexOf("\\") !== -1) return "/";
  if (/[\u0000-\u001F]/.test(raw)) return "/";
  if (raw.length > 300) return "/";
  try {
    const url = new URL(raw, "https://www.hllrallypoint.com");
    if (url.origin !== "https://www.hllrallypoint.com") return "/";
    return url.pathname + url.search + url.hash;
  } catch (error) {
    return "/";
  }
}

function randomState() {
  return b64url(crypto.randomBytes(24));
}

function createStateCookie(nextPath, req, nowSec) {
  const secret = sessionSecret();
  const now = nowSec == null ? Math.floor(Date.now() / 1000) : nowSec;
  const nonce = randomState();
  const token = signPayload({
    nonce: nonce,
    next: safeNextPath(nextPath),
    exp: now + STATE_TTL_SEC
  }, secret);
  return {
    nonce: nonce,
    cookie: serializeCookie(STATE_COOKIE, token, { secure: cookieSecure(req), maxAge: STATE_TTL_SEC })
  };
}

function readState(req, givenState, nowSec) {
  const cookies = parseCookies(req);
  const payload = verifySigned(cookies[STATE_COOKIE], sessionSecret(), nowSec);
  if (!payload || !payload.nonce || !givenState) return null;
  const a = Buffer.from(String(payload.nonce));
  const b = Buffer.from(String(givenState));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  return { next: safeNextPath(payload.next) };
}

function createSessionCookie(discordId, req, nowSec) {
  const now = nowSec == null ? Math.floor(Date.now() / 1000) : nowSec;
  const token = signPayload({
    discordId: String(discordId),
    exp: now + SESSION_TTL_SEC
  }, sessionSecret());
  return serializeCookie(SESSION_COOKIE, token, { secure: cookieSecure(req), maxAge: SESSION_TTL_SEC });
}

function clearCookie(name, req) {
  return serializeCookie(name, "", {
    secure: cookieSecure(req),
    maxAge: 0,
    expires: "Thu, 01 Jan 1970 00:00:00 GMT"
  });
}

function readSession(req, nowSec) {
  if (!isAuthConfigured()) return null;
  const cookies = parseCookies(req);
  const payload = verifySigned(cookies[SESSION_COOKIE], sessionSecret(), nowSec);
  if (!payload || !payload.discordId) return null;
  const discordId = String(payload.discordId);
  if (!/^\d{5,32}$/.test(discordId)) return null;
  return { discordId: discordId, exp: payload.exp };
}

function authorizeUrl(req, state) {
  const params = new URLSearchParams({
    client_id: envValue("DISCORD_CLIENT_ID"),
    redirect_uri: redirectUri(req),
    response_type: "code",
    scope: "identify",
    state: state
  });
  return DISCORD_AUTHORIZE + "?" + params.toString();
}

async function exchangeCode(req, code) {
  const body = new URLSearchParams({
    client_id: envValue("DISCORD_CLIENT_ID"),
    client_secret: envValue("DISCORD_CLIENT_SECRET"),
    grant_type: "authorization_code",
    code: String(code),
    redirect_uri: redirectUri(req)
  });
  const response = await fetch(DISCORD_TOKEN, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
    redirect: "error"
  });
  if (!response.ok) {
    throw new Error("token_exchange_failed");
  }
  const data = await response.json();
  if (!data || typeof data.access_token !== "string" || !data.access_token) {
    throw new Error("token_missing");
  }
  return data.access_token;
}

async function fetchDiscordUser(accessToken) {
  const response = await fetch(DISCORD_ME, {
    headers: { Authorization: "Bearer " + accessToken },
    redirect: "error"
  });
  if (!response.ok) {
    throw new Error("user_fetch_failed");
  }
  const data = await response.json();
  if (!data || !data.id) throw new Error("user_missing");
  return {
    discordId: String(data.id),
    username: String(data.username || "").slice(0, 80),
    globalName: data.global_name ? String(data.global_name).slice(0, 80) : "",
    avatar: data.avatar ? String(data.avatar).slice(0, 80) : ""
  };
}

module.exports = {
  DISCORD_AUTHORIZE: DISCORD_AUTHORIZE,
  SESSION_COOKIE: SESSION_COOKIE,
  SESSION_TTL_SEC: SESSION_TTL_SEC,
  STATE_COOKIE: STATE_COOKIE,
  STATE_TTL_SEC: STATE_TTL_SEC,
  appendCookie: appendCookie,
  authorizeUrl: authorizeUrl,
  clearCookie: clearCookie,
  createSessionCookie: createSessionCookie,
  createStateCookie: createStateCookie,
  exchangeCode: exchangeCode,
  fetchDiscordUser: fetchDiscordUser,
  isAuthConfigured: isAuthConfigured,
  isOwner: isOwner,
  ownerDiscordId: ownerDiscordId,
  parseCookies: parseCookies,
  publicOrigin: publicOrigin,
  readSession: readSession,
  readState: readState,
  redirectUri: redirectUri,
  safeNextPath: safeNextPath,
  signPayload: signPayload,
  verifySigned: verifySigned
};
