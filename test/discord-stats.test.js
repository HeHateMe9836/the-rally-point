const test = require("node:test");
const assert = require("node:assert/strict");
const handler = require("../api/discord-stats");
const discord = require("../lib/discord-invite");
const originalFetch = global.fetch;

function invoke(url, method) {
  const req = { method: method || "GET", url: url, headers: {} };
  let statusCode = 0;
  let payload = null;
  const res = {
    headers: {},
    setHeader(name, value) { this.headers[name.toLowerCase()] = value; },
    status(code) { statusCode = code; return this; },
    json(obj) { payload = obj; return this; }
  };
  return handler(req, res).then(function () {
    return { statusCode: statusCode, payload: payload, headers: res.headers };
  });
}

function jsonResponse(status, body, headers) {
  return {
    status: status,
    ok: status >= 200 && status < 300,
    headers: {
      get(name) {
        const value = headers && headers[String(name).toLowerCase()];
        return value == null ? null : value;
      }
    },
    json: async function () { return body; }
  };
}

function guildBody(overrides) {
  return Object.assign({
    approximate_member_count: 128,
    approximate_presence_count: 14,
    guild: {
      id: "1582987910175662194",
      name: "The Rally Point",
      icon: "7aa476e02ef02c87cb404205b9015ad3"
    },
    inviter: { username: "should-not-leak" }
  }, overrides || {});
}

test.beforeEach(function () {
  handler._resetForTests();
});

test.afterEach(function () {
  global.fetch = originalFetch;
  handler._resetForTests();
});

test("extracts a bare code and strips invite prefixes without changing case", function () {
  assert.equal(discord.extractCode("xus3jbVfuY"), "xus3jbVfuY");
  assert.equal(discord.extractCode("https://discord.gg/xus3jbVfuY"), "xus3jbVfuY");
  assert.equal(discord.extractCode("discord.gg/xus3jbVfuY/"), "xus3jbVfuY");
  assert.equal(discord.extractCode("https://discord.com/invite/xus3jbVfuY?event=1"), "xus3jbVfuY");
  assert.equal(discord.extractCode("http://www.discordapp.com/invite/Ab-12"), "Ab-12");
  assert.equal(discord.extractCode("not a code"), "");
  assert.equal(discord.extractCode("https://example.com/invite/xus3jbVfuY"), "");
  assert.equal(discord.extractCode("bad<code>"), "");
  assert.equal(discord.inviteUrl("discord.com/invite/xus3jbVfuY"), "https://discord.gg/xus3jbVfuY");
});

test("a live invite returns the guild name, icon, and counts", async function () {
  let captured = null;
  global.fetch = async function (url, options) {
    captured = { url: url, options: options };
    return jsonResponse(200, guildBody());
  };
  const result = await invoke("/api/discord-stats?code=https://discord.gg/xus3jbVfuY");
  assert.equal(result.statusCode, 200);
  assert.equal(result.payload.ok, true);
  assert.equal(result.payload.code, "xus3jbVfuY");
  assert.equal(result.payload.name, "The Rally Point");
  assert.equal(result.payload.members, 128);
  assert.equal(result.payload.online, 14);
  assert.equal(result.payload.icon, "https://cdn.discordapp.com/icons/1582987910175662194/7aa476e02ef02c87cb404205b9015ad3.png?size=128");
  assert.equal(JSON.stringify(result.payload).includes("should-not-leak"), false);
  assert.equal(captured.url, "https://discord.com/api/v10/invites/xus3jbVfuY?with_counts=true");
  assert.equal(captured.options.headers.Authorization, undefined);
  assert.match(result.headers["cache-control"], /s-maxage=300/);
  assert.match(result.headers["cache-control"], /stale-while-revalidate=300/);
});

test("an unknown invite is invalid_or_expired and is not an error page", async function () {
  global.fetch = async function () {
    return jsonResponse(404, { message: "Unknown Invite", code: 10006 });
  };
  const result = await invoke("/api/discord-stats?code=expiredcode");
  assert.equal(result.statusCode, 200);
  assert.deepEqual(result.payload, { ok: false, code: "expiredcode", reason: "invalid_or_expired" });
  assert.match(result.headers["cache-control"], /s-maxage=300/);
});

test("a batch resolves each code and skips malformed ones without calling Discord", async function () {
  const called = [];
  global.fetch = async function (url) {
    called.push(url);
    if (url.includes("/gone")) return jsonResponse(404, { message: "Unknown Invite" });
    return jsonResponse(200, guildBody({ approximate_presence_count: 3 }));
  };
  const result = await invoke("/api/discord-stats?code=discord.gg/GoodCode,not a code,https://discord.com/invite/gone");
  assert.equal(result.statusCode, 200);
  assert.equal(result.payload.results.length, 3);
  assert.equal(result.payload.results[0].ok, true);
  assert.equal(result.payload.results[0].code, "GoodCode");
  assert.equal(result.payload.results[0].online, 3);
  assert.equal(result.payload.results[1].reason, "invalid_or_expired");
  assert.equal(result.payload.results[2].ok, false);
  assert.equal(result.payload.results[2].reason, "invalid_or_expired");
  assert.equal(called.length, 2);
  assert.equal(called.some(function (url) { return url.includes("not"); }), false);
});

test("429 backs off and retries, then returns the invite", async function () {
  let calls = 0;
  global.fetch = async function () {
    calls += 1;
    if (calls === 1) return jsonResponse(429, { retry_after: 0, message: "You are being rate limited." }, { "retry-after": "0" });
    return jsonResponse(200, guildBody({ approximate_member_count: 9, approximate_presence_count: 2 }));
  };
  const result = await invoke("/api/discord-stats?code=xus3jbVfuY");
  assert.equal(calls, 2);
  assert.equal(result.payload.ok, true);
  assert.equal(result.payload.members, 9);
  assert.equal(result.payload.online, 2);
});

test("repeated 429s surface as rate_limited with a short cache", async function () {
  global.fetch = async function () {
    return jsonResponse(429, { retry_after: 0 }, { "retry-after": "0" });
  };
  const result = await invoke("/api/discord-stats?code=xus3jbVfuY");
  assert.equal(result.payload.ok, false);
  assert.equal(result.payload.reason, "rate_limited");
  assert.match(result.headers["cache-control"], /s-maxage=15/);
});

test("more than 30 codes are capped", async function () {
  const called = [];
  global.fetch = async function (url) {
    called.push(url);
    return jsonResponse(200, guildBody());
  };
  const codes = [];
  for (let i = 0; i < 35; i += 1) codes.push("code" + i + "aa");
  const result = await invoke("/api/discord-stats?code=" + codes.join(","));
  assert.equal(called.length, 30);
  assert.equal(result.payload.results.length, 30);
  assert.equal(result.payload.truncated, true);
});

test("missing code and unsupported methods are rejected", async function () {
  global.fetch = async function () { throw new Error("should not send"); };
  const missing = await invoke("/api/discord-stats");
  const empty = await invoke("/api/discord-stats?code=");
  const posted = await invoke("/api/discord-stats?code=xus3jbVfuY", "POST");
  assert.equal(missing.statusCode, 400);
  assert.equal(missing.payload.reason, "missing_code");
  assert.equal(empty.statusCode, 400);
  assert.equal(posted.statusCode, 405);
  assert.equal(posted.headers.allow, "GET");
});
