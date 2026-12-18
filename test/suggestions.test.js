const { describe, test, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const fields = require("../lib/suggestion-fields");
const handler = require("../api/submit-suggestion");
const PAGES = require("../lib/site-pages");
const sitemap = require("../api/sitemap");

const root = path.join(__dirname, "..");
const originalFetch = global.fetch;
const originalError = console.error;

const SUGGEST_HOOK = "https://discord.com/api/webhooks/123456789012345678/suggestionTokenSecret";
const GENERAL_HOOK = "https://discord.com/api/webhooks/123456789012345678/generalTokenSecret";
const SUGGEST_URL = "https://www.hllrallypoint.com/suggestions.html";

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
      "x-forwarded-for": options.ip || "203.0.113.10"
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

describe("suggestion intake", { concurrency: false }, function () {
  beforeEach(function () {
    handler._resetForTests();
    delete process.env.DISCORD_SUGGESTIONS_WEBHOOK_URL;
    delete process.env.DISCORD_WEBHOOK_URL;
    console.error = function () {};
  });

  afterEach(function () {
    delete process.env.DISCORD_SUGGESTIONS_WEBHOOK_URL;
    delete process.env.DISCORD_WEBHOOK_URL;
    global.fetch = originalFetch;
    console.error = originalError;
  });

  test("validation rejects a short note, an unknown category, and oversized optional fields", function () {
    const empty = fields.validateSuggestion({});
    assert.equal(empty.ok, false);
    assert.match(empty.errors.category, /Choose a category/);
    assert.match(empty.errors.suggestion, /10–1500/);

    const short = fields.validateSuggestion(body({ suggestion: "Too short" }));
    assert.equal(short.ok, false);
    assert.ok(short.errors.suggestion);

    const exact = fields.validateSuggestion(body({ suggestion: "Add filters" }));
    assert.equal(exact.ok, true);
    assert.equal(exact.value.suggestion.length, 11);

    const long = fields.validateSuggestion(body({ suggestion: "A".repeat(1501) }));
    assert.equal(long.ok, false);

    const area = fields.validateSuggestion(body({ area: "A".repeat(81) }));
    assert.match(area.errors.area, /80/);

    const discord = fields.validateSuggestion(body({ discord: "A".repeat(41) }));
    assert.match(discord.errors.discord, /2–40/);
    assert.equal(fields.validateSuggestion(body({ discord: "x" })).ok, false);
    assert.equal(fields.validateSuggestion(body({ discord: "", area: "" })).ok, true);

    const collapsed = fields.validateSuggestion(body({ suggestion: "Add a tank\nfilter please" }));
    assert.equal(collapsed.ok, true);
    assert.equal(collapsed.value.suggestion, "Add a tank filter please");
  });

  test("the handler rejects invalid JSON and a bad category without calling Discord", async function () {
    process.env.DISCORD_SUGGESTIONS_WEBHOOK_URL = SUGGEST_HOOK;
    let calls = 0;
    global.fetch = async function () { calls += 1; return { ok: true, status: 204 }; };
    const badJson = await invoke({ body: "{", ip: "203.0.113.11" });
    const badFields = await invoke({
      body: body({ category: "Complaint", suggestion: "hi", discord: "A" }),
      ip: "203.0.113.12"
    });
    assert.equal(badJson.statusCode, 400);
    assert.equal(badFields.statusCode, 400);
    assert.match(badFields.payload.fields.category, /Choose a category/);
    assert.match(badFields.payload.fields.suggestion, /10–1500/);
    assert.match(badFields.payload.fields.discord, /leave it blank/);
    assert.equal(calls, 0);
  });

  test("a filled honeypot looks successful and does not call Discord", async function () {
    process.env.DISCORD_SUGGESTIONS_WEBHOOK_URL = SUGGEST_HOOK;
    let calls = 0;
    global.fetch = async function () { calls += 1; return { ok: true, status: 204 }; };
    const result = await invoke({
      body: body({ company: "https://spam.example" }),
      ip: "203.0.113.13"
    });
    assert.equal(result.statusCode, 200);
    assert.equal(result.payload.ok, true);
    assert.match(result.payload.message, /HeHateMe/);
    assert.equal(calls, 0);
  });

  test("the sixth suggestion from one address is rate limited", async function () {
    process.env.DISCORD_SUGGESTIONS_WEBHOOK_URL = SUGGEST_HOOK;
    global.fetch = async function () { return { ok: true, status: 204 }; };
    let last;
    for (let i = 0; i < 6; i += 1) {
      last = await invoke({
        body: body({ suggestion: "Add a tank filter number " + i + " please" }),
        ip: "203.0.113.14"
      });
    }
    assert.equal(last.statusCode, 429);
    assert.equal(last.payload.error, "rate_limited");
    assert.match(last.payload.message, /Too many submissions/);
  });

  test("the dedicated webhook is preferred and the embed hides secrets", async function () {
    process.env.DISCORD_SUGGESTIONS_WEBHOOK_URL = SUGGEST_HOOK;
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
        category: "Bug report",
        suggestion: "The mobile menu covers @everyone on the tank guide.",
        area: "Mobile menu",
        discord: "HeHateMe#9836"
      }),
      ip: "203.0.113.15"
    });
    assert.equal(result.statusCode, 200);
    assert.equal(captured.url, SUGGEST_HOOK);
    const embed = JSON.parse(captured.options.body).embeds[0];
    assert.equal(embed.title, "Suggestion: Bug report");
    assert.equal(embed.color, 0x4a5d23);
    assert.equal(embed.description, "The mobile menu covers @ everyone on the tank guide.");
    assert.equal(embed.fields.find(function (field) { return field.name === "Category"; }).value, "Bug report");
    assert.equal(embed.fields.find(function (field) { return field.name === "Page or area"; }).value, "Mobile menu");
    assert.equal(embed.fields.find(function (field) { return field.name === "Discord"; }).value, "HeHateMe#9836");
    assert.match(embed.footer.text, /HeHateMe#9836/);
    assert.equal(typeof embed.timestamp, "string");
    const packed = JSON.stringify(result.payload) + logs.join("\n");
    assert.equal(packed.includes(SUGGEST_HOOK), false);
    assert.equal(packed.includes("suggestionTokenSecret"), false);
    assert.equal(packed.includes(GENERAL_HOOK), false);
  });

  test("an empty optional area and Discord are labeled not given", async function () {
    process.env.DISCORD_SUGGESTIONS_WEBHOOK_URL = SUGGEST_HOOK;
    let embed = null;
    global.fetch = async function (url, options) {
      embed = JSON.parse(options.body).embeds[0];
      return { ok: true, status: 204 };
    };
    const result = await invoke({
      body: body({ area: "   ", discord: "" }),
      ip: "203.0.113.16"
    });
    assert.equal(result.statusCode, 200);
    assert.equal(embed.fields.find(function (field) { return field.name === "Page or area"; }).value, "Not given");
    assert.equal(embed.fields.find(function (field) { return field.name === "Discord"; }).value, "Not given");
  });

  test("the general submissions webhook is the fallback", async function () {
    process.env.DISCORD_WEBHOOK_URL = GENERAL_HOOK;
    let captured = null;
    global.fetch = async function (url, options) {
      captured = url;
      return { ok: true, status: 204 };
    };
    const posted = await invoke({ body: body(), ip: "203.0.113.17" });
    const opened = await invoke({ method: "GET", ip: "203.0.113.17" });
    assert.equal(posted.statusCode, 200);
    assert.equal(captured, GENERAL_HOOK);
    assert.equal(opened.statusCode, 200);
    assert.equal(opened.payload.open, true);
    assert.equal(JSON.stringify(opened.payload).includes("generalTokenSecret"), false);

    handler._resetForTests();
    process.env.DISCORD_SUGGESTIONS_WEBHOOK_URL = "https://example.com/hook";
    captured = null;
    const fallback = await invoke({
      body: body({ suggestion: "Please add a compass callout guide." }),
      ip: "203.0.113.18"
    });
    assert.equal(fallback.statusCode, 200);
    assert.equal(captured, GENERAL_HOOK);
  });

  test("missing and failed webhooks do not reveal the URL", async function () {
    const logs = [];
    console.error = function () { logs.push(Array.from(arguments).join(" ")); };
    global.fetch = async function () { throw new Error("should not send"); };
    const closed = await invoke({ method: "GET" });
    const post = await invoke({ body: body(), ip: "203.0.113.19" });
    assert.equal(closed.statusCode, 503);
    assert.equal(closed.payload.open, false);
    assert.equal(post.statusCode, 503);
    assert.match(closed.payload.message, /Sign-ups open soon/);
    const logged = logs.join("\n");
    assert.match(logged, /DISCORD_SUGGESTIONS_WEBHOOK_URL/);
    assert.match(logged, /DISCORD_WEBHOOK_URL/);
    assert.equal(logged.includes("discord.com/api/webhooks"), false);

    process.env.DISCORD_SUGGESTIONS_WEBHOOK_URL = SUGGEST_HOOK;
    global.fetch = async function () { return { ok: false, status: 500 }; };
    const failed = await invoke({
      body: body({ suggestion: "The directory filter resets on mobile." }),
      ip: "203.0.113.20"
    });
    assert.equal(failed.statusCode, 502);
    const packed = JSON.stringify(failed.payload) + logs.join("\n");
    assert.equal(packed.includes("suggestionTokenSecret"), false);
    assert.equal(packed.includes(SUGGEST_HOOK), false);
    assert.match(logs.join("\n"), /DISCORD_SUGGESTIONS_WEBHOOK_URL delivery failed/);
  });

  test("only POST and GET are allowed", async function () {
    process.env.DISCORD_WEBHOOK_URL = GENERAL_HOOK;
    const result = await invoke({ method: "PUT", body: body(), ip: "203.0.113.21" });
    assert.equal(result.statusCode, 405);
    assert.equal(result.headers.Allow, "GET, POST");
    assert.equal(result.headers["X-Content-Type-Options"], "nosniff");
    assert.equal(result.headers["Cache-Control"], "no-store");
  });
});

describe("suggestions page", function () {
  test("the form, footer, sitemap, and service worker include suggestions", function () {
    const pages = htmlPages();
    assert.ok(pages.includes("suggestions.html"));
    const html = read("suggestions.html");
    const description = html.match(/<meta name="description" content="([^"]+)"/)[1];
    assert.ok(description.length > 40 && description.length <= 160, description.length);
    assert.match(html, /id="suggestion-form"/);
    assert.match(html, /name="company"/);
    assert.match(html, /class="hp"/);
    assert.match(html, /Feature idea/);
    assert.match(html, /Platoon directory improvement/);
    assert.match(html, /New HLL guide request/);
    assert.match(html, /Bug report/);
    assert.match(html, /<option>Other<\/option>/);
    assert.match(html, /name="suggestion"/);
    assert.match(html, /maxlength="1500"/);
    assert.match(html, /Platoon directory, Tank guide, Mobile menu/);
    assert.match(html, /Optional — only if you want us to follow up; never shown publicly/);
    assert.match(html, /never shown publicly/);
    assert.match(html, /id="suggestion-banner"/);
    assert.match(html, /src="suggestions\.js"/);
    assert.match(html, /\/api\/submit-suggestion|suggestions\.js/);
    assert.match(read("suggestions.js"), /\/api\/submit-suggestion/);
    assert.match(read("suggestions.js"), /suggestion submitted/);
    assert.doesNotMatch(read("api/submit-suggestion.js"), /discord\.com\/api\/webhooks\/\d+/);
    assert.doesNotMatch(read("suggestions.html"), /discord\.com\/api\/webhooks\/\d+/);

    const header = headerNav(html);
    HEADER.forEach(function (label) {
      assert.match(header, new RegExp(">" + label + "</a>"));
    });
    assert.equal((header.match(/<a /g) || []).length, 6);
    assert.doesNotMatch(header, /suggestions\.html/);
    assert.doesNotMatch(header, /class="active"/);

    pages.forEach(function (name) {
      const footer = footerNav(read(name));
      assert.match(footer, /href="\/?suggestions\.html"[^>]*>Suggestions</, name);
      const nav = headerNav(read(name));
      assert.doesNotMatch(nav, /suggestions\.html/, name);
    });
    assert.match(footerNav(read("platoon.html")), /href="\/suggestions\.html"/);
    assert.match(footerNav(read("player.html")), /href="\/suggestions\.html"/);
    assert.match(footerNav(html), /href="suggestions\.html" class="active" aria-current="page">Suggestions</);

    assert.match(read("about.html"), /Got an idea to improve The Rally Point\? <a class="text-link" href="suggestions\.html">Send us a suggestion →<\/a>/);
    assert.match(read("privacy.html"), /The <a href="suggestions\.html">Suggestions<\/a> form is free/);
    assert.match(read("privacy.html"), /never shown publicly/);

    assert.ok(PAGES.some(function (page) { return page.loc === SUGGEST_URL; }));
    const urls = sitemap._urlsFor([]);
    assert.ok(urls.includes(SUGGEST_URL));
    assert.match(sitemap._xmlFor(urls), /<loc>https:\/\/www\.hllrallypoint\.com\/suggestions\.html<\/loc>/);

    const sw = read("sw.js");
    assert.match(sw, /rallypoint-v22/);
    assert.doesNotMatch(sw, /rallypoint-v21/);
    const precache = sw.slice(sw.indexOf("const urlsToCache"), sw.indexOf("];"));
    assert.match(precache, /\/suggestions\.html/);
    assert.match(precache, /\/suggestions\.js/);
    assert.match(precache, /\/lib\/suggestion-fields\.js/);
  });
});
