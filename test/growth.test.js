const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const slugApi = require("../lib/platoon-slug");
const render = require("../lib/platoon-render");
const fields = require("../lib/platoon-fields");
const discord = require("../lib/discord-invite");
const loadPlatoons = require("../lib/load-platoons");
const PAGES = require("../lib/site-pages");
const sitemap = require("../api/sitemap");
const platoonPage = require("../api/platoon-page");

const root = path.join(__dirname, "..");

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function htmlPages() {
  return fs.readdirSync(root).filter(function (name) { return name.endsWith(".html"); });
}

test("the directory stays empty and slugs stay stable", function () {
  const listed = loadPlatoons();
  assert.equal(listed.length, 0);
  assert.match(read("platoons.js"), /Example Rifles/);
  assert.equal(slugApi.slugify("Example Rifles!"), "example-rifles");
  assert.equal(slugApi.slugify("A & B"), "a-and-b");
  const entries = slugApi.indexPlatoons([
    { name: "Example Rifles", slug: "custom-slug" },
    { name: "Example Rifles" },
    { name: "!!!" }
  ]);
  assert.deepEqual(entries.map(function (entry) { return entry.slug; }), ["custom-slug", "example-rifles", "platoon"]);
  assert.equal(slugApi.findBySlug(entries.map(function (entry) { return entry.platoon; }), "Example-Rifles").slug, "example-rifles");
});

test("a platoon page renders escaped copy, a join link, and a badge", function () {
  const platoon = {
    name: 'Wolf <Pack>',
    discord: "https://discord.gg/WolfPack",
    logo: "https://cdn.example.com/mark.png",
    region: "EU",
    platform: "PC",
    playstyles: ["Milsim"],
    members: 40,
    pitch: "Night ops. New riflemen welcome.",
    sponsor: "Field & Flask"
  };
  const entry = slugApi.findBySlug([platoon], "wolf-pack");
  const model = render.modelFrom(entry, fields, discord);
  const html = render.renderBody(model);
  const page = platoonPage._pageFor([platoon], "wolf-pack", read("platoon.html")).html;
  assert.match(page, /<h1 id="platoon-heading">Wolf &lt;Pack&gt;<\/h1>/);
  assert.match(page, /<title>Wolf &lt;Pack&gt; \| Hell Let Loose Platoon<\/title>/);
  assert.doesNotMatch(html, /<script/i);
  assert.match(html, /href="https:\/\/discord\.gg\/WolfPack"/);
  assert.match(html, /Join Discord/);
  assert.match(html, /Get your Rally Point badge/);
  assert.match(html, /https:\/\/www\.hllrallypoint\.com\/platoons\/wolf-pack/);
  assert.match(html, /data-discord-code="WolfPack"/);
  assert.match(html, /presented by Field &amp; Flask/);
  assert.match(html, /src="https:\/\/cdn\.example\.com\/mark\.png"/);
  const meta = render.metaFor(model);
  assert.match(meta.title, /Wolf <Pack>/);
  assert.equal(meta.url, "https://www.hllrallypoint.com/platoons/wolf-pack");
  assert.equal(meta.robots, "index, follow");
});

test("the crawlable platoon route 404s while the directory is empty and renders a listing when one exists", function () {
  const template = read("platoon.html");
  const missing = platoonPage._pageFor([], "anyone", template);
  assert.equal(missing.status, 404);
  assert.match(missing.html, /Platoon not listed/);
  assert.match(missing.html, /Not on the board/);
  assert.match(missing.html, /content="noindex"/);
  assert.match(missing.html, /data-rendered="server"/);
  assert.doesNotMatch(missing.html, /Join Discord/);

  const found = platoonPage._pageFor([{
    name: "Local Preview Rifles",
    discord: "discord.gg/PreviewRifles",
    region: "NA",
    platform: "PC",
    playstyles: ["Casual"],
    members: 12,
    pitch: "Evening ops."
  }], "local-preview-rifles", template);
  assert.equal(found.status, 200);
  assert.match(found.html, /<title>Local Preview Rifles \| Hell Let Loose Platoon<\/title>/);
  assert.match(found.html, /rel="canonical" href="https:\/\/www\.hllrallypoint\.com\/platoons\/local-preview-rifles"/);
  assert.match(found.html, /content="index, follow"/);
  assert.match(found.html, /Join Discord/);
  assert.match(found.html, /Get your Rally Point badge/);
  assert.match(found.html, /Loading live Discord counts/);
  assert.match(found.html, /application\/ld\+json/);
  assert.match(found.html, /"@type":"Organization"/);
  assert.doesNotMatch(found.html, /<!--platoon-body-->/);
});

test("sitemap lists every public page and only real platoon urls", function () {
  const urls = sitemap._urlsFor([]);
  PAGES.forEach(function (page) {
    assert.ok(urls.includes(page.loc), page.loc);
  });
  assert.equal(urls.some(function (url) { return url.includes("/platoons/"); }), false);
  assert.equal(urls.includes("https://www.hllrallypoint.com/404.html"), false);
  assert.equal(urls.includes("https://www.hllrallypoint.com/offline.html"), false);
  assert.equal(urls.includes("https://www.hllrallypoint.com/platoon.html"), false);
  const withPlatoon = sitemap._urlsFor([{ name: "Example Rifles" }]);
  assert.ok(withPlatoon.includes("https://www.hllrallypoint.com/platoons/example-rifles"));
  const xml = sitemap._xmlFor(urls);
  assert.match(xml, /<loc>https:\/\/www\.hllrallypoint\.com\/<\/loc>/);
  assert.match(xml, /<loc>https:\/\/www\.hllrallypoint\.com\/sponsor\.html<\/loc>/);
  assert.match(xml, /<loc>https:\/\/www\.hllrallypoint\.com\/media-kit\.html<\/loc>/);
  assert.match(xml, /<loc>https:\/\/www\.hllrallypoint\.com\/hehateme\.html<\/loc>/);
  assert.equal(urls.length, PAGES.length);
  assert.equal(PAGES.length, 16);
  const robots = read("robots.txt");
  assert.match(robots, /Sitemap: https:\/\/www\.hllrallypoint\.com\/sitemap\.xml/);
  assert.match(robots, /DNS TXT/);
});

test("analytics is on every page and the service worker leaves insights alone", function () {
  const pages = htmlPages();
  assert.ok(pages.includes("sponsor.html"));
  assert.ok(pages.includes("platoon.html"));
  assert.ok(pages.includes("media-kit.html"));
  pages.forEach(function (name) {
    const html = read(name);
    assert.match(html, /window\.vaq = window\.vaq \|\| \[\]/, name);
    assert.match(html, /<script defer src="\/_vercel\/insights\/script\.js"><\/script>/, name);
    assert.match(html, /src="\/?analytics\.js"/, name);
    assert.match(html, /href="\/?sponsor\.html"(?: class="active"(?: aria-current="page")?)?>Sponsor</, name);
  });
  assert.match(read("signup.js"), /window\.va\("event", \{ name: "platoon signup submitted" \}\)/);
  assert.match(read("partners-page.js"), /window\.va\("event", \{ name: "partner inquiry submitted" \}\)/);
  assert.match(read("videos.js"), /name: "video played"/);
  assert.match(read("analytics.js"), /track\("Discord Join clicked"/);
  assert.match(read("analytics.js"), /track\("sponsor\/partner link clicked"/);
  assert.match(read("partners-page.js"), /data-partner-link/);
  const sw = read("sw.js");
  assert.match(sw, /rallypoint-v18/);
  assert.match(sw, /pathname\.startsWith\('\/_vercel\/'\)/);
  const precache = sw.slice(sw.indexOf("const urlsToCache"), sw.indexOf("];"));
  assert.doesNotMatch(precache, /_vercel/);
});

test("the sponsor kit uses real sources and does not invent visitors", function () {
  ["sponsor.html", "media-kit.html"].forEach(function (name) {
    const html = read(name);
    assert.match(html, /Monthly visitors: available on request/);
    assert.doesNotMatch(html, /Monthly visitors:\s*[0-9]/i);
    assert.match(html, /Contact us for rates/);
    assert.match(html, /Meat Shield leaderboard presented by/);
    assert.match(html, /Coming soon/);
    assert.match(html, /Featured Platoon of the Week presented by/);
    assert.match(html, /Homepage banner/);
    assert.match(html, /Videos shout-out/);
    assert.match(html, /Partner logo wall/);
    assert.match(html, /Discord announcement shout-out/);
    assert.match(html, /id="stat-platoons"/);
    assert.match(html, /id="stat-videos"/);
    assert.match(html, /id="stat-discord-members"/);
    assert.match(html, /\/api\/discord-stats|audience\.js/);
  });
  const sponsor = read("sponsor.html");
  assert.match(sponsor, /partners\.html#contact/);
  assert.match(sponsor, /partners\.html#founding-partner/);
  assert.match(sponsor, /Hell Let Loose players/);
  assert.match(sponsor, /media-kit\.html/);
  assert.match(read("partners.html"), /href="sponsor\.html"/);
  assert.match(read("index.html"), /google-site-verification" content="QJqSp8S0Hedd3AGERfsPe7Z9ewYwaqTA9mX49iHe_0k"/);
  assert.match(read("index.html"), /"@type": "WebSite"/);
  assert.match(read("index.html"), /"@type": "Organization"/);
  assert.match(read("platoons.html"), /"@type":"ItemList"/);
  const pages = htmlPages().filter(function (name) {
    return name !== "404.html" && name !== "offline.html" && name !== "platoon.html";
  });
  const titles = new Set();
  pages.forEach(function (name) {
    const html = read(name);
    const title = html.match(/<title>([^<]+)<\/title>/)[1];
    const description = html.match(/<meta name="description" content="([^"]+)"/)[1];
    assert.ok(title.length > 10, name);
    assert.ok(description.length > 40 && description.length <= 160, name + " " + description.length);
    assert.ok(!titles.has(title), title);
    titles.add(title);
    assert.match(html, /rel="canonical" href="https:\/\/www\.hllrallypoint\.com\//, name);
    assert.match(html, /property="og:title"/, name);
    assert.match(html, /property="og:description"/, name);
    assert.match(html, /property="og:image"/, name);
  });
});
