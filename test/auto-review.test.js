const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const platoonHandler = require("../api/submit-platoon");

const originalFetch = global.fetch;
const DISCORD_HOOK = "https://discord.com/api/webhooks/123456789012345678/platoonTokenSecretValue";
const AUTO_URL = "https://auto-review.example/hooks/platoon";
const AUTO_SECRET = "test-auto-review-secret";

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

function enableDiscord() {
  process.env.DISCORD_WEBHOOK_URL = DISCORD_HOOK;
}

function enableAutoReview() {
  process.env.RALLY_AUTO_REVIEW_WEBHOOK_URL = AUTO_URL;
  process.env.RALLY_AUTO_REVIEW_WEBHOOK_SECRET = AUTO_SECRET;
}

test.beforeEach(function () {
  platoonHandler._resetForTests();
  delete process.env.DISCORD_WEBHOOK_URL;
  delete process.env.RALLY_AUTO_REVIEW_WEBHOOK_URL;
  delete process.env.RALLY_AUTO_REVIEW_WEBHOOK_SECRET;
  global.fetch = async function () {
    throw new Error("live network is disabled in tests");
  };
});

test.afterEach(function () {
  delete process.env.DISCORD_WEBHOOK_URL;
  delete process.env.RALLY_AUTO_REVIEW_WEBHOOK_URL;
  delete process.env.RALLY_AUTO_REVIEW_WEBHOOK_SECRET;
  global.fetch = originalFetch;
});

test("signAutoReviewBody is a Stripe-style HMAC over timestamp and raw body", function () {
  const rawBody = '{"name":"Example Rifles","source":"the-rally-point-signup"}';
  const signed = platoonHandler.signAutoReviewBody(rawBody, AUTO_SECRET, 1734476400);
  const expected = crypto.createHmac("sha256", AUTO_SECRET).update(`${1734476400}.${rawBody}`).digest("hex");
  assert.equal(signed.t, 1734476400);
  assert.equal(signed.v1, expected);
  assert.equal(signed.header, `t=1734476400,v1=${expected}`);
  assert.equal(signed.header.includes(AUTO_SECRET), false);
});

test("signAutoReviewBody stamps the current second when no timestamp is passed", function () {
  const before = Math.floor(Date.now() / 1000);
  const signed = platoonHandler.signAutoReviewBody("{}", AUTO_SECRET);
  const after = Math.floor(Date.now() / 1000);
  assert.ok(signed.t >= before && signed.t <= after);
  const expected = crypto.createHmac("sha256", AUTO_SECRET).update(`${signed.t}.{}`).digest("hex");
  assert.equal(signed.v1, expected);
});

test("a platoon submission is forwarded to auto-review with a signed body", async function () {
  enableDiscord();
  enableAutoReview();
  const calls = [];
  global.fetch = async function (url, options) {
    calls.push({ url: url, options: options });
    return { ok: true, status: 204 };
  };
  const result = await invoke(platoonHandler, {
    body: platoonBody({
      discord: "discord.gg/ExampleCode",
      logo: "https://cdn.example.com/logo.png",
      pitch: "  Evening   ops for new players.  "
    }),
    ip: "203.0.113.80"
  });
  assert.equal(result.statusCode, 200);
  assert.match(result.payload.message, /HeHateMe/);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, DISCORD_HOOK);
  assert.equal(calls[1].url, AUTO_URL);
  assert.equal(calls[1].options.method, "POST");
  assert.equal(calls[1].options.headers["Content-Type"], "application/json");
  assert.equal(calls[1].options.redirect, "error");
  assert.ok(calls[1].options.signal instanceof AbortSignal);

  const rawBody = calls[1].options.body;
  const payload = JSON.parse(rawBody);
  const expected = JSON.stringify({
    name: "Example Rifles",
    discord: "https://discord.gg/ExampleCode",
    logo: "https://cdn.example.com/logo.png",
    region: "NA",
    platform: "PC",
    playstyles: ["Casual"],
    members: 12,
    pitch: "Evening ops for new players.",
    contact: "HeHateMe#9836",
    rules: true,
    submittedAt: payload.submittedAt,
    source: "the-rally-point-signup"
  });
  assert.equal(rawBody, expected);
  assert.match(payload.submittedAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  const header = /^t=(\d+),v1=([a-f0-9]+)$/.exec(calls[1].options.headers["x-rally-signature"]);
  assert.ok(header);
  const signed = platoonHandler.signAutoReviewBody(rawBody, AUTO_SECRET, Number(header[1]));
  assert.equal(calls[1].options.headers["x-rally-signature"], signed.header);
  assert.equal(header[2], signed.v1);
  const packed = JSON.stringify(result.payload);
  assert.equal(packed.includes(AUTO_URL), false);
  assert.equal(packed.includes(AUTO_SECRET), false);
  assert.equal(packed.includes(DISCORD_HOOK), false);
});

test("auto-review is skipped unless both the URL and secret are set", async function () {
  enableDiscord();
  const cases = [
    { url: AUTO_URL, secret: undefined },
    { url: undefined, secret: AUTO_SECRET },
    { url: "   ", secret: AUTO_SECRET },
    { url: undefined, secret: undefined }
  ];
  for (let i = 0; i < cases.length; i += 1) {
    platoonHandler._resetForTests();
    if (cases[i].url === undefined) delete process.env.RALLY_AUTO_REVIEW_WEBHOOK_URL;
    else process.env.RALLY_AUTO_REVIEW_WEBHOOK_URL = cases[i].url;
    if (cases[i].secret === undefined) delete process.env.RALLY_AUTO_REVIEW_WEBHOOK_SECRET;
    else process.env.RALLY_AUTO_REVIEW_WEBHOOK_SECRET = cases[i].secret;
    const calls = [];
    global.fetch = async function (url, options) {
      calls.push(url);
      return { ok: true, status: 204 };
    };
    const result = await invoke(platoonHandler, {
      body: platoonBody({ discord: "https://discord.gg/onlydiscord" + i }),
      ip: "203.0.113.9" + i
    });
    assert.equal(result.statusCode, 200);
    assert.deepEqual(calls, [DISCORD_HOOK]);
  }
});

test("an auto-review failure still posts to Discord and accepts the signup", async function () {
  enableDiscord();
  enableAutoReview();
  const calls = [];
  const logs = [];
  const originalError = console.error;
  const originalTimeout = AbortSignal.timeout;
  console.error = function () {
    logs.push(Array.prototype.join.call(arguments, " "));
  };
  AbortSignal.timeout = function (ms) {
    assert.equal(ms, 5000);
    const controller = new AbortController();
    controller.abort();
    return controller.signal;
  };
  global.fetch = async function (url, options) {
    calls.push({ url: url, signal: options && options.signal });
    if (url === AUTO_URL) {
      const reason = options.signal && options.signal.reason;
      const failure = new Error("failed to reach " + AUTO_URL + " with " + AUTO_SECRET);
      failure.reason = reason;
      throw failure;
    }
    if (url !== DISCORD_HOOK) throw new Error("unexpected webhook");
    return { ok: true, status: 204 };
  };
  try {
    const result = await invoke(platoonHandler, {
      body: platoonBody({ discord: "https://discord.gg/reviewfail" }),
      ip: "203.0.113.91"
    });
    assert.equal(result.statusCode, 200);
    assert.equal(result.payload.ok, true);
    assert.deepEqual(calls.map(function (call) { return call.url; }), [DISCORD_HOOK, AUTO_URL]);
    assert.equal(calls[1].signal.aborted, true);
    const logged = logs.join("\n");
    assert.match(logged, /Auto-review webhook delivery failed\./);
    assert.equal(logged.includes(AUTO_URL), false);
    assert.equal(logged.includes(AUTO_SECRET), false);
    assert.equal(logged.includes(DISCORD_HOOK), false);
  } finally {
    console.error = originalError;
    AbortSignal.timeout = originalTimeout;
  }
});

test("a non-ok auto-review response does not fail the signup", async function () {
  enableDiscord();
  enableAutoReview();
  const calls = [];
  const logs = [];
  const originalError = console.error;
  console.error = function () {
    logs.push(Array.prototype.join.call(arguments, " "));
  };
  global.fetch = async function (url) {
    calls.push(url);
    if (url === AUTO_URL) return { ok: false, status: 500 };
    return { ok: true, status: 204 };
  };
  try {
    const result = await invoke(platoonHandler, {
      body: platoonBody({ discord: "https://discord.gg/review500" }),
      ip: "203.0.113.92"
    });
    assert.equal(result.statusCode, 200);
    assert.deepEqual(calls, [DISCORD_HOOK, AUTO_URL]);
    assert.match(logs.join("\n"), /Auto-review webhook delivery failed\./);
    assert.equal(logs.join("\n").includes(AUTO_URL), false);
  } finally {
    console.error = originalError;
  }
});

test("health checks, invalid input, honeypots, and Discord failures do not forward", async function () {
  enableDiscord();
  enableAutoReview();
  const calls = [];
  global.fetch = async function (url) {
    calls.push(url);
    return { ok: false, status: 500 };
  };

  const health = await invoke(platoonHandler, { method: "GET" });
  assert.equal(health.statusCode, 200);
  assert.deepEqual(health.payload, { ok: true, open: true });

  const invalid = await invoke(platoonHandler, {
    body: platoonBody({ discord: "https://example.com/not-discord", rules: false }),
    ip: "203.0.113.93"
  });
  assert.equal(invalid.statusCode, 400);

  const honeypot = await invoke(platoonHandler, {
    body: platoonBody({ company: "https://spam.example", discord: "https://discord.gg/honeypot" }),
    ip: "203.0.113.94"
  });
  assert.equal(honeypot.statusCode, 200);

  const discordDown = await invoke(platoonHandler, {
    body: platoonBody({ discord: "https://discord.gg/discorddown" }),
    ip: "203.0.113.95"
  });
  assert.equal(discordDown.statusCode, 502);
  assert.deepEqual(calls, [DISCORD_HOOK]);
  assert.equal(JSON.stringify(discordDown.payload).includes(AUTO_SECRET), false);
});

test("a duplicate platoon submission is not forwarded again", async function () {
  enableDiscord();
  enableAutoReview();
  const calls = [];
  global.fetch = async function (url) {
    calls.push(url);
    return { ok: true, status: 204 };
  };
  const first = await invoke(platoonHandler, {
    body: platoonBody({ discord: "https://discord.gg/duplicate" }),
    ip: "203.0.113.96"
  });
  const second = await invoke(platoonHandler, {
    body: platoonBody({ discord: "https://discord.gg/duplicate" }),
    ip: "203.0.113.97"
  });
  assert.equal(first.statusCode, 200);
  assert.equal(second.statusCode, 200);
  assert.deepEqual(calls, [DISCORD_HOOK, AUTO_URL]);
});

test("Rally Bot timing copy names the team and leaves the free answer alone", function () {
  const source = fs.readFileSync(path.join(__dirname, "../rally-bot.js"), "utf8");
  assert.match(source, /timing: "The Rally Point team reviews each listing before it goes up\. You get a confirmation when the request is sent, and clean platoons usually go live right after review\."/);
  assert.equal(source.includes("HeHateMe reviews each listing"), false);
  assert.match(source, /free: "Yes, always\. Browsing platoons, listing yours, and earning badges are all free\. The Rally Point does not charge players or platoons\."/);
});
