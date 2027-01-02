const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const loadPlatoons = require("../lib/load-platoons");
const slugApi = require("../lib/platoon-slug");
const fields = require("../lib/platoon-fields");
const ribbon = require("../js/platoon-ribbon");

const root = path.join(__dirname, "..");

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function sliceBetween(html, start, end, label) {
  const from = html.indexOf(start);
  assert.ok(from !== -1, label + " missing " + start);
  const to = html.indexOf(end, from + start.length);
  assert.ok(to !== -1, label + " missing " + end);
  return html.slice(from, to);
}

function navLabels(html, name) {
  const header = sliceBetween(html, 'id="site-nav"', "</ul>", name);
  return Array.from(header.matchAll(/<a href="[^"]+"[^>]*>([^<]+)<\/a>/g)).map(function (match) {
    return match[1];
  });
}

test("the ribbon reads live platoons.js and puts the featured unit first", function () {
  const listed = loadPlatoons();
  const entries = ribbon.ribbonEntries(listed, slugApi, fields);
  assert.equal(entries.length, listed.length);
  assert.equal(entries[0].featured, true);
  assert.equal(entries[0].name, "2nd Ranger Battalion");
  assert.equal(entries[0].slug, "2nd-ranger-battalion");
  assert.equal(entries[0].href, "/platoons/2nd-ranger-battalion");
  assert.equal(entries[0].discord, "https://discord.gg/Hm5gUzfQ3");
  entries.slice(1).forEach(function (entry) {
    assert.equal(entry.featured, false, entry.name);
  });
  assert.deepEqual(entries.slice(1).map(function (entry) { return entry.name; }), [
    "Marine Combat Reconnaissance",
    "Hellbound Battalion",
    "6th Armoured Division",
    "THE 504TH DEVILS",
    "Bad Company",
    "The 437 Husky Squadron"
  ]);

  const html = ribbon.renderRibbon(entries);
  assert.match(html, /class="platoon-ribbon-star"/);
  assert.match(html, /Platoon of the Week/);
  assert.match(html, /href="\/platoons\/2nd-ranger-battalion"/);
  assert.match(html, />2nd Ranger Battalion</);
  assert.match(html, /href="https:\/\/discord\.gg\/Hm5gUzfQ3"/);
  assert.match(html, /href="\/platoons\/marine-combat-reconnaissance"/);
  assert.match(html, /href="\/platoons\/hellbound-battalion"/);
  assert.match(html, /href="\/platoons\/6th-armoured-division"/);
  assert.match(html, /href="\/platoons\/the-504th-devils"/);
  assert.match(html, /href="\/platoons\/bad-company"/);
  assert.match(html, /href="\/platoons\/the-437-husky-squadron"/);
  assert.match(html, /target="_blank" rel="noopener noreferrer"/);
  assert.match(html, /aria-hidden="true">·</);
  assert.equal((html.match(/<ul class="platoon-ribbon-track"/g) || []).length, 2);
  assert.match(html, /<ul class="platoon-ribbon-track" aria-hidden="true"/);
  assert.equal((html.match(/2nd Ranger Battalion/g) || []).length, 2);
  assert.match(html, /Active platoons/);
  assert.doesNotMatch(html, /<script/i);
});

test("the ribbon escapes names and drops unsafe Discord invites", function () {
  const dirty = [
    {
      name: '<script>alert(1)</script> & "Rifles"',
      discord: "https://discord.gg/safeinvite",
      featured: true
    },
    {
      name: "Bad Invite Platoon",
      discord: "javascript:alert(1)"
    },
    {
      name: "Http Invite Platoon",
      discord: "http://example.com/not-discord"
    },
    {
      name: "Offsite Platoon",
      discord: "https://example.com/invite/nope"
    },
    {
      name: "Discord App Invite",
      discord: "https://discord.com/invite/GoodCode"
    },
    {
      name: "   ",
      discord: "https://discord.gg/blankname"
    }
  ];
  const entries = ribbon.ribbonEntries(dirty, slugApi, fields);
  assert.equal(entries.length, 2);
  assert.equal(entries[0].name, '<script>alert(1)</script> & "Rifles"');
  assert.equal(entries[0].discord, "https://discord.gg/safeinvite");
  assert.equal(entries[1].name, "Discord App Invite");
  assert.equal(entries[1].discord, "https://discord.com/invite/GoodCode");

  const html = ribbon.renderRibbon(entries);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt; &amp; &quot;Rifles&quot;/);
  assert.doesNotMatch(html, /<script>alert\(1\)<\/script>/);
  assert.doesNotMatch(html, /javascript:alert/);
  assert.doesNotMatch(html, /Http Invite Platoon/);
  assert.doesNotMatch(html, /example\.com/);
  assert.doesNotMatch(html, /Bad Invite Platoon/);
  assert.match(html, /href="https:\/\/discord\.com\/invite\/GoodCode"/);
  assert.equal(ribbon.escapeHtml("<b>"), "&lt;b&gt;");
});

test("an empty or invalid platoon list hides the ribbon markup", function () {
  assert.deepEqual(ribbon.ribbonEntries([], slugApi, fields), []);
  assert.deepEqual(ribbon.ribbonEntries(null, slugApi, fields), []);
  assert.equal(ribbon.renderRibbon([]), "");
  assert.equal(ribbon.renderRibbon(null), "");
  assert.deepEqual(ribbon.ribbonEntries([
    { name: "No Discord", discord: "" },
    { name: "Broken", discord: "not-a-link" }
  ], slugApi, fields), []);
  assert.deepEqual(ribbon.ribbonEntries(loadPlatoons(), null, fields), []);
  assert.deepEqual(ribbon.ribbonEntries(loadPlatoons(), slugApi, null), []);
});

test("the ribbon sits under the header on the homepage and directory only", function () {
  ["index.html", "platoons.html"].forEach(function (name) {
    const html = read(name);
    const headerEnd = html.indexOf("</header>");
    const ribbonAt = html.indexOf('id="platoon-ribbon"');
    const nextAt = name === "index.html" ? html.indexOf('class="battle-hero"') : html.indexOf("<main");
    assert.ok(headerEnd !== -1 && ribbonAt > headerEnd, name + " ribbon after header");
    assert.ok(nextAt > ribbonAt, name + " ribbon before page body");
    assert.match(html, /<aside id="platoon-ribbon" class="platoon-ribbon" hidden aria-label="Active platoons"><\/aside>/);
    assert.match(html, /src="js\/platoon-ribbon\.js"/);
    assert.match(html, /src="platoons\.js"/);
    assert.match(html, /src="lib\/platoon-slug\.js"/);
    assert.match(html, /src="lib\/platoon-fields\.js"/);
    assert.deepEqual(navLabels(html, name), ["Home", "Platoons", "List Platoon", "Videos", "Sponsor", "Support"]);
  });

  fs.readdirSync(root).filter(function (file) { return file.endsWith(".html"); }).forEach(function (name) {
    if (name === "index.html" || name === "platoons.html") return;
    const html = read(name);
    assert.doesNotMatch(html, /platoon-ribbon/, name);
    assert.doesNotMatch(html, /js\/platoon-ribbon\.js/, name);
  });
});

test("ribbon CSS stays slim, pauses, and respects reduced motion", function () {
  const css = read("style.css");
  assert.match(css, /\.platoon-ribbon \{/);
  assert.match(css, /\.platoon-ribbon \{[\s\S]*height:\s*38px/);
  assert.match(css, /\.platoon-ribbon \{[\s\S]*overflow:\s*hidden/);
  assert.match(css, /\.platoon-ribbon:hover \.platoon-ribbon-marquee/);
  assert.match(css, /\.platoon-ribbon:focus-within \.platoon-ribbon-marquee/);
  assert.match(css, /\.platoon-ribbon:active \.platoon-ribbon-marquee/);
  assert.match(css, /\.platoon-ribbon\.is-paused \.platoon-ribbon-marquee/);
  assert.match(css, /@keyframes platoon-ribbon-scroll/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*\.platoon-ribbon-marquee \{ animation: none/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*\.platoon-ribbon-viewport \{ overflow-x: auto/);
  assert.match(css, /@media \(max-width: 520px\) \{[\s\S]*\.platoon-ribbon-label-full \{ display: none/);

  const js = read("js/platoon-ribbon.js");
  assert.match(js, /window\.RALLY_PLATOONS|opts\.list/);
  assert.match(js, /normalizeDiscordInvite/);
  assert.match(js, /indexPlatoons/);
  assert.match(js, /aria-hidden="true"/);
  assert.match(js, /touchstart/);
  assert.match(js, /RALLY_PLATOONS/);

  const sw = read("sw.js");
  assert.match(sw, /rallypoint-v48/);
  assert.doesNotMatch(sw, /rallypoint-v32/);
  const precache = sw.slice(sw.indexOf("const urlsToCache"), sw.indexOf("];"));
  assert.match(precache, /\/js\/platoon-ribbon\.js/);
  assert.match(precache, /\/platoons\.js/);
  assert.match(precache, /\/style\.css/);

  const apiFiles = fs.readdirSync(path.join(root, "api")).filter(function (name) { return name.endsWith(".js"); });
  assert.equal(apiFiles.length, 12);
});
