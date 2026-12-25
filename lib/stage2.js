/* Shared Stage 2 validation, HTTP helpers, and rate limits.
   User text is stripped of control characters. HTML is escaped on output. */

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const DISCORD_ID = /^\d{5,32}$/;
const REACTIONS = ["salute", "gg", "fire", "tank"];
const TARGET_TYPES = ["clip", "platoon"];
const COMMENT_MAX = 500;
const buckets = new Map();

function clipText(value, max) {
  let text = String(value == null ? "" : value).replace(/[\u0000-\u001F]/g, "").replace(/\s+/g, " ").trim();
  if (text.length > max) text = text.slice(0, max).trim();
  return text;
}

function clipMultiline(value, max) {
  let text = String(value == null ? "" : value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/\r\n/g, "\n").trim();
  if (text.length > max) text = text.slice(0, max).trim();
  return text;
}

function escapeHtml(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isSlug(value) {
  return SLUG.test(String(value || ""));
}

function isYoutubeId(value) {
  return YOUTUBE_ID.test(String(value || ""));
}

function isDiscordId(value) {
  return DISCORD_ID.test(String(value || ""));
}

function isTargetType(value) {
  return TARGET_TYPES.indexOf(String(value || "")) !== -1;
}

function isReaction(value) {
  return REACTIONS.indexOf(String(value || "")) !== -1;
}

function validTargetId(targetType, targetId) {
  if (targetType === "clip") return isYoutubeId(targetId);
  if (targetType === "platoon") return isSlug(targetId);
  return false;
}

function queryParam(req, name) {
  if (req.query && req.query[name] != null && String(req.query[name]) !== "") {
    const value = req.query[name];
    return Array.isArray(value) ? String(value[0] || "") : String(value);
  }
  try {
    const url = new URL(req.url || "/", "https://www.hllrallypoint.com");
    return url.searchParams.get(name) || "";
  } catch (error) {
    return "";
  }
}

function pathName(req) {
  try {
    return new URL(req.url || "/", "https://www.hllrallypoint.com").pathname.replace(/\/+$/, "") || "/";
  } catch (error) {
    return "/";
  }
}

function readJson(req) {
  try {
    const body = req.body;
    if (body == null || body === "") return {};
    if (typeof body === "string") return JSON.parse(body);
    if (typeof Buffer !== "undefined" && Buffer.isBuffer(body)) return JSON.parse(body.toString("utf8"));
    if (typeof body === "object") return body;
    return { invalidJson: true };
  } catch (error) {
    return { invalidJson: true };
  }
}

function allowedOrigin(req) {
  const origin = req && req.headers && (req.headers.origin || req.headers.Origin);
  if (!origin) return "";
  try {
    const url = new URL(String(origin));
    const host = url.hostname.toLowerCase();
    if (url.protocol !== "https:" && url.protocol !== "http:") return "";
    if (host === "www.hllrallypoint.com" || host === "hllrallypoint.com") return url.origin;
    if (host === "localhost" || host === "127.0.0.1") return url.origin;
    if (host.endsWith(".vercel.app") && url.protocol === "https:") return url.origin;
    return "";
  } catch (error) {
    return "";
  }
}

function applyCors(req, res) {
  const origin = allowedOrigin(req);
  if (origin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Accept");
}

function send(res, status, payload) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.status(status).json(payload);
}

function sendRedirect(res, location) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Location", location);
  res.status(302);
  if (typeof res.end === "function") res.end();
}

function clientIp(req) {
  const header = req.headers && (req.headers["x-forwarded-for"] || req.headers["x-real-ip"]);
  const raw = Array.isArray(header) ? header[0] : header;
  if (raw) return String(raw).split(",")[0].trim().slice(0, 80) || "unknown";
  if (req.socket && req.socket.remoteAddress) return String(req.socket.remoteAddress);
  return "unknown";
}

function allow(bucket, key, now, limit, windowMs) {
  const mapKey = bucket + ":" + key;
  const stamps = (buckets.get(mapKey) || []).filter(function (stamp) {
    return now - stamp < windowMs;
  });
  if (stamps.length >= limit) {
    buckets.set(mapKey, stamps);
    return false;
  }
  stamps.push(now);
  buckets.set(mapKey, stamps);
  return true;
}

function resetRateLimits() {
  buckets.clear();
}

function unconfiguredGet(extra) {
  return Object.assign({
    ok: true,
    configured: false
  }, extra || {});
}

function unconfiguredWrite() {
  return {
    ok: false,
    configured: false,
    error: "Stage 2 is not configured yet."
  };
}

module.exports = {
  COMMENT_MAX: COMMENT_MAX,
  REACTIONS: REACTIONS,
  allow: allow,
  applyCors: applyCors,
  clientIp: clientIp,
  clipMultiline: clipMultiline,
  clipText: clipText,
  escapeHtml: escapeHtml,
  isDiscordId: isDiscordId,
  isReaction: isReaction,
  isSlug: isSlug,
  isTargetType: isTargetType,
  isYoutubeId: isYoutubeId,
  pathName: pathName,
  queryParam: queryParam,
  readJson: readJson,
  resetRateLimits: resetRateLimits,
  send: send,
  sendRedirect: sendRedirect,
  unconfiguredGet: unconfiguredGet,
  unconfiguredWrite: unconfiguredWrite,
  validTargetId: validTargetId
};
