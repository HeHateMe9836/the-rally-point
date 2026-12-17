const test = require("node:test");
const assert = require("node:assert/strict");
const platoonHandler = require("../api/submit-platoon");
const partnerHandler = require("../api/submit-partner");
const originalFetch = global.fetch;

const PLATOON_HOOK = "https://discord.com/api/webhooks/123456789012345678/platoonTokenSecretValue";
const PARTNER_HOOK = "https://discord.com/api/webhooks/123456789012345678/partnerTokenSecretValue";

function invoke(handler, { method, body, ip, headers }) {
  const req = {
    method: method || "POST",
    body: body,
    headers: Object.assign({
      "content-type": "application/json",
      "x-forwarded-for": ip || "203.0.113.10"
    }, headers || {}),
    socket: { remoteAddress: "127.0.0.1" }
  };
  let statusCode = 0;
  let payload = null;
  const res = {
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { statusCode = code; return this; },
    json(obj) { payload = obj; return this; }
  };
  return handler(req, res).then(function () {
    return { statusCode: statusCode, payload: payload };
  });
}

function platoonBody(overrides) {
  return Object.assign({
    name: "Example Rifles",
    discord: "https://discord.gg/examplecode",
    logo: "",
    region: "NA",
    platform: "PC",
    playstyles: ["Casual"],
    members: 12,
    pitch: "Evening ops for new players.",
    contact: "HeHateMe#9836",
    rules: true,
    company: ""
  }, overrides || {});
}

function partnerBody(overrides) {
  return Object.assign({
    brand: "Example Outfitters",
    website: "https://example.com",
    contactName: "Alex Stone",
    contact: "alex@example.com",
    options: ["banner", "wall"],
    budget: "Not sure",
    message: "We make field gear and want the logo wall.",
    phone: ""
  }, overrides || {});
}

test.beforeEach(function () {
  platoonHandler._resetForTests();
  delete process.env.DISCORD_WEBHOOK_URL;
  delete process.env.DISCORD_SPONSOR_WEBHOOK_URL;
});

test.afterEach(function () {
  delete process.env.DISCORD_WEBHOOK_URL;
  delete process.env.DISCORD_SPONSOR_WEBHOOK_URL;
  global.fetch = originalFetch;
});

test("platoon sign-up is closed when DISCORD_WEBHOOK_URL is missing", async function () {
  const result = await invoke(platoonHandler, { body: platoonBody() });
  assert.equal(result.statusCode, 503);
  assert.equal(result.payload.error, "not_configured");
  assert.match(result.payload.message, /Sign-ups open soon, check back/);
  assert.equal(JSON.stringify(result.payload).includes("discord.com/api/webhooks"), false);
});

test("partner inquiry is closed when DISCORD_SPONSOR_WEBHOOK_URL is missing", async function () {
  const result = await invoke(partnerHandler, { method: "GET" });
  assert.equal(result.statusCode, 503);
  assert.equal(result.payload.open, false);
  assert.match(result.payload.message, /Sign-ups open soon, check back/);
});

test("platoon webhook receives a formatted embed and the response hides the URL", async function () {
  process.env.DISCORD_WEBHOOK_URL = PLATOON_HOOK;
  let captured = null;
  global.fetch = async function (url, options) {
    captured = { url: url, options: options };
    return { ok: true, status: 204 };
  };
  const result = await invoke(platoonHandler, { body: platoonBody({ discord: "discord.gg/ExampleCode" }) });
  assert.equal(result.statusCode, 200);
  assert.match(result.payload.message, /HeHateMe/);
  assert.equal(captured.url, PLATOON_HOOK);
  const embed = JSON.parse(captured.options.body).embeds[0];
  assert.equal(embed.title, "New platoon listing: Example Rifles");
  assert.equal(embed.url, "https://discord.gg/ExampleCode");
  assert.match(embed.description, /Evening ops/);
  assert.equal(embed.fields.some(function (field) { return field.name === "Rules" && field.value === "Agreed"; }), true);
  const packed = JSON.stringify(result.payload);
  assert.equal(packed.includes("platoonTokenSecretValue"), false);
  assert.equal(packed.includes(PLATOON_HOOK), false);
});

test("partner webhook receives the inquiry and the response hides the URL", async function () {
  process.env.DISCORD_SPONSOR_WEBHOOK_URL = PARTNER_HOOK;
  let captured = null;
  global.fetch = async function (url, options) {
    captured = { url: url, options: options };
    return { ok: true, status: 204 };
  };
  const result = await invoke(partnerHandler, { body: partnerBody(), ip: "203.0.113.20" });
  assert.equal(result.statusCode, 200);
  assert.equal(captured.url, PARTNER_HOOK);
  const embed = JSON.parse(captured.options.body).embeds[0];
  assert.match(embed.title, /Example Outfitters/);
  assert.match(embed.fields.find(function (field) { return field.name === "Interested in"; }).value, /Homepage banner/);
  assert.match(embed.fields.find(function (field) { return field.name === "Budget"; }).value, /Not sure/);
  assert.equal(JSON.stringify(result.payload).includes("partnerTokenSecretValue"), false);
});

test("invalid platoon input is rejected", async function () {
  process.env.DISCORD_WEBHOOK_URL = PLATOON_HOOK;
  global.fetch = async function () { throw new Error("should not send"); };
  const result = await invoke(platoonHandler, {
    body: platoonBody({ discord: "https://example.com/not-discord", rules: false, pitch: "x".repeat(281) }),
    ip: "203.0.113.30"
  });
  assert.equal(result.statusCode, 400);
  assert.match(result.payload.fields.discord, /discord\.gg/);
  assert.ok(result.payload.fields.rules);
  assert.ok(result.payload.fields.pitch);
});

test("honeypot submissions look successful and do not call Discord", async function () {
  process.env.DISCORD_WEBHOOK_URL = PLATOON_HOOK;
  process.env.DISCORD_SPONSOR_WEBHOOK_URL = PARTNER_HOOK;
  let calls = 0;
  global.fetch = async function () { calls += 1; return { ok: true, status: 204 }; };
  const platoon = await invoke(platoonHandler, { body: platoonBody({ company: "https://spam.example" }), ip: "203.0.113.40" });
  const partner = await invoke(partnerHandler, { body: partnerBody({ phone: "555-0100" }), ip: "203.0.113.41" });
  assert.equal(platoon.statusCode, 200);
  assert.equal(partner.statusCode, 200);
  assert.equal(calls, 0);
});

test("naive rate limit blocks the sixth platoon post from one address", async function () {
  process.env.DISCORD_WEBHOOK_URL = PLATOON_HOOK;
  global.fetch = async function () { return { ok: true, status: 204 }; };
  let last;
  for (let i = 0; i < 6; i += 1) {
    last = await invoke(platoonHandler, {
      body: platoonBody({ name: "Rifles " + i, discord: "https://discord.gg/code" + i }),
      ip: "203.0.113.50"
    });
  }
  assert.equal(last.statusCode, 429);
  assert.equal(last.payload.error, "rate_limited");
});

test("a Discord delivery failure does not echo the webhook", async function () {
  process.env.DISCORD_SPONSOR_WEBHOOK_URL = PARTNER_HOOK;
  global.fetch = async function () { return { ok: false, status: 500 }; };
  const result = await invoke(partnerHandler, { body: partnerBody(), ip: "203.0.113.60" });
  assert.equal(result.statusCode, 502);
  assert.equal(JSON.stringify(result.payload).includes("partnerTokenSecretValue"), false);
});

test("rejects a webhook env var that is not Discord", async function () {
  process.env.DISCORD_WEBHOOK_URL = "https://example.com/hook";
  let calls = 0;
  global.fetch = async function () { calls += 1; return { ok: true, status: 204 }; };
  const result = await invoke(platoonHandler, { body: platoonBody(), ip: "203.0.113.70" });
  assert.equal(result.statusCode, 503);
  assert.equal(calls, 0);
});
