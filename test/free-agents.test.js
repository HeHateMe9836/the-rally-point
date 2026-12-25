const { describe, test, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const fields = require("../lib/free-agent-fields");
const platoonFields = require("../lib/platoon-fields");
const handler = require("../api/submit-free-agent");
const PAGES = require("../lib/site-pages");
const sitemap = require("../api/sitemap");

const root = path.join(__dirname, "..");
const originalFetch = global.fetch;
const originalError = console.error;

const FREE_HOOK = "https://discord.com/api/webhooks/123456789012345678/freeAgentTokenSecret";
const GENERAL_HOOK = "https://discord.com/api/webhooks/123456789012345678/generalTokenSecret";
const FREE_URL = "https://www.hllrallypoint.com/free-agents.html";

const HEADER = ["Home", "Platoons", "List Platoon", "Videos", "Sponsor", "Support"];

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function htmlPages() {
  return fs.readdirSync(root).filter(function (name) { return name.endsWith(".html"); });
}

function footerNav(html) {
  const from = html.indexOf('class="footer-nav"');
  const to = html.indexOf("</nav>", from);
  return html.slice(from, to);
}

function headerNav(html) {
  const from = html.indexOf('id="site-nav"');
  const to = html.indexOf("</ul>", from);
  return html.slice(from, to);
}

function invoke(options) {
  const req = {
    method: options.method || "POST",
    body: options.body,
    headers: Object.assign({
      "content-type": "application/json",
      "x-forwarded-for": options.ip || "203.0.113.40"
    }, options.headers || {}),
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
    return { statusCode: statusCode, payload: payload, headers: res.headers };
  });
}

function body(overrides) {
  return fields.sample(overrides);
}

describe("free agent intake", { concurrency: false }, function () {
  beforeEach(function () {
    handler._resetForTests();
    delete process.env.DISCORD_FREE_AGENTS_WEBHOOK_URL;
    delete process.env.DISCORD_WEBHOOK_URL;
    console.error = function () {};
  });

  afterEach(function () {
    delete process.env.DISCORD_FREE_AGENTS_WEBHOOK_URL;
    delete process.env.DISCORD_WEBHOOK_URL;
    global.fetch = originalFetch;
    console.error = originalError;
  });

  test("validation reuses directory regions, platforms, and playstyles", function () {
    assert.deepEqual(fields.REGIONS, platoonFields.REGIONS);
    assert.deepEqual(fields.PLATFORMS, platoonFields.PLATFORMS);
    assert.deepEqual(fields.PLAYSTYLES, platoonFields.PLAYSTYLES);
    assert.deepEqual(fields.ROLES, ["Infantry", "Squad Leader", "Armor", "Recon", "Commander", "Any"]);
  });

  test("a T17-only post and a Discord-only post both validate", function () {
    const t17 = fields.validateFreeAgent(body({ tag: "HeHateMe#9836", discord: "" }));
    assert.equal(t17.ok, true);
    assert.equal(t17.value.tag, "HeHateMe#9836");
    assert.equal(t17.value.discord, "");

    const discordOnly = fields.validateFreeAgent(body({ tag: "", discord: "SoloRifle" }));
    assert.equal(discordOnly.ok, true);
    assert.equal(discordOnly.value.tag, "");
    assert.equal(discordOnly.value.discord, "SoloRifle");

    const both = fields.validateFreeAgent(body({ tag: "ConsoleTag", discord: "HeHateMe#9836" }));
    assert.equal(both.ok, true);
  });

  test("missing both contacts is rejected, as are short notes and empty playstyles", function () {
    const empty = fields.validateFreeAgent({});
    assert.equal(empty.ok, false);
    assert.match(empty.errors.tag, /T17 ID|Gamertag|Discord username/);
    assert.match(empty.errors.discord, /Discord username|T17 ID|Gamertag/);
    assert.match(empty.errors.region, /Choose a region/);
    assert.match(empty.errors.platform, /Choose a platform/);
    assert.match(empty.errors.playstyles, /playstyle/);
    assert.match(empty.errors.note, /10–600/);

    const neither = fields.validateFreeAgent(body({ tag: "  ", discord: "" }));
    assert.equal(neither.ok, false);
    assert.ok(neither.errors.tag);
    assert.ok(neither.errors.discord);

    const shortNote = fields.validateFreeAgent(body({ note: "Too short" }));
    assert.equal(shortNote.ok, false);
    assert.ok(shortNote.errors.note);

    const exact = fields.validateFreeAgent(body({ note: "Evenings ET" }));
    assert.equal(exact.ok, true);
    assert.equal(exact.value.note.length, 11);

    const long = fields.validateFreeAgent(body({ note: "A".repeat(601) }));
    assert.equal(long.ok, false);

    const noStyle = fields.validateFreeAgent(body({ playstyles: [] }));
    assert.equal(noStyle.ok, false);
    assert.ok(noStyle.errors.playstyles);

    const badRegion = fields.validateFreeAgent(body({ region: "LATAM" }));
    assert.equal(badRegion.ok, false);

    const badPlatform = fields.validateFreeAgent(body({ platform: "Console" }));
    assert.equal(badPlatform.ok, false);

    const badMic = fields.validateFreeAgent(body({ mic: "Maybe" }));
    assert.match(badMic.errors.mic, /Yes or No/);
    assert.equal(fields.validateFreeAgent(body({ mic: "", roles: [] })).ok, true);

    const shortTag = fields.validateFreeAgent(body({ tag: "x", discord: "" }));
    assert.equal(shortTag.ok, false);
    assert.match(shortTag.errors.tag, /2–40/);

    const longDiscord = fields.validateFreeAgent(body({ tag: "", discord: "A".repeat(41) }));
    assert.match(longDiscord.errors.discord, /2–40/);

    const collapsed = fields.validateFreeAgent(body({ note: "Evenings\nEastern time" }));
    assert.equal(collapsed.ok, true);
    assert.equal(collapsed.value.note, "Evenings Eastern time");
  });

  test("the handler rejects invalid JSON and missing contacts without calling Discord", async function () {
    process.env.DISCORD_FREE_AGENTS_WEBHOOK_URL = FREE_HOOK;
    let calls = 0;
    global.fetch = async function () { calls += 1; return { ok: true, status: 204 }; };
    const badJson = await invoke({ body: "{", ip: "203.0.113.41" });
    const missing = await invoke({
      body: body({ tag: "", discord: "", note: "hi", playstyles: [] }),
      ip: "203.0.113.42"
    });
    assert.equal(badJson.statusCode, 400);
    assert.equal(missing.statusCode, 400);
    assert.match(missing.payload.fields.tag, /Discord username/);
    assert.match(missing.payload.fields.note, /10–600/);
    assert.equal(calls, 0);
  });

  test("a T17-only submission posts without a Discord username", async function () {
    process.env.DISCORD_FREE_AGENTS_WEBHOOK_URL = FREE_HOOK;
    let embed = null;
    global.fetch = async function (url, options) {
      embed = JSON.parse(options.body).embeds[0];
      return { ok: true, status: 204 };
    };
    const result = await invoke({
      body: body({ tag: "HeHateMe#9836", discord: "", roles: [], mic: "" }),
      ip: "203.0.113.43"
    });
    assert.equal(result.statusCode, 200);
    assert.equal(result.payload.ok, true);
    assert.equal(embed.title, "Free Agent: HeHateMe#9836");
    assert.equal(embed.fields.find(function (field) { return field.name === "In-game name / T17 ID or Gamertag"; }).value, "HeHateMe#9836");
    assert.equal(embed.fields.find(function (field) { return field.name === "Discord"; }).value, "Not given");
    assert.equal(embed.fields.find(function (field) { return field.name === "Preferred roles"; }).value, "Not given");
    assert.equal(embed.fields.find(function (field) { return field.name === "Mic"; }).value, "Not given");
  });

  test("a Discord-only submission posts without a T17 ID", async function () {
    process.env.DISCORD_FREE_AGENTS_WEBHOOK_URL = FREE_HOOK;
    let embed = null;
    global.fetch = async function (url, options) {
      embed = JSON.parse(options.body).embeds[0];
      return { ok: true, status: 204 };
    };
    const result = await invoke({
      body: body({ tag: "", discord: "SoloRifle", note: "Weeknights Pacific, looking for a casual squad." }),
      ip: "203.0.113.44"
    });
    assert.equal(result.statusCode, 200);
    assert.equal(embed.title, "Free Agent: SoloRifle");
    assert.equal(embed.fields.find(function (field) { return field.name === "In-game name / T17 ID or Gamertag"; }).value, "Not given");
    assert.equal(embed.fields.find(function (field) { return field.name === "Discord"; }).value, "SoloRifle");
  });

  test("a filled honeypot looks successful and does not call Discord", async function () {
    process.env.DISCORD_FREE_AGENTS_WEBHOOK_URL = FREE_HOOK;
    let calls = 0;
    global.fetch = async function () { calls += 1; return { ok: true, status: 204 }; };
    const result = await invoke({
      body: body({ company: "https://spam.example" }),
      ip: "203.0.113.45"
    });
    assert.equal(result.statusCode, 200);
    assert.equal(result.payload.ok, true);
    assert.match(result.payload.message, /Recruiters/);
    assert.equal(calls, 0);
  });

  test("the sixth free-agent post from one address is rate limited", async function () {
    process.env.DISCORD_FREE_AGENTS_WEBHOOK_URL = FREE_HOOK;
    global.fetch = async function () { return { ok: true, status: 204 }; };
    let last;
    for (let i = 0; i < 6; i += 1) {
      last = await invoke({
        body: body({ note: "Evenings Eastern looking for a squad number " + i }),
        ip: "203.0.113.46"
      });
    }
    assert.equal(last.statusCode, 429);
    assert.equal(last.payload.error, "rate_limited");
    assert.match(last.payload.message, /Too many submissions/);
  });

  test("the dedicated webhook is preferred and the embed hides secrets", async function () {
    process.env.DISCORD_FREE_AGENTS_WEBHOOK_URL = FREE_HOOK;
    process.env.DISCORD_WEBHOOK_URL = GENERAL_HOOK;
    let captured = null;
    const logs = [];
    console.error = function () { logs.push(Array.from(arguments).join(" ")); };
    global.fetch = async function (url, options) {
      captured = { url: url, options: options };
      return { ok: true, status: 204 };
    };
    const result = await invoke({
      body: body({
        tag: "HeHateMe#9836",
        discord: "HeHateMe#9836",
        region: "EU",
        platform: "Crossplay",
        playstyles: ["Casual", "Training/New Player Friendly"],
        roles: ["Infantry", "Squad Leader"],
        mic: "Yes",
        note: "Evenings CET. Happy to help new players. Please do not ping @everyone."
      }),
      ip: "203.0.113.47"
    });
    assert.equal(result.statusCode, 200);
    assert.equal(captured.url, FREE_HOOK);
    const embed = JSON.parse(captured.options.body).embeds[0];
    assert.equal(embed.title, "Free Agent: HeHateMe#9836");
    assert.equal(embed.color, 0x4a5d23);
    assert.equal(embed.description, "Evenings CET. Happy to help new players. Please do not ping @ everyone.");
    assert.equal(embed.fields.find(function (field) { return field.name === "Region"; }).value, "🇪🇺 Europe");
    assert.equal(embed.fields.find(function (field) { return field.name === "Platform"; }).value, "Crossplay");
    assert.equal(embed.fields.find(function (field) { return field.name === "Playstyle"; }).value, "Casual, Training/New Player Friendly");
    assert.equal(embed.fields.find(function (field) { return field.name === "Preferred roles"; }).value, "Infantry, Squad Leader");
    assert.equal(embed.fields.find(function (field) { return field.name === "Mic"; }).value, "Yes");
    assert.match(embed.footer.text, /looking for a platoon/);
    assert.equal(typeof embed.timestamp, "string");
    const packed = JSON.stringify(result.payload) + logs.join("\n");
    assert.equal(packed.includes(FREE_HOOK), false);
    assert.equal(packed.includes("freeAgentTokenSecret"), false);
    assert.equal(packed.includes(GENERAL_HOOK), false);
  });

  test("the general submissions webhook is the fallback", async function () {
    process.env.DISCORD_WEBHOOK_URL = GENERAL_HOOK;
    let captured = null;
    global.fetch = async function (url, options) {
      captured = url;
      return { ok: true, status: 204 };
    };
    const posted = await invoke({ body: body(), ip: "203.0.113.48" });
    const opened = await invoke({ method: "GET", ip: "203.0.113.48" });
    assert.equal(posted.statusCode, 200);
    assert.equal(captured, GENERAL_HOOK);
    assert.equal(opened.statusCode, 200);
    assert.equal(opened.payload.open, true);
    assert.equal(JSON.stringify(opened.payload).includes("generalTokenSecret"), false);

    handler._resetForTests();
    process.env.DISCORD_FREE_AGENTS_WEBHOOK_URL = "https://example.com/hook";
    captured = null;
    const fallback = await invoke({
      body: body({ note: "Weekend mornings Central, Xbox player looking for armor." }),
      ip: "203.0.113.49"
    });
    assert.equal(fallback.statusCode, 200);
    assert.equal(captured, GENERAL_HOOK);
  });

  test("missing and failed webhooks do not reveal the URL", async function () {
    const logs = [];
    console.error = function () { logs.push(Array.from(arguments).join(" ")); };
    global.fetch = async function () { throw new Error("should not send"); };
    const closed = await invoke({ method: "GET" });
    const post = await invoke({ body: body(), ip: "203.0.113.50" });
    assert.equal(closed.statusCode, 503);
    assert.equal(closed.payload.open, false);
    assert.equal(post.statusCode, 503);
    assert.match(closed.payload.message, /Sign-ups open soon/);
    const logged = logs.join("\n");
    assert.match(logged, /DISCORD_FREE_AGENTS_WEBHOOK_URL/);
    assert.match(logged, /DISCORD_WEBHOOK_URL/);
    assert.equal(logged.includes("discord.com/api/webhooks"), false);

    process.env.DISCORD_FREE_AGENTS_WEBHOOK_URL = FREE_HOOK;
    global.fetch = async function () { return { ok: false, status: 500 }; };
    const failed = await invoke({
      body: body({ note: "Late nights Mountain, recon preferred." }),
      ip: "203.0.113.51"
    });
    assert.equal(failed.statusCode, 502);
    const packed = JSON.stringify(failed.payload) + logs.join("\n");
    assert.equal(packed.includes("freeAgentTokenSecret"), false);
    assert.equal(packed.includes(FREE_HOOK), false);
    assert.match(logs.join("\n"), /DISCORD_FREE_AGENTS_WEBHOOK_URL delivery failed/);
  });

  test("only POST and GET are allowed", async function () {
    process.env.DISCORD_WEBHOOK_URL = GENERAL_HOOK;
    const result = await invoke({ method: "PUT", body: body(), ip: "203.0.113.52" });
    assert.equal(result.statusCode, 405);
    assert.equal(result.headers.Allow, "GET, POST");
    assert.equal(result.headers["X-Content-Type-Options"], "nosniff");
    assert.equal(result.headers["Cache-Control"], "no-store");
  });
});

describe("free agents page", function () {
  test("the form, footer, CTA, sitemap, and service worker include free agents", function () {
    const pages = htmlPages();
    assert.ok(pages.includes("free-agents.html"));
    const html = read("free-agents.html");
    const description = html.match(/<meta name="description" content="([^"]+)"/)[1];
    assert.ok(description.length > 40 && description.length <= 160, description.length);
    assert.match(html, /id="free-agent-form"/);
    assert.match(html, /name="company"/);
    assert.match(html, /class="hp"/);
    assert.match(html, /A Discord account is not required/);
    assert.match(html, /Players without Discord are welcome/);
    assert.match(html, /In-game name \/ T17 ID or Console Gamertag/);
    assert.match(html, /optional — skip this if you do not use Discord/);
    assert.match(html, /name="tag"/);
    assert.match(html, /name="discord"/);
    assert.match(html, /name="region"/);
    assert.match(html, /name="platform"/);
    assert.match(html, /name="playstyles"/);
    assert.match(html, /Competitive/);
    assert.match(html, /Casual/);
    assert.match(html, /Milsim/);
    assert.match(html, /Training\/New Player Friendly/);
    assert.match(html, /name="roles"/);
    assert.match(html, /Infantry/);
    assert.match(html, /Squad Leader/);
    assert.match(html, /Armor/);
    assert.match(html, /Recon/);
    assert.match(html, /Commander/);
    assert.match(html, />Any</);
    assert.match(html, /name="mic"/);
    assert.match(html, /name="note"/);
    assert.match(html, /maxlength="600"/);
    assert.match(html, /never sold or used for spam/);
    assert.match(html, /platoon recruiters in The Rally Point Discord/);
    assert.match(html, /id="free-agent-banner"/);
    assert.match(html, /src="free-agents\.js"/);
    assert.match(html, /src="lib\/free-agent-fields\.js"/);
    assert.match(html, /src="lib\/platoon-fields\.js"/);
    assert.match(read("free-agents.js"), /\/api\/submit-free-agent/);
    assert.match(read("free-agents.js"), /free agent submitted/);
    assert.match(read("free-agents.js"), /scrollIntoView/);
    assert.match(html, /<p class="lede">Browse the <a class="text-link" href="platoons.html">platoon directory<\/a>/);
    assert.doesNotMatch(read("api/submit-free-agent.js"), /discord\.com\/api\/webhooks\/\d+/);
    assert.doesNotMatch(read("free-agents.html"), /discord\.com\/api\/webhooks\/\d+/);

    const header = headerNav(html);
    HEADER.forEach(function (label) {
      assert.match(header, new RegExp(">" + label + "</a>"));
    });
    assert.equal((header.match(/<a /g) || []).length, 6);
    assert.doesNotMatch(header, /free-agents\.html/);
    assert.doesNotMatch(header, /class="active"/);

    pages.forEach(function (name) {
      const footer = footerNav(read(name));
      assert.match(footer, /href="\/?free-agents\.html"[^>]*>Free Agents</, name);
      const nav = headerNav(read(name));
      assert.doesNotMatch(nav, /free-agents\.html/, name);
      assert.equal((nav.match(/<a /g) || []).length, 6, name);
    });
    assert.match(footerNav(read("platoon.html")), /href="\/free-agents\.html"/);
    assert.match(footerNav(read("player.html")), /href="\/free-agents\.html"/);
    assert.match(footerNav(html), /href="free-agents\.html" class="active" aria-current="page">Free Agents</);

    assert.match(read("platoons.html"), /Not sure which platoon to pick, or don't use Discord\?/);
    assert.match(read("platoons.html"), /href="free-agents\.html">Post as a Free Agent<\/a>/);
    assert.match(read("privacy.html"), /The <a href="free-agents\.html">Free Agent<\/a> form is free/);
    assert.match(read("privacy.html"), /never sold or used for spam/);
    assert.match(read("privacy.html"), /with or without a Discord account/);

    assert.ok(PAGES.some(function (page) { return page.loc === FREE_URL; }));
    const urls = sitemap._urlsFor([]);
    assert.ok(urls.includes(FREE_URL));
    assert.match(sitemap._xmlFor(urls), /<loc>https:\/\/www\.hllrallypoint\.com\/free-agents\.html<\/loc>/);

    const sw = read("sw.js");
    assert.match(sw, /rallypoint-v30/);
    assert.doesNotMatch(sw, /rallypoint-v25/);
    const precache = sw.slice(sw.indexOf("const urlsToCache"), sw.indexOf("];"));
    assert.match(precache, /\/free-agents\.html/);
    assert.match(precache, /\/free-agents\.js/);
    assert.match(precache, /\/lib\/free-agent-fields\.js/);
  });
});
