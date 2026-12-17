/* Live Discord counts from the public invite endpoint.
   GET /api/discord-stats?code=XYZ
   Also accepts a comma-separated list of up to 30 codes.
   No bot token. Invite codes are validated before any request leaves the server. */
const discord = require("../lib/discord-invite");

const CACHE_FRESH = "public, s-maxage=300, stale-while-revalidate=300";
const CACHE_SHORT = "public, s-maxage=15, stale-while-revalidate=30";
const USER_AGENT = "TheRallyPoint (https://www.hllrallypoint.com)";
const MEMORY_TTL_MS = 5 * 60 * 1000;
const MEMORY_FAIL_TTL_MS = 15 * 1000;
const DEADLINE_MS = 8000;
const CONCURRENCY = 4;

const memory = new Map();
let pauseUntil = 0;

function sleep(ms) {
  return new Promise(function (resolve) {
    setTimeout(resolve, ms);
  });
}

function send(res, status, payload, cacheControl) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", cacheControl || "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.status(status).json(payload);
}

function codeParam(req) {
  if (req.query && req.query.code != null && String(req.query.code) !== "") {
    var value = req.query.code;
    return Array.isArray(value) ? value.join(",") : String(value);
  }
  try {
    var url = new URL(req.url || "/", "https://www.hllrallypoint.com");
    return url.searchParams.get("code") || "";
  } catch (error) {
    return "";
  }
}

function readBody(response) {
  return response.json().catch(function () {
    return null;
  });
}

function retryDelayMs(response, body) {
  var seconds = NaN;
  if (body && body.retry_after != null) seconds = Number(body.retry_after);
  if (!Number.isFinite(seconds) && response.headers && response.headers.get) {
    seconds = Number(response.headers.get("retry-after"));
  }
  if (!Number.isFinite(seconds) || seconds < 0) seconds = 0.4;
  return Math.min(seconds, 1.5) * 1000;
}

function cleanName(value) {
  var name = String(value == null ? "" : value).replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, 100);
  return name || null;
}

function count(value) {
  var number = Number(value);
  if (!Number.isInteger(number) || number < 0 || number > 100000000) return null;
  return number;
}

function iconUrl(guild) {
  if (!guild || typeof guild !== "object") return null;
  var id = String(guild.id || "");
  var icon = String(guild.icon || "");
  if (!/^\d{5,25}$/.test(id)) return null;
  if (!/^[A-Za-z0-9_]{2,64}$/.test(icon)) return null;
  var ext = icon.indexOf("a_") === 0 ? "gif" : "png";
  return "https://cdn.discordapp.com/icons/" + id + "/" + icon + "." + ext + "?size=128";
}

function remember(code, result, ttl) {
  memory.set(code, { expires: Date.now() + ttl, result: result });
  return result;
}

function mapInvite(code, body) {
  var guild = body && typeof body === "object" ? body.guild : null;
  if (!guild || typeof guild !== "object") {
    return { ok: false, code: code, reason: "unavailable" };
  }
  return {
    ok: true,
    code: code,
    name: cleanName(guild.name),
    icon: iconUrl(guild),
    members: count(body.approximate_member_count),
    online: count(body.approximate_presence_count)
  };
}

async function waitForSlot(deadline) {
  var wait = pauseUntil - Date.now();
  if (wait <= 0) return true;
  if (Date.now() + wait > deadline) return false;
  await sleep(wait);
  return Date.now() <= deadline;
}

async function discordFetch(code, deadline) {
  var cached = memory.get(code);
  if (cached && cached.expires > Date.now()) return cached.result;

  var attempt = 0;
  while (attempt < 3) {
    if (!(await waitForSlot(deadline))) {
      return { ok: false, code: code, reason: "rate_limited" };
    }

    var response;
    try {
      response = await fetch("https://discord.com/api/v10/invites/" + encodeURIComponent(code) + "?with_counts=true", {
        headers: {
          Accept: "application/json",
          "User-Agent": USER_AGENT
        },
        redirect: "error"
      });
    } catch (error) {
      return remember(code, { ok: false, code: code, reason: "unavailable" }, MEMORY_FAIL_TTL_MS);
    }

    if (response.status === 429) {
      var limited = await readBody(response);
      var delay = retryDelayMs(response, limited);
      pauseUntil = Math.max(pauseUntil, Date.now() + delay);
      attempt += 1;
      if (attempt >= 3) {
        return remember(code, { ok: false, code: code, reason: "rate_limited" }, Math.min(delay || MEMORY_FAIL_TTL_MS, MEMORY_FAIL_TTL_MS));
      }
      continue;
    }

    if (response.status === 404 || response.status === 400) {
      return remember(code, { ok: false, code: code, reason: "invalid_or_expired" }, MEMORY_TTL_MS);
    }

    if (!response.ok) {
      console.error("Discord invite lookup failed with status " + response.status);
      return remember(code, { ok: false, code: code, reason: "unavailable" }, MEMORY_FAIL_TTL_MS);
    }

    var body = await readBody(response);
    var result = mapInvite(code, body);
    return remember(code, result, result.ok ? MEMORY_TTL_MS : MEMORY_FAIL_TTL_MS);
  }

  return { ok: false, code: code, reason: "rate_limited" };
}

async function mapLimit(items, limit, worker) {
  var results = new Array(items.length);
  var cursor = 0;
  async function run() {
    for (;;) {
      var index = cursor;
      cursor += 1;
      if (index >= items.length) return;
      results[index] = await worker(items[index]);
    }
  }
  var workers = [];
  var count = Math.min(limit, items.length);
  for (var i = 0; i < count; i += 1) workers.push(run());
  await Promise.all(workers);
  return results;
}

function cacheHeader(results) {
  var shaky = results.some(function (item) {
    return !item.ok && item.reason !== "invalid_or_expired";
  });
  return shaky ? CACHE_SHORT : CACHE_FRESH;
}

function payloadFor(results, truncated) {
  if (results.length === 1 && !truncated) return results[0];
  var body = { results: results };
  if (truncated) body.truncated = true;
  return body;
}

async function handler(req, res) {
  var method = String(req.method || "GET").toUpperCase();
  if (method !== "GET") {
    res.setHeader("Allow", "GET");
    return send(res, 405, { ok: false, reason: "method_not_allowed" });
  }

  var parsed = discord.parseCodeList(codeParam(req));
  if (!parsed.entries.length) {
    return send(res, 400, { ok: false, reason: "missing_code" });
  }

  var deadline = Date.now() + DEADLINE_MS;
  var pending = parsed.entries.filter(function (entry) { return entry.fetch; });
  var fetched = await mapLimit(pending, CONCURRENCY, function (entry) {
    return discordFetch(entry.code, deadline);
  });
  var byCode = new Map();
  fetched.forEach(function (item) {
    if (item && item.code) byCode.set(item.code, item);
  });

  var results = parsed.entries.map(function (entry) {
    if (!entry.fetch) return { ok: false, code: entry.code, reason: "invalid_or_expired" };
    return byCode.get(entry.code) || { ok: false, code: entry.code, reason: "unavailable" };
  });

  return send(res, 200, payloadFor(results, parsed.truncated), cacheHeader(results));
}

function resetForTests() {
  memory.clear();
  pauseUntil = 0;
}

handler._resetForTests = resetForTests;
module.exports = handler;
