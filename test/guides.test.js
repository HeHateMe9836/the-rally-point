const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const PAGES = require("../lib/site-pages");
const sitemap = require("../api/sitemap");

const root = path.join(__dirname, "..");

const GUIDES = [
  {
    file: "guides.html",
    title: "Hell Let Loose Guides | The Rally Point",
    description: "Free Hell Let Loose guides for squad leaders, tank crews, and players choosing a platoon. Practical HLL notes, no paywall.",
    canonical: "https://www.hllrallypoint.com/guides.html",
    type: "CollectionPage"
  },
  {
    file: "guide-squad-leader.html",
    title: "Hell Let Loose Squad Leader Guide | The Rally Point",
    description: "Hell Let Loose squad leader basics: outposts versus garrisons, the 200m spacing rule, 50- and 100-supply builds, and calm comms.",
    canonical: "https://www.hllrallypoint.com/guide-squad-leader.html",
    type: "Article"
  },
  {
    file: "guide-tank-crew.html",
    title: "Hell Let Loose Tank Crew Basics | The Rally Point",
    description: "Hell Let Loose tank crew basics: commander, gunner, and driver seats, manual gears, hull angling, and compass callouts.",
    canonical: "https://www.hllrallypoint.com/guide-tank-crew.html",
    type: "Article"
  },
  {
    file: "guide-find-platoon.html",
    title: "How to Find a Hell Let Loose Platoon | The Rally Point",
    description: "How to find a Hell Let Loose platoon on PC, PS5, or Xbox. Match region, playstyle, and mic expectations, then join free.",
    canonical: "https://www.hllrallypoint.com/guide-find-platoon.html",
    type: "Article"
  }
];

const HEADER_LINKS = [
  ["index.html", "Home"],
  ["platoons.html", "Platoons"],
  ["signup.html", "List Platoon"],
  ["videos.html", "Videos"],
  ["sponsor.html", "Sponsor"],
  ["support.html", "Support"]
];

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function htmlPages() {
  return fs.readdirSync(root).filter(function (name) { return name.endsWith(".html"); });
}

function block(html, start, end) {
  const from = html.indexOf(start);
  assert.notEqual(from, -1, start);
  const to = html.indexOf(end, from);
  assert.notEqual(to, -1, end);
  return html.slice(from, to);
}

function jsonLd(html) {
  const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(match, "json-ld");
  return JSON.parse(match[1]);
}

test("guide pages use the shared header, footer Guides link, and article metadata", function () {
  const sharedNav = block(read("rules.html"), '<ul id="site-nav">', "</ul>").replace(/ class="active"/g, "");
  GUIDES.forEach(function (guide) {
    assert.equal(fs.existsSync(path.join(root, guide.file)), true, guide.file);
    const html = read(guide.file);
    assert.match(html, new RegExp("<title>" + guide.title.replace(/[|]/g, "\\|") + "</title>"));
    assert.match(html, new RegExp('<meta name="description" content="' + guide.description.replace(/[|]/g, "\\|") + '">'));
    assert.ok(guide.description.length > 40 && guide.description.length <= 160, guide.file + " " + guide.description.length);
    assert.match(html, new RegExp('<link rel="canonical" href="' + guide.canonical + '">'));
    assert.match(html, new RegExp('<meta property="og:url" content="' + guide.canonical + '">'));
    assert.match(html, /property="og:title"/);
    assert.match(html, /property="og:description"/);
    assert.match(html, /property="og:image"/);
    assert.match(html, /window\.vaq = window\.vaq \|\| \[\]/);
    assert.match(html, /<script defer src="\/_vercel\/insights\/script\.js"><\/script>/);
    assert.match(html, /src="analytics\.js"/);
    assert.match(html, /src="rally-bot\.js"/);
    assert.match(html, /rel="manifest" href="\/manifest\.json"/);
    assert.match(html, /serviceWorker\.register\("\/sw\.js"\)/);
    const nav = block(html, '<ul id="site-nav">', "</ul>");
    assert.equal(nav, sharedNav, guide.file);
    HEADER_LINKS.forEach(function (pair) {
      assert.match(nav, new RegExp('href="' + pair[0] + '">' + pair[1] + "</a>"));
    });
    assert.equal((nav.match(/<a /g) || []).length >= 6, true, guide.file);
    assert.doesNotMatch(nav, /guides\.html/);
    assert.doesNotMatch(nav, />Guides</);
    const footer = block(html, '<nav class="footer-nav"', "</nav>");
    assert.match(footer, /href="guides\.html"[^>]*>Guides</);
    const data = jsonLd(html);
    assert.equal(data["@type"], guide.type);
    assert.equal(data.url, guide.canonical);
    assert.equal(data.description, guide.description);
    assert.equal(data.isAccessibleForFree, true);
    assert.doesNotMatch(html, /Example Rifles/);
    assert.doesNotMatch(html, /\d[\d,]{3,}\s+(players|platoons|members|visitors)/i);
  });
});

test("the hub links the three guides and the directory, and the articles teach real rules", function () {
  const hub = read("guides.html");
  assert.match(hub, /href="guide-squad-leader\.html"/);
  assert.match(hub, /href="guide-tank-crew\.html"/);
  assert.match(hub, /href="guide-find-platoon\.html"/);
  assert.match(hub, /href="platoons\.html"/);
  assert.match(hub, /href="signup\.html"/);
  assert.equal(jsonLd(hub)["@type"], "CollectionPage");
  assert.equal(jsonLd(hub).hasPart.length, 3);

  const squad = read("guide-squad-leader.html");
  assert.match(squad, /200 meters/);
  assert.match(squad, /50 supplies/);
  assert.match(squad, /100 supplies/);
  assert.match(squad, /outpost/i);
  assert.match(squad, /garrison/i);
  assert.equal(jsonLd(squad)["@type"], "Article");

  const tank = read("guide-tank-crew.html");
  assert.match(tank, /Tank commander/);
  assert.match(tank, /Gunner/);
  assert.match(tank, /Driver/);
  assert.match(tank, /satchel/i);
  assert.match(tank, /bearing/i);
  assert.equal(jsonLd(tank)["@type"], "Article");

  const find = read("guide-find-platoon.html");
  assert.match(find, /href="platoons\.html"/);
  assert.match(find, /href="signup\.html"/);
  assert.match(find, /https:\/\/discord\.gg\/xus3jbVfuY/);
  assert.match(find, /PlayStation 5/);
  assert.match(find, /Xbox/);
  assert.match(find, /Casual/);
  assert.match(find, /Milsim/);
  assert.match(find, /Competitive/);
  assert.equal(jsonLd(find)["@type"], "Article");

  assert.match(read("index.html"), /href="guides\.html"/);
  assert.match(read("platoons.html"), /href="guides\.html"/);
  assert.match(read("platoons.html"), /href="guide-find-platoon\.html"/);
});

test("every page footer links Guides, and the sitemap and service worker include the hub", function () {
  htmlPages().forEach(function (name) {
    const footer = block(read(name), '<nav class="footer-nav"', "</nav>");
    assert.match(footer, /href="\/?guides\.html"[^>]*>Guides</, name);
    const nav = block(read(name), '<ul id="site-nav">', "</ul>");
    assert.doesNotMatch(nav, /guides\.html/, name);
  });

  const urls = sitemap._urlsFor([]);
  GUIDES.forEach(function (guide) {
    assert.ok(urls.includes(guide.canonical), guide.canonical);
    assert.ok(PAGES.some(function (page) { return page.loc === guide.canonical; }), guide.canonical);
  });
  const xml = sitemap._xmlFor(urls);
  GUIDES.forEach(function (guide) {
    assert.match(xml, new RegExp("<loc>" + guide.canonical.replace(/[.]/g, "\\.") + "</loc>"));
  });

  const sw = read("sw.js");
  assert.match(sw, /rallypoint-v22/);
  assert.doesNotMatch(sw, /rallypoint-v21/);
  assert.doesNotMatch(sw, /rallypoint-v1[0-8]/);
  const precache = sw.slice(sw.indexOf("const urlsToCache"), sw.indexOf("];"));
  assert.match(precache, /\/guides\.html/);
});
