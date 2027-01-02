const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const loadPlatoons = require("../lib/load-platoons");
const slugApi = require("../lib/platoon-slug");
const render = require("../lib/platoon-render");
const fields = require("../lib/platoon-fields");
const discord = require("../lib/discord-invite");
const platoonPage = require("../api/platoon-page");

const root = path.join(__dirname, "..");
const FEATURED_NAME = "2nd Ranger Battalion";
const FEATURED_LOGO = "/assets/platoons/2nd-ranger-battalion.png";

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

test("2nd Ranger Battalion is the only featured Platoon of the Week", function () {
  const listed = loadPlatoons();
  const featured = listed.filter(function (platoon) { return platoon.featured === true; });
  assert.equal(featured.length, 1);
  assert.equal(featured[0].name, FEATURED_NAME);
  assert.equal(featured[0].logo, FEATURED_LOGO);
  assert.equal(featured[0].sponsor, undefined);
  assert.equal(listed[0].featured, true);
  listed.slice(1).forEach(function (platoon) {
    assert.equal(platoon.featured, undefined, platoon.name);
    assert.equal(platoon.sponsor, undefined, platoon.name);
  });
  assert.equal(listed[1].name, "Marine Combat Reconnaissance");
  assert.equal(listed[2].name, "Hellbound Battalion");
  assert.equal(listed[3].name, "6th Armoured Division");
  assert.equal(listed[4].name, "THE 504TH DEVILS");
  assert.equal(listed[5].name, "Bad Company");
  assert.equal(listed[6].name, "The 437 Husky Squadron");
  assert.match(read("platoons.js"), /name: "2nd Ranger Battalion"[\s\S]*featured: true/);
  const liveFeatured = listed.filter(function (platoon) { return platoon.featured === true; });
  assert.equal(liveFeatured.length, 1);
});

test("the homepage and directory spotlight the featured platoon with its crest", function () {
  ["index.html", "platoons.html"].forEach(function (name) {
    const html = read(name);
    assert.match(html, /id="featured-platoon"/, name);
    assert.match(html, /id="featured-heading">Platoon of the Week</, name);
    assert.match(html, /id="featured-slot"/, name);
    assert.match(html, /src="directory\.js"/, name);
    assert.match(html, /src="platoons\.js"/, name);
  });

  const directory = read("directory.js");
  assert.match(directory, /platoon\.featured === true/);
  assert.match(directory, /week-badge/);
  assert.match(directory, /Platoon of the Week/);
  assert.match(directory, /platoon-card is-featured/);
  assert.match(directory, /renderFeatured\(\)/);

  const listed = loadPlatoons();
  const entry = slugApi.findBySlug(listed, "2nd-ranger-battalion");
  const model = render.modelFrom(entry, fields, discord);
  assert.equal(model.featured, true);
  assert.equal(model.logo, FEATURED_LOGO);
  assert.equal(model.sponsor, "");
  const html = render.renderBody(model);
  assert.match(html, /class="week-badge">Platoon of the Week</);
  assert.match(html, /src="\/assets\/platoons\/2nd-ranger-battalion\.png"/);
  assert.match(html, /class="platoon-page-logo platoon-logo-custom"/);
  assert.doesNotMatch(html, /presented by/);
  assert.doesNotMatch(html, /src="\/emblem\.svg"/);

  const page = platoonPage._pageFor(listed, "2nd-ranger-battalion", read("platoon.html"));
  assert.equal(page.status, 200);
  assert.match(page.html, /class="week-badge">Platoon of the Week</);
  assert.match(page.html, /src="\/assets\/platoons\/2nd-ranger-battalion\.png"/);

  listed.slice(1).forEach(function (platoon) {
    const other = slugApi.findBySlug(listed, slugApi.indexPlatoons(listed).find(function (item) {
      return item.platoon === platoon;
    }).slug);
    const otherHtml = render.renderBody(render.modelFrom(other, fields, discord));
    assert.doesNotMatch(otherHtml, /week-badge/, platoon.name);
    assert.doesNotMatch(otherHtml, /Platoon of the Week/, platoon.name);
  });
});

test("the featured spotlight and badge stay readable on desktop and mobile", function () {
  const css = read("style.css");
  assert.match(css, /\.week-badge \{/);
  assert.match(css, /\.platoon-card\.is-featured \{/);
  assert.match(css, /#featured-slot \.platoon-card \{[\s\S]*grid-template-columns:\s*112px minmax\(0, 1fr\)/);
  assert.match(css, /#featured-slot \.platoon-logo \{[\s\S]*width:\s*112px/);
  assert.match(css, /@media \(max-width: 600px\) \{[\s\S]*#featured-slot \.platoon-card \{ grid-template-columns: 72px minmax\(0, 1fr\)/);
  assert.match(css, /@media \(max-width: 600px\) \{[\s\S]*#featured-slot \.platoon-logo \{ width: 72px; height: 72px; \}/);
  assert.match(css, /@media \(max-width: 640px\) \{[\s\S]*#featured-slot \.platoon-body \{ padding-right: 0; \}/);
  assert.match(css, /\.week-badge \{[\s\S]*max-width:\s*100%/);
  assert.match(css, /header \{[^}]*position:\s*sticky/);

  const index = read("index.html");
  assert.match(index, /<ul id="site-nav">/);
  assert.match(index, />Home</);
  assert.match(index, />Platoons</);
  assert.match(index, />List Platoon</);
  assert.match(index, />Videos</);
  assert.match(index, />Sponsor</);
  assert.match(index, />Support</);

  const sw = read("sw.js");
  assert.match(sw, /rallypoint-v49/);
  assert.doesNotMatch(sw, /rallypoint-v29/);
  const precache = sw.slice(sw.indexOf("const urlsToCache"), sw.indexOf("];"));
  assert.match(precache, /\/assets\/platoons\/2nd-ranger-battalion\.png/);
  assert.match(precache, /\/platoons\.js/);
  assert.match(precache, /\/directory\.js/);
  assert.match(precache, /\/style\.css/);
});
