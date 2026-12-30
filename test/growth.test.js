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

test("the directory lists every platoon and slugs stay stable", function () {
  const listed = loadPlatoons();
  assert.equal(listed.length, 7);
  assert.equal(listed[0].name, "2nd Ranger Battalion");
  assert.equal(listed[1].name, "Marine Combat Reconnaissance");
  assert.equal(listed[2].name, "Hellbound Battalion");
  assert.equal(listed[3].name, "6th Armoured Division");
  assert.equal(listed[4].name, "THE 504TH DEVILS");
  assert.equal(listed[5].name, "Bad Company");
  assert.equal(listed[6].name, "The 437 Husky Squadron");
  const indexed = slugApi.indexPlatoons(listed);
  assert.equal(indexed[0].slug, "2nd-ranger-battalion");
  assert.equal(indexed[1].slug, "marine-combat-reconnaissance");
  assert.equal(indexed[2].slug, "hellbound-battalion");
  assert.equal(indexed[3].slug, "6th-armoured-division");
  assert.equal(indexed[4].slug, "the-504th-devils");
  assert.equal(indexed[5].slug, "bad-company");
  assert.equal(indexed[6].slug, "the-437-husky-squadron");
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

test("2nd Ranger Battalion matches the directory schema and renders its detail page", function () {
  const listed = loadPlatoons();
  const platoon = listed[0];
  assert.deepEqual(Object.keys(platoon).sort(), [
    "discord",
    "featured",
    "logo",
    "members",
    "name",
    "pitch",
    "platform",
    "playstyles",
    "region"
  ]);
  assert.equal(platoon.name, "2nd Ranger Battalion");
  assert.equal(platoon.discord, "https://discord.gg/Hm5gUzfQ3");
  assert.equal(fields.normalizeDiscordInvite(platoon.discord), "https://discord.gg/Hm5gUzfQ3");
  assert.equal(discord.extractCode(platoon.discord), "Hm5gUzfQ3");
  assert.equal(platoon.region, "NA");
  assert.equal(fields.regionById(platoon.region).label, "North America");
  assert.equal(platoon.platform, "Crossplay");
  assert.equal(fields.PLATFORMS.includes(platoon.platform), true);
  assert.equal(platoon.playstyles.length, 1);
  assert.equal(platoon.playstyles[0], "Casual");
  assert.equal(fields.PLAYSTYLES.includes("Casual"), true);
  assert.equal(platoon.members, 250);
  assert.equal(platoon.pitch, "Life comes first, free speech protected, casual team that plays together to win!");
  assert.equal(platoon.logo, "/assets/platoons/2nd-ranger-battalion.png");
  assert.equal(platoon.featured, true);
  assert.equal(platoon.sponsor, undefined);
  assert.equal(platoon.slug, undefined);
  assert.equal(platoon.roster, undefined);
  assert.equal(platoon.announcements, undefined);
  assert.equal(platoon.featuredVideos, undefined);

  const entry = slugApi.findBySlug(listed, "2nd-ranger-battalion");
  assert.ok(entry);
  assert.equal(entry.slug, "2nd-ranger-battalion");
  const model = render.modelFrom(entry, fields, discord);
  assert.equal(model.invite, "https://discord.gg/Hm5gUzfQ3");
  assert.equal(model.code, "Hm5gUzfQ3");
  assert.equal(model.logo, "/assets/platoons/2nd-ranger-battalion.png");
  assert.equal(model.featured, true);
  assert.equal(model.members, 250);
  assert.equal(model.regionLabel, "🇺🇸 North America");
  assert.equal(model.platform, "Crossplay");
  assert.equal(model.playstyles.length, 1);
  assert.equal(model.playstyles[0], "Casual");
  assert.deepEqual(model.roster, []);
  assert.deepEqual(model.announcements, []);
  assert.deepEqual(model.featuredVideos, []);
  assert.equal(model.url, "https://www.hllrallypoint.com/platoons/2nd-ranger-battalion");

  const html = render.renderBody(model);
  assert.match(html, /class="platoon-page-logo platoon-logo-custom"/);
  assert.match(html, /src="\/assets\/platoons\/2nd-ranger-battalion\.png"/);
  assert.doesNotMatch(html, /src="\/emblem\.svg"/);
  assert.match(html, /North America/);
  assert.match(html, /Crossplay/);
  assert.match(html, /250 listed members/);
  assert.match(html, /<li>Casual<\/li>/);
  assert.match(html, /Life comes first, free speech protected, casual team that plays together to win!/);
  assert.match(html, /href="https:\/\/discord\.gg\/Hm5gUzfQ3"/);
  assert.match(html, /data-discord-code="Hm5gUzfQ3"/);
  assert.match(html, /Join Discord/);
  assert.match(html, /Get your Rally Point badge/);
  assert.doesNotMatch(html, /Member Roster/);
  assert.doesNotMatch(html, /Platoon Announcements/);
  assert.doesNotMatch(html, /Featured Gameplay Highlights/);
  assert.match(html, /class="week-badge">Platoon of the Week</);
  assert.doesNotMatch(html, /presented by/);

  const template = read("platoon.html");
  const page = platoonPage._pageFor(listed, "2nd-ranger-battalion", template);
  assert.equal(page.status, 200);
  assert.match(page.html, /<title>2nd Ranger Battalion \| Hell Let Loose Platoon<\/title>/);
  assert.match(page.html, /rel="canonical" href="https:\/\/www\.hllrallypoint\.com\/platoons\/2nd-ranger-battalion"/);
  assert.match(page.html, /content="index, follow"/);
  assert.match(page.html, /"@type":"Organization"/);
  assert.match(page.html, /https:\/\/discord\.gg\/Hm5gUzfQ3/);
  assert.match(page.html, /Life comes first, free speech protected, casual team that plays together to win!/);
  assert.match(page.html, /class="platoon-page-logo platoon-logo-custom"/);
  assert.match(page.html, /src="\/assets\/platoons\/2nd-ranger-battalion\.png"/);
  assert.match(page.html, /class="week-badge">Platoon of the Week</);
  assert.doesNotMatch(page.html, /src="\/emblem\.svg"/);
  assert.doesNotMatch(page.html, /<!--platoon-body-->/);
  assert.equal(platoonPage._pageFor(listed, "example-rifles", template).status, 404);

  const meta = render.metaFor(model);
  assert.match(meta.title, /2nd Ranger Battalion/);
  assert.equal(meta.url, "https://www.hllrallypoint.com/platoons/2nd-ranger-battalion");
  assert.equal(meta.robots, "index, follow");
  assert.ok(meta.description.length > 40 && meta.description.length <= 160);

  const itemList = render.itemList(slugApi.indexPlatoons(listed));
  assert.equal(itemList.numberOfItems, 7);
  assert.equal(itemList.itemListElement[0].position, 1);
  assert.equal(itemList.itemListElement[0].name, "2nd Ranger Battalion");
  assert.equal(itemList.itemListElement[0].url, "https://www.hllrallypoint.com/platoons/2nd-ranger-battalion");
  assert.equal(itemList.itemListElement[1].position, 2);
  assert.equal(itemList.itemListElement[1].name, "Marine Combat Reconnaissance");
  assert.equal(itemList.itemListElement[1].url, "https://www.hllrallypoint.com/platoons/marine-combat-reconnaissance");
  assert.equal(itemList.itemListElement[2].position, 3);
  assert.equal(itemList.itemListElement[2].name, "Hellbound Battalion");
  assert.equal(itemList.itemListElement[2].url, "https://www.hllrallypoint.com/platoons/hellbound-battalion");
  assert.equal(itemList.itemListElement[3].position, 4);
  assert.equal(itemList.itemListElement[3].name, "6th Armoured Division");
  assert.equal(itemList.itemListElement[3].url, "https://www.hllrallypoint.com/platoons/6th-armoured-division");
  assert.equal(itemList.itemListElement[4].position, 5);
  assert.equal(itemList.itemListElement[4].name, "THE 504TH DEVILS");
  assert.equal(itemList.itemListElement[4].url, "https://www.hllrallypoint.com/platoons/the-504th-devils");
  assert.equal(itemList.itemListElement[5].position, 6);
  assert.equal(itemList.itemListElement[5].name, "Bad Company");
  assert.equal(itemList.itemListElement[5].url, "https://www.hllrallypoint.com/platoons/bad-company");
  assert.equal(itemList.itemListElement[6].position, 7);
  assert.equal(itemList.itemListElement[6].name, "The 437 Husky Squadron");
  assert.equal(itemList.itemListElement[6].url, "https://www.hllrallypoint.com/platoons/the-437-husky-squadron");

  const urls = sitemap._urlsFor(listed);
  assert.ok(urls.includes("https://www.hllrallypoint.com/platoons/2nd-ranger-battalion"));
  assert.ok(urls.includes("https://www.hllrallypoint.com/platoons/marine-combat-reconnaissance"));
  assert.ok(urls.includes("https://www.hllrallypoint.com/platoons/hellbound-battalion"));
  assert.ok(urls.includes("https://www.hllrallypoint.com/platoons/6th-armoured-division"));
  assert.ok(urls.includes("https://www.hllrallypoint.com/platoons/the-504th-devils"));
  assert.ok(urls.includes("https://www.hllrallypoint.com/platoons/bad-company"));
  assert.ok(urls.includes("https://www.hllrallypoint.com/platoons/the-437-husky-squadron"));
  assert.equal(urls.filter(function (url) { return url.includes("/platoons/"); }).length, 7);
  assert.match(sitemap._xmlFor(urls), /<loc>https:\/\/www\.hllrallypoint\.com\/platoons\/2nd-ranger-battalion<\/loc>/);
  assert.match(sitemap._xmlFor(urls), /<loc>https:\/\/www\.hllrallypoint\.com\/platoons\/marine-combat-reconnaissance<\/loc>/);
  assert.match(sitemap._xmlFor(urls), /<loc>https:\/\/www\.hllrallypoint\.com\/platoons\/hellbound-battalion<\/loc>/);
  assert.match(sitemap._xmlFor(urls), /<loc>https:\/\/www\.hllrallypoint\.com\/platoons\/6th-armoured-division<\/loc>/);
  assert.match(sitemap._xmlFor(urls), /<loc>https:\/\/www\.hllrallypoint\.com\/platoons\/the-504th-devils<\/loc>/);
  assert.match(sitemap._xmlFor(urls), /<loc>https:\/\/www\.hllrallypoint\.com\/platoons\/bad-company<\/loc>/);
  assert.match(sitemap._xmlFor(urls), /<loc>https:\/\/www\.hllrallypoint\.com\/platoons\/the-437-husky-squadron<\/loc>/);
});

test("Marine Combat Reconnaissance matches the directory schema and renders its detail page", function () {
  const listed = loadPlatoons();
  const platoon = listed[1];
  assert.equal(listed[0].name, "2nd Ranger Battalion");
  assert.deepEqual(Object.keys(platoon).sort(), [
    "discord",
    "logo",
    "members",
    "name",
    "pitch",
    "platform",
    "playstyles",
    "region"
  ]);
  assert.equal(platoon.name, "Marine Combat Reconnaissance");
  assert.equal(platoon.discord, "https://discord.gg/eZPK6kQpy");
  assert.equal(fields.normalizeDiscordInvite(platoon.discord), "https://discord.gg/eZPK6kQpy");
  assert.equal(discord.extractCode(platoon.discord), "eZPK6kQpy");
  assert.equal(platoon.region, "NA");
  assert.equal(fields.regionById(platoon.region).label, "North America");
  assert.equal(platoon.platform, "Crossplay");
  assert.equal(fields.PLATFORMS.includes(platoon.platform), true);
  assert.equal(platoon.playstyles.length, 3);
  assert.equal(platoon.playstyles[0], "Competitive");
  assert.equal(platoon.playstyles[1], "Milsim");
  assert.equal(platoon.playstyles[2], "Training/New Player Friendly");
  platoon.playstyles.forEach(function (style) {
    assert.equal(fields.PLAYSTYLES.includes(style), true);
  });
  assert.equal(platoon.members, 45);
  assert.equal(platoon.pitch, "Frequent Operations");
  assert.equal(platoon.logo, "/assets/platoons/marine-combat-reconnaissance.png");
  assert.equal(platoon.featured, undefined);
  assert.equal(platoon.sponsor, undefined);
  assert.equal(platoon.slug, undefined);
  assert.equal(platoon.roster, undefined);
  assert.equal(platoon.announcements, undefined);
  assert.equal(platoon.featuredVideos, undefined);
  assert.doesNotMatch(read("platoons.js"), /AfroMelon97/);
  htmlPages().forEach(function (name) {
    assert.doesNotMatch(read(name), /AfroMelon97/, name);
  });

  const entry = slugApi.findBySlug(listed, "marine-combat-reconnaissance");
  assert.ok(entry);
  assert.equal(entry.slug, "marine-combat-reconnaissance");
  const model = render.modelFrom(entry, fields, discord);
  assert.equal(model.invite, "https://discord.gg/eZPK6kQpy");
  assert.equal(model.code, "eZPK6kQpy");
  assert.equal(model.logo, "/assets/platoons/marine-combat-reconnaissance.png");
  assert.equal(model.members, 45);
  assert.equal(model.regionLabel, "🇺🇸 North America");
  assert.equal(model.platform, "Crossplay");
  assert.equal(model.playstyles.length, 3);
  assert.equal(model.playstyles[0], "Competitive");
  assert.equal(model.playstyles[1], "Milsim");
  assert.equal(model.playstyles[2], "Training/New Player Friendly");
  assert.deepEqual(model.roster, []);
  assert.deepEqual(model.announcements, []);
  assert.deepEqual(model.featuredVideos, []);
  assert.equal(model.url, "https://www.hllrallypoint.com/platoons/marine-combat-reconnaissance");

  const html = render.renderBody(model);
  assert.match(html, /class="platoon-page-logo platoon-logo-custom"/);
  assert.match(html, /src="\/assets\/platoons\/marine-combat-reconnaissance\.png"/);
  assert.doesNotMatch(html, /src="\/emblem\.svg"/);
  assert.match(html, /North America/);
  assert.match(html, /Crossplay/);
  assert.match(html, /45 listed members/);
  assert.match(html, /<ul class="tags"><li>Competitive<\/li><li>Milsim<\/li><li>Training\/New Player Friendly<\/li><\/ul>/);
  assert.doesNotMatch(html, /<li>Casual<\/li>/);
  assert.match(html, /Frequent Operations/);
  assert.match(html, /href="https:\/\/discord\.gg\/eZPK6kQpy"/);
  assert.match(html, /data-discord-code="eZPK6kQpy"/);
  assert.match(html, /Join Discord/);
  assert.match(html, /Get your Rally Point badge/);
  assert.doesNotMatch(html, /Member Roster/);
  assert.doesNotMatch(html, /Platoon Announcements/);
  assert.doesNotMatch(html, /Featured Gameplay Highlights/);
  assert.doesNotMatch(html, /presented by/);
  assert.doesNotMatch(html, /week-badge/);
  assert.doesNotMatch(html, /Platoon of the Week/);
  assert.doesNotMatch(html, /AfroMelon97/);

  const template = read("platoon.html");
  const page = platoonPage._pageFor(listed, "marine-combat-reconnaissance", template);
  assert.equal(page.status, 200);
  assert.match(page.html, /<title>Marine Combat Reconnaissance \| Hell Let Loose Platoon<\/title>/);
  assert.match(page.html, /rel="canonical" href="https:\/\/www\.hllrallypoint\.com\/platoons\/marine-combat-reconnaissance"/);
  assert.match(page.html, /content="index, follow"/);
  assert.match(page.html, /"@type":"Organization"/);
  assert.match(page.html, /https:\/\/discord\.gg\/eZPK6kQpy/);
  assert.match(page.html, /Frequent Operations/);
  assert.match(page.html, /<li>Competitive<\/li>/);
  assert.match(page.html, /<li>Milsim<\/li>/);
  assert.match(page.html, /<li>Training\/New Player Friendly<\/li>/);
  assert.match(page.html, /class="platoon-page-logo platoon-logo-custom"/);
  assert.match(page.html, /<img src="\/assets\/platoons\/marine-combat-reconnaissance\.png" alt="" width="76" height="76" decoding="async">/);
  assert.doesNotMatch(page.html, /src="\/emblem\.svg"/);
  assert.doesNotMatch(page.html, /<!--platoon-body-->/);
  assert.doesNotMatch(page.html, /AfroMelon97/);

  const meta = render.metaFor(model);
  assert.match(meta.title, /Marine Combat Reconnaissance/);
  assert.equal(meta.url, "https://www.hllrallypoint.com/platoons/marine-combat-reconnaissance");
  assert.equal(meta.robots, "index, follow");
  assert.ok(meta.description.length > 40 && meta.description.length <= 160);

  const urls = sitemap._urlsFor(listed);
  assert.ok(urls.includes("https://www.hllrallypoint.com/platoons/marine-combat-reconnaissance"));
  const xml = sitemap._xmlFor(urls);
  assert.match(xml, /<loc>https:\/\/www\.hllrallypoint\.com\/platoons\/marine-combat-reconnaissance<\/loc>/);
  assert.doesNotMatch(xml, /AfroMelon97/);
});

test("Hellbound Battalion matches the directory schema and renders its detail page", function () {
  const listed = loadPlatoons();
  const platoon = listed[2];
  const pitch = "Life and family always come first. Real life comes before the game. But when we hit the battlefield, we stand together as brothers. Hellbound Battalion is built on teamwork, loyalty, leadership, and respect. One Battalion. One Brotherhood. Into Hell We March.";
  assert.equal(listed[0].name, "2nd Ranger Battalion");
  assert.equal(listed[1].name, "Marine Combat Reconnaissance");
  assert.deepEqual(Object.keys(platoon).sort(), [
    "discord",
    "logo",
    "members",
    "name",
    "pitch",
    "platform",
    "playstyles",
    "region"
  ]);
  assert.equal(platoon.name, "Hellbound Battalion");
  assert.equal(platoon.discord, "https://discord.gg/EQ3Xz94gN");
  assert.equal(fields.normalizeDiscordInvite(platoon.discord), "https://discord.gg/EQ3Xz94gN");
  assert.equal(discord.extractCode(platoon.discord), "EQ3Xz94gN");
  assert.equal(platoon.region, "NA");
  assert.equal(fields.regionById(platoon.region).label, "North America");
  assert.equal(platoon.platform, "Crossplay");
  assert.equal(fields.PLATFORMS.includes(platoon.platform), true);
  assert.equal(platoon.playstyles.length, 3);
  assert.equal(platoon.playstyles[0], "Casual");
  assert.equal(platoon.playstyles[1], "Milsim");
  assert.equal(platoon.playstyles[2], "Training/New Player Friendly");
  platoon.playstyles.forEach(function (style) {
    assert.equal(fields.PLAYSTYLES.includes(style), true);
  });
  assert.equal(platoon.members, 20);
  assert.equal(platoon.pitch, pitch);
  assert.equal(platoon.logo, "/assets/platoons/hellbound-battalion.png");
  assert.equal(platoon.featured, undefined);
  assert.equal(platoon.sponsor, undefined);
  assert.equal(platoon.slug, undefined);
  assert.equal(platoon.roster, undefined);
  assert.equal(platoon.announcements, undefined);
  assert.equal(platoon.featuredVideos, undefined);
  assert.doesNotMatch(read("platoons.js"), /DR\.Cornholio_PHD/);
  htmlPages().forEach(function (name) {
    assert.doesNotMatch(read(name), /DR\.Cornholio_PHD/, name);
  });

  const entry = slugApi.findBySlug(listed, "hellbound-battalion");
  assert.ok(entry);
  assert.equal(entry.slug, "hellbound-battalion");
  const model = render.modelFrom(entry, fields, discord);
  assert.equal(model.invite, "https://discord.gg/EQ3Xz94gN");
  assert.equal(model.code, "EQ3Xz94gN");
  assert.equal(model.logo, "/assets/platoons/hellbound-battalion.png");
  assert.equal(model.members, 20);
  assert.equal(model.regionLabel, "🇺🇸 North America");
  assert.equal(model.platform, "Crossplay");
  assert.equal(model.playstyles.length, 3);
  assert.equal(model.playstyles[0], "Casual");
  assert.equal(model.playstyles[1], "Milsim");
  assert.equal(model.playstyles[2], "Training/New Player Friendly");
  assert.deepEqual(model.roster, []);
  assert.deepEqual(model.announcements, []);
  assert.deepEqual(model.featuredVideos, []);
  assert.equal(model.url, "https://www.hllrallypoint.com/platoons/hellbound-battalion");

  const html = render.renderBody(model);
  assert.match(html, /class="platoon-page-logo platoon-logo-custom"/);
  assert.match(html, /src="\/assets\/platoons\/hellbound-battalion\.png"/);
  assert.doesNotMatch(html, /src="\/emblem\.svg"/);
  assert.match(html, /North America/);
  assert.match(html, /Crossplay/);
  assert.match(html, /20 listed members/);
  assert.match(html, /<ul class="tags"><li>Casual<\/li><li>Milsim<\/li><li>Training\/New Player Friendly<\/li><\/ul>/);
  assert.doesNotMatch(html, /<li>Competitive<\/li>/);
  assert.match(html, /Life and family always come first\. Real life comes before the game\./);
  assert.match(html, /Into Hell We March\./);
  assert.match(html, /href="https:\/\/discord\.gg\/EQ3Xz94gN"/);
  assert.match(html, /data-discord-code="EQ3Xz94gN"/);
  assert.match(html, /Join Discord/);
  assert.match(html, /Get your Rally Point badge/);
  assert.doesNotMatch(html, /Member Roster/);
  assert.doesNotMatch(html, /Platoon Announcements/);
  assert.doesNotMatch(html, /Featured Gameplay Highlights/);
  assert.doesNotMatch(html, /presented by/);
  assert.doesNotMatch(html, /week-badge/);
  assert.doesNotMatch(html, /Platoon of the Week/);
  assert.doesNotMatch(html, /DR\.Cornholio_PHD/);

  const template = read("platoon.html");
  const page = platoonPage._pageFor(listed, "hellbound-battalion", template);
  assert.equal(page.status, 200);
  assert.match(page.html, /<title>Hellbound Battalion \| Hell Let Loose Platoon<\/title>/);
  assert.match(page.html, /rel="canonical" href="https:\/\/www\.hllrallypoint\.com\/platoons\/hellbound-battalion"/);
  assert.match(page.html, /content="index, follow"/);
  assert.match(page.html, /"@type":"Organization"/);
  assert.match(page.html, /https:\/\/discord\.gg\/EQ3Xz94gN/);
  assert.match(page.html, /One Battalion\. One Brotherhood\. Into Hell We March\./);
  assert.match(page.html, /<li>Casual<\/li>/);
  assert.match(page.html, /<li>Milsim<\/li>/);
  assert.match(page.html, /<li>Training\/New Player Friendly<\/li>/);
  assert.match(page.html, /class="platoon-page-logo platoon-logo-custom"/);
  assert.match(page.html, /<img src="\/assets\/platoons\/hellbound-battalion\.png" alt="" width="76" height="76" decoding="async">/);
  assert.doesNotMatch(page.html, /src="\/emblem\.svg"/);
  assert.doesNotMatch(page.html, /<!--platoon-body-->/);
  assert.doesNotMatch(page.html, /DR\.Cornholio_PHD/);

  const meta = render.metaFor(model);
  assert.match(meta.title, /Hellbound Battalion/);
  assert.equal(meta.url, "https://www.hllrallypoint.com/platoons/hellbound-battalion");
  assert.equal(meta.robots, "index, follow");
  assert.ok(meta.description.length > 40 && meta.description.length <= 160);

  const urls = sitemap._urlsFor(listed);
  assert.ok(urls.includes("https://www.hllrallypoint.com/platoons/hellbound-battalion"));
  const xml = sitemap._xmlFor(urls);
  assert.match(xml, /<loc>https:\/\/www\.hllrallypoint\.com\/platoons\/hellbound-battalion<\/loc>/);
  assert.doesNotMatch(xml, /DR\.Cornholio_PHD/);
});

test("6th Armoured Division matches the directory schema and renders its detail page", function () {
  const listed = loadPlatoons();
  const platoon = listed[3];
  const pitch = "6AD is a combined arms clan with a focus on Armour, and a milsim structure. We cover all levels of gameplay, from casual game nights to comp matches, and are open to new players. Currently participating in Devils Gambit and the upcoming HLL Championship Series. 18+ Mic's required";
  assert.equal(listed[0].name, "2nd Ranger Battalion");
  assert.equal(listed[1].name, "Marine Combat Reconnaissance");
  assert.equal(listed[2].name, "Hellbound Battalion");
  assert.deepEqual(Object.keys(platoon).sort(), [
    "discord",
    "logo",
    "members",
    "name",
    "pitch",
    "platform",
    "playstyles",
    "region"
  ]);
  assert.equal(platoon.name, "6th Armoured Division");
  assert.equal(platoon.discord, "https://discord.gg/6ad");
  assert.equal(fields.normalizeDiscordInvite(platoon.discord), "https://discord.gg/6ad");
  assert.equal(discord.extractCode(platoon.discord), "6ad");
  assert.equal(platoon.region, "NA");
  assert.equal(fields.regionById(platoon.region).label, "North America");
  assert.equal(platoon.platform, "Crossplay");
  assert.equal(fields.PLATFORMS.includes(platoon.platform), true);
  assert.equal(platoon.playstyles.length, 4);
  assert.equal(platoon.playstyles[0], "Competitive");
  assert.equal(platoon.playstyles[1], "Casual");
  assert.equal(platoon.playstyles[2], "Milsim");
  assert.equal(platoon.playstyles[3], "Training/New Player Friendly");
  platoon.playstyles.forEach(function (style) {
    assert.equal(fields.PLAYSTYLES.includes(style), true);
  });
  assert.equal(platoon.members, 215);
  assert.equal(platoon.pitch, pitch);
  assert.equal(platoon.logo, "/assets/platoons/6th-armoured-division.png");
  assert.equal(platoon.featured, undefined);
  assert.equal(platoon.sponsor, undefined);
  assert.equal(platoon.slug, undefined);
  assert.equal(platoon.roster, undefined);
  assert.equal(platoon.announcements, undefined);
  assert.equal(platoon.featuredVideos, undefined);

  const entry = slugApi.findBySlug(listed, "6th-armoured-division");
  assert.ok(entry);
  assert.equal(entry.slug, "6th-armoured-division");
  const model = render.modelFrom(entry, fields, discord);
  assert.equal(model.invite, "https://discord.gg/6ad");
  assert.equal(model.code, "6ad");
  assert.equal(model.logo, "/assets/platoons/6th-armoured-division.png");
  assert.equal(model.members, 215);
  assert.equal(model.regionLabel, "🇺🇸 North America");
  assert.equal(model.platform, "Crossplay");
  assert.equal(model.playstyles.length, 4);
  assert.equal(model.playstyles[0], "Competitive");
  assert.equal(model.playstyles[1], "Casual");
  assert.equal(model.playstyles[2], "Milsim");
  assert.equal(model.playstyles[3], "Training/New Player Friendly");
  assert.deepEqual(model.roster, []);
  assert.deepEqual(model.announcements, []);
  assert.deepEqual(model.featuredVideos, []);
  assert.equal(model.url, "https://www.hllrallypoint.com/platoons/6th-armoured-division");

  const html = render.renderBody(model);
  assert.match(html, /class="platoon-page-logo platoon-logo-custom"/);
  assert.match(html, /src="\/assets\/platoons\/6th-armoured-division\.png"/);
  assert.doesNotMatch(html, /src="\/emblem\.svg"/);
  assert.match(html, /North America/);
  assert.match(html, /Crossplay/);
  assert.match(html, /215 listed members/);
  assert.match(html, /<ul class="tags"><li>Competitive<\/li><li>Casual<\/li><li>Milsim<\/li><li>Training\/New Player Friendly<\/li><\/ul>/);
  assert.match(html, /6AD is a combined arms clan with a focus on Armour/);
  assert.match(html, /18\+ Mic&#39;s required/);
  assert.match(html, /href="https:\/\/discord\.gg\/6ad"/);
  assert.match(html, /data-discord-code="6ad"/);
  assert.match(html, /Join Discord/);
  assert.match(html, /Get your Rally Point badge/);
  assert.doesNotMatch(html, /Member Roster/);
  assert.doesNotMatch(html, /Platoon Announcements/);
  assert.doesNotMatch(html, /Featured Gameplay Highlights/);
  assert.doesNotMatch(html, /presented by/);
  assert.doesNotMatch(html, /week-badge/);
  assert.doesNotMatch(html, /Platoon of the Week/);

  const template = read("platoon.html");
  const page = platoonPage._pageFor(listed, "6th-armoured-division", template);
  assert.equal(page.status, 200);
  assert.match(page.html, /<title>6th Armoured Division \| Hell Let Loose Platoon<\/title>/);
  assert.match(page.html, /rel="canonical" href="https:\/\/www\.hllrallypoint\.com\/platoons\/6th-armoured-division"/);
  assert.match(page.html, /content="index, follow"/);
  assert.match(page.html, /"@type":"Organization"/);
  assert.match(page.html, /https:\/\/discord\.gg\/6ad/);
  assert.match(page.html, /Currently participating in Devils Gambit and the upcoming HLL Championship Series\./);
  assert.match(page.html, /<li>Competitive<\/li>/);
  assert.match(page.html, /<li>Casual<\/li>/);
  assert.match(page.html, /<li>Milsim<\/li>/);
  assert.match(page.html, /<li>Training\/New Player Friendly<\/li>/);
  assert.match(page.html, /class="platoon-page-logo platoon-logo-custom"/);
  assert.match(page.html, /<img src="\/assets\/platoons\/6th-armoured-division\.png" alt="" width="76" height="76" decoding="async">/);
  assert.doesNotMatch(page.html, /src="\/emblem\.svg"/);
  assert.doesNotMatch(page.html, /<!--platoon-body-->/);

  const meta = render.metaFor(model);
  assert.match(meta.title, /6th Armoured Division/);
  assert.equal(meta.url, "https://www.hllrallypoint.com/platoons/6th-armoured-division");
  assert.equal(meta.robots, "index, follow");
  assert.ok(meta.description.length > 40 && meta.description.length <= 160);

  const urls = sitemap._urlsFor(listed);
  assert.ok(urls.includes("https://www.hllrallypoint.com/platoons/6th-armoured-division"));
  const xml = sitemap._xmlFor(urls);
  assert.match(xml, /<loc>https:\/\/www\.hllrallypoint\.com\/platoons\/6th-armoured-division<\/loc>/);
});

test("THE 504TH DEVILS matches the directory schema and renders its detail page", function () {
  const listed = loadPlatoons();
  const platoon = listed[4];
  const pitch = "The 504th Devils are a Hell Let Loose community playing both WW2 and Vietnam. We run our own servers, fill them ourselves, host events and competitive matches, and build our own tools. Built by players, for players. Hop in voice, play a match, and find a squad that shows up.";
  assert.equal(listed[0].name, "2nd Ranger Battalion");
  assert.equal(listed[1].name, "Marine Combat Reconnaissance");
  assert.equal(listed[2].name, "Hellbound Battalion");
  assert.equal(listed[3].name, "6th Armoured Division");
  assert.deepEqual(Object.keys(platoon).sort(), [
    "discord",
    "logo",
    "members",
    "name",
    "pitch",
    "platform",
    "playstyles",
    "region"
  ]);
  assert.equal(platoon.name, "THE 504TH DEVILS");
  assert.equal(platoon.discord, "https://discord.gg/the504thdevils");
  assert.equal(fields.normalizeDiscordInvite(platoon.discord), "https://discord.gg/the504thdevils");
  assert.equal(discord.extractCode(platoon.discord), "the504thdevils");
  assert.equal(platoon.region, "NA");
  assert.equal(fields.regionById(platoon.region).label, "North America");
  assert.equal(platoon.platform, "Crossplay");
  assert.equal(fields.PLATFORMS.includes(platoon.platform), true);
  assert.equal(platoon.playstyles.length, 1);
  assert.equal(platoon.playstyles[0], "Casual");
  assert.equal(fields.PLAYSTYLES.includes("Casual"), true);
  assert.equal(platoon.members, 2951);
  assert.equal(fields.validatePlatoon({
    name: platoon.name,
    discord: platoon.discord,
    logo: "",
    region: platoon.region,
    platform: platoon.platform,
    playstyles: platoon.playstyles,
    members: 2951,
    pitch: platoon.pitch,
    contact: "leader",
    rules: true
  }).ok, true);
  assert.equal(fields.validatePlatoon({
    name: platoon.name,
    discord: platoon.discord,
    logo: "",
    region: platoon.region,
    platform: platoon.platform,
    playstyles: platoon.playstyles,
    members: 10000,
    pitch: platoon.pitch,
    contact: "leader",
    rules: true
  }).ok, true);
  assert.equal(fields.validatePlatoon({
    name: platoon.name,
    discord: platoon.discord,
    logo: "",
    region: platoon.region,
    platform: platoon.platform,
    playstyles: platoon.playstyles,
    members: 10001,
    pitch: platoon.pitch,
    contact: "leader",
    rules: true
  }).errors.members, "Enter an approximate member count from 1 to 10000.");
  assert.equal(platoon.pitch, pitch);
  assert.equal(platoon.logo, "/assets/platoons/the-504th-devils.png");
  assert.equal(platoon.featured, undefined);
  assert.equal(platoon.sponsor, undefined);
  assert.equal(platoon.slug, undefined);
  assert.equal(platoon.roster, undefined);
  assert.equal(platoon.announcements, undefined);
  assert.equal(platoon.featuredVideos, undefined);

  const entry = slugApi.findBySlug(listed, "the-504th-devils");
  assert.ok(entry);
  assert.equal(entry.slug, "the-504th-devils");
  const model = render.modelFrom(entry, fields, discord);
  assert.equal(model.invite, "https://discord.gg/the504thdevils");
  assert.equal(model.code, "the504thdevils");
  assert.equal(model.logo, "/assets/platoons/the-504th-devils.png");
  assert.equal(model.members, 2951);
  assert.equal(model.regionLabel, "🇺🇸 North America");
  assert.equal(model.platform, "Crossplay");
  assert.equal(model.playstyles.length, 1);
  assert.equal(model.playstyles[0], "Casual");
  assert.deepEqual(model.roster, []);
  assert.deepEqual(model.announcements, []);
  assert.deepEqual(model.featuredVideos, []);
  assert.equal(model.url, "https://www.hllrallypoint.com/platoons/the-504th-devils");

  const html = render.renderBody(model);
  assert.match(html, /class="platoon-page-logo platoon-logo-custom"/);
  assert.match(html, /src="\/assets\/platoons\/the-504th-devils\.png"/);
  assert.doesNotMatch(html, /src="\/emblem\.svg"/);
  assert.match(html, /North America/);
  assert.match(html, /Crossplay/);
  assert.match(html, /2951 listed members/);
  assert.match(html, /<ul class="tags"><li>Casual<\/li><\/ul>/);
  assert.match(html, /The 504th Devils are a Hell Let Loose community playing both WW2 and Vietnam\./);
  assert.match(html, /find a squad that shows up\./);
  assert.match(html, /href="https:\/\/discord\.gg\/the504thdevils"/);
  assert.match(html, /data-discord-code="the504thdevils"/);
  assert.match(html, /Join Discord/);
  assert.match(html, /Get your Rally Point badge/);
  assert.doesNotMatch(html, /Member Roster/);
  assert.doesNotMatch(html, /Platoon Announcements/);
  assert.doesNotMatch(html, /Featured Gameplay Highlights/);
  assert.doesNotMatch(html, /presented by/);
  assert.doesNotMatch(html, /week-badge/);
  assert.doesNotMatch(html, /Platoon of the Week/);

  const template = read("platoon.html");
  const page = platoonPage._pageFor(listed, "the-504th-devils", template);
  assert.equal(page.status, 200);
  assert.match(page.html, /<title>THE 504TH DEVILS \| Hell Let Loose Platoon<\/title>/);
  assert.match(page.html, /rel="canonical" href="https:\/\/www\.hllrallypoint\.com\/platoons\/the-504th-devils"/);
  assert.match(page.html, /content="index, follow"/);
  assert.match(page.html, /"@type":"Organization"/);
  assert.match(page.html, /https:\/\/discord\.gg\/the504thdevils/);
  assert.match(page.html, /Built by players, for players\./);
  assert.match(page.html, /<li>Casual<\/li>/);
  assert.match(page.html, /class="platoon-page-logo platoon-logo-custom"/);
  assert.match(page.html, /<img src="\/assets\/platoons\/the-504th-devils\.png" alt="" width="76" height="76" decoding="async">/);
  assert.doesNotMatch(page.html, /src="\/emblem\.svg"/);
  assert.doesNotMatch(page.html, /<!--platoon-body-->/);

  const meta = render.metaFor(model);
  assert.match(meta.title, /THE 504TH DEVILS/);
  assert.equal(meta.url, "https://www.hllrallypoint.com/platoons/the-504th-devils");
  assert.equal(meta.robots, "index, follow");
  assert.ok(meta.description.length > 40 && meta.description.length <= 160);

  const urls = sitemap._urlsFor(listed);
  assert.ok(urls.includes("https://www.hllrallypoint.com/platoons/the-504th-devils"));
  const xml = sitemap._xmlFor(urls);
  assert.match(xml, /<loc>https:\/\/www\.hllrallypoint\.com\/platoons\/the-504th-devils<\/loc>/);
});

test("Bad Company matches the directory schema and renders its detail page", function () {
  const listed = loadPlatoons();
  const platoon = listed[5];
  const pitch = "Provide a fun, welcoming, and inclusive environment for all members. Whether you're new or a veteran, we aim to ensure every member has someone to play with.";
  assert.equal(listed[0].name, "2nd Ranger Battalion");
  assert.equal(listed[1].name, "Marine Combat Reconnaissance");
  assert.equal(listed[2].name, "Hellbound Battalion");
  assert.equal(listed[3].name, "6th Armoured Division");
  assert.equal(listed[4].name, "THE 504TH DEVILS");
  assert.deepEqual(Object.keys(platoon).sort(), [
    "discord",
    "logo",
    "members",
    "name",
    "pitch",
    "platform",
    "playstyles",
    "region"
  ]);
  assert.equal(platoon.name, "Bad Company");
  assert.equal(platoon.discord, "https://discord.gg/Badcompanyclan");
  assert.equal(fields.normalizeDiscordInvite(platoon.discord), "https://discord.gg/Badcompanyclan");
  assert.equal(discord.extractCode(platoon.discord), "Badcompanyclan");
  assert.equal(platoon.region, "EU");
  assert.equal(fields.regionById(platoon.region).label, "Europe");
  assert.equal(platoon.platform, "Crossplay");
  assert.equal(fields.PLATFORMS.includes(platoon.platform), true);
  assert.equal(platoon.playstyles.length, 1);
  assert.equal(platoon.playstyles[0], "Casual");
  assert.equal(fields.PLAYSTYLES.includes("Casual"), true);
  assert.equal(platoon.members, 200);
  assert.equal(fields.validatePlatoon({
    name: platoon.name,
    discord: platoon.discord,
    logo: "",
    region: platoon.region,
    platform: platoon.platform,
    playstyles: platoon.playstyles,
    members: 200,
    pitch: platoon.pitch,
    contact: "leader",
    rules: true
  }).ok, true);
  assert.equal(platoon.pitch, pitch);
  assert.equal(platoon.logo, "/assets/platoons/bad-company.png");
  assert.equal(fields.displayLogo(platoon.logo), "/assets/platoons/bad-company.png");
  assert.equal(platoon.featured, undefined);
  assert.equal(platoon.sponsor, undefined);
  assert.equal(platoon.slug, undefined);
  assert.equal(platoon.roster, undefined);
  assert.equal(platoon.announcements, undefined);
  assert.equal(platoon.featuredVideos, undefined);

  const entry = slugApi.findBySlug(listed, "bad-company");
  assert.ok(entry);
  assert.equal(entry.slug, "bad-company");
  const model = render.modelFrom(entry, fields, discord);
  assert.equal(model.invite, "https://discord.gg/Badcompanyclan");
  assert.equal(model.code, "Badcompanyclan");
  assert.equal(model.logo, "/assets/platoons/bad-company.png");
  assert.equal(model.members, 200);
  assert.equal(model.regionLabel, "🇪🇺 Europe");
  assert.equal(model.platform, "Crossplay");
  assert.equal(model.playstyles.length, 1);
  assert.equal(model.playstyles[0], "Casual");
  assert.deepEqual(model.roster, []);
  assert.deepEqual(model.announcements, []);
  assert.deepEqual(model.featuredVideos, []);
  assert.equal(model.url, "https://www.hllrallypoint.com/platoons/bad-company");

  const html = render.renderBody(model);
  assert.match(html, /class="platoon-page-logo platoon-logo-custom"/);
  assert.match(html, /src="\/assets\/platoons\/bad-company\.png"/);
  assert.doesNotMatch(html, /src="\/emblem\.svg"/);
  assert.match(html, /Europe/);
  assert.match(html, /Crossplay/);
  assert.match(html, /200 listed members/);
  assert.match(html, /<ul class="tags"><li>Casual<\/li><\/ul>/);
  assert.match(html, /Provide a fun, welcoming, and inclusive environment for all members\./);
  assert.match(html, /ensure every member has someone to play with\./);
  assert.match(html, /href="https:\/\/discord\.gg\/Badcompanyclan"/);
  assert.match(html, /data-discord-code="Badcompanyclan"/);
  assert.match(html, /Join Discord/);
  assert.match(html, /Get your Rally Point badge/);
  assert.doesNotMatch(html, /Member Roster/);
  assert.doesNotMatch(html, /Platoon Announcements/);
  assert.doesNotMatch(html, /Featured Gameplay Highlights/);
  assert.doesNotMatch(html, /presented by/);
  assert.doesNotMatch(html, /week-badge/);
  assert.doesNotMatch(html, /Platoon of the Week/);

  const template = read("platoon.html");
  const page = platoonPage._pageFor(listed, "bad-company", template);
  assert.equal(page.status, 200);
  assert.match(page.html, /<title>Bad Company \| Hell Let Loose Platoon<\/title>/);
  assert.match(page.html, /rel="canonical" href="https:\/\/www\.hllrallypoint\.com\/platoons\/bad-company"/);
  assert.match(page.html, /content="index, follow"/);
  assert.match(page.html, /"@type":"Organization"/);
  assert.match(page.html, /https:\/\/discord\.gg\/Badcompanyclan/);
  assert.match(page.html, /Provide a fun, welcoming, and inclusive environment for all members\./);
  assert.match(page.html, /<li>Casual<\/li>/);
  assert.match(page.html, /class="platoon-page-logo platoon-logo-custom"/);
  assert.match(page.html, /<img src="\/assets\/platoons\/bad-company\.png" alt="" width="76" height="76" decoding="async">/);
  assert.doesNotMatch(page.html, /src="\/emblem\.svg"/);
  assert.doesNotMatch(page.html, /<!--platoon-body-->/);

  const meta = render.metaFor(model);
  assert.match(meta.title, /Bad Company/);
  assert.equal(meta.url, "https://www.hllrallypoint.com/platoons/bad-company");
  assert.equal(meta.robots, "index, follow");
  assert.ok(meta.description.length > 40 && meta.description.length <= 160);

  const urls = sitemap._urlsFor(listed);
  assert.ok(urls.includes("https://www.hllrallypoint.com/platoons/bad-company"));
  const xml = sitemap._xmlFor(urls);
  assert.match(xml, /<loc>https:\/\/www\.hllrallypoint\.com\/platoons\/bad-company<\/loc>/);
});

test("The 437 Husky Squadron matches the directory schema and renders its detail page", function () {
  const listed = loadPlatoons();
  const platoon = listed[6];
  const pitch = "Tight and very welcoming group. Run by OG HLL Vets. Northwest coast based. 420 and alcohol friendly. Comp experienced. Leagues; ICL, VCL currently 3rd place. Not strict, no ranks imposed on gamertag. No training demanded. Free speech protected, life comes first. 21+ Mature Group";
  assert.equal(listed[0].name, "2nd Ranger Battalion");
  assert.equal(listed[1].name, "Marine Combat Reconnaissance");
  assert.equal(listed[2].name, "Hellbound Battalion");
  assert.equal(listed[3].name, "6th Armoured Division");
  assert.equal(listed[4].name, "THE 504TH DEVILS");
  assert.equal(listed[5].name, "Bad Company");
  assert.deepEqual(Object.keys(platoon).sort(), [
    "discord",
    "logo",
    "members",
    "name",
    "pitch",
    "platform",
    "playstyles",
    "region"
  ]);
  assert.equal(platoon.name, "The 437 Husky Squadron");
  assert.equal(platoon.discord, "https://discord.com/invite/tGyxPR3JUp");
  assert.equal(fields.normalizeDiscordInvite(platoon.discord), "https://discord.com/invite/tGyxPR3JUp");
  assert.equal(discord.extractCode(platoon.discord), "tGyxPR3JUp");
  assert.equal(platoon.region, "NA");
  assert.equal(fields.regionById(platoon.region).label, "North America");
  assert.equal(platoon.platform, "Crossplay");
  assert.equal(fields.PLATFORMS.includes(platoon.platform), true);
  assert.equal(platoon.playstyles.length, 4);
  assert.equal(platoon.playstyles[0], "Competitive");
  assert.equal(platoon.playstyles[1], "Casual");
  assert.equal(platoon.playstyles[2], "Milsim");
  assert.equal(platoon.playstyles[3], "Training/New Player Friendly");
  platoon.playstyles.forEach(function (style) {
    assert.equal(fields.PLAYSTYLES.includes(style), true);
  });
  assert.equal(platoon.members, 100);
  assert.equal(fields.validatePlatoon({
    name: platoon.name,
    discord: platoon.discord,
    logo: "",
    region: platoon.region,
    platform: platoon.platform,
    playstyles: platoon.playstyles,
    members: 100,
    pitch: platoon.pitch,
    contact: "leader",
    rules: true
  }).ok, true);
  assert.equal(platoon.pitch, pitch);
  assert.equal(platoon.logo, "/assets/platoons/the-437-husky-squadron.png");
  assert.equal(fields.displayLogo(platoon.logo), "/assets/platoons/the-437-husky-squadron.png");
  assert.equal(platoon.featured, undefined);
  assert.equal(platoon.sponsor, undefined);
  assert.equal(platoon.slug, undefined);
  assert.equal(platoon.roster, undefined);
  assert.equal(platoon.announcements, undefined);
  assert.equal(platoon.featuredVideos, undefined);

  const entry = slugApi.findBySlug(listed, "the-437-husky-squadron");
  assert.ok(entry);
  assert.equal(entry.slug, "the-437-husky-squadron");
  const model = render.modelFrom(entry, fields, discord);
  assert.equal(model.invite, "https://discord.com/invite/tGyxPR3JUp");
  assert.equal(model.code, "tGyxPR3JUp");
  assert.equal(model.logo, "/assets/platoons/the-437-husky-squadron.png");
  assert.equal(model.members, 100);
  assert.equal(model.regionLabel, "🇺🇸 North America");
  assert.equal(model.platform, "Crossplay");
  assert.equal(model.playstyles.length, 4);
  assert.equal(model.playstyles[0], "Competitive");
  assert.equal(model.playstyles[1], "Casual");
  assert.equal(model.playstyles[2], "Milsim");
  assert.equal(model.playstyles[3], "Training/New Player Friendly");
  assert.deepEqual(model.roster, []);
  assert.deepEqual(model.announcements, []);
  assert.deepEqual(model.featuredVideos, []);
  assert.equal(model.url, "https://www.hllrallypoint.com/platoons/the-437-husky-squadron");

  const html = render.renderBody(model);
  assert.match(html, /class="platoon-page-logo platoon-logo-custom"/);
  assert.match(html, /src="\/assets\/platoons\/the-437-husky-squadron\.png"/);
  assert.doesNotMatch(html, /src="\/emblem\.svg"/);
  assert.match(html, /North America/);
  assert.match(html, /Crossplay/);
  assert.match(html, /100 listed members/);
  assert.match(html, /<ul class="tags"><li>Competitive<\/li><li>Casual<\/li><li>Milsim<\/li><li>Training\/New Player Friendly<\/li><\/ul>/);
  assert.match(html, /Tight and very welcoming group\./);
  assert.match(html, /21\+ Mature Group/);
  assert.match(html, /href="https:\/\/discord\.com\/invite\/tGyxPR3JUp"/);
  assert.match(html, /data-discord-code="tGyxPR3JUp"/);
  assert.match(html, /Join Discord/);
  assert.match(html, /Get your Rally Point badge/);
  assert.doesNotMatch(html, /Member Roster/);
  assert.doesNotMatch(html, /Platoon Announcements/);
  assert.doesNotMatch(html, /Featured Gameplay Highlights/);
  assert.doesNotMatch(html, /presented by/);
  assert.doesNotMatch(html, /week-badge/);
  assert.doesNotMatch(html, /Platoon of the Week/);

  const template = read("platoon.html");
  const page = platoonPage._pageFor(listed, "the-437-husky-squadron", template);
  assert.equal(page.status, 200);
  assert.match(page.html, /<title>The 437 Husky Squadron \| Hell Let Loose Platoon<\/title>/);
  assert.match(page.html, /rel="canonical" href="https:\/\/www\.hllrallypoint\.com\/platoons\/the-437-husky-squadron"/);
  assert.match(page.html, /content="index, follow"/);
  assert.match(page.html, /"@type":"Organization"/);
  assert.match(page.html, /https:\/\/discord\.com\/invite\/tGyxPR3JUp/);
  assert.match(page.html, /Tight and very welcoming group\./);
  assert.match(page.html, /<li>Competitive<\/li>/);
  assert.match(page.html, /<li>Casual<\/li>/);
  assert.match(page.html, /<li>Milsim<\/li>/);
  assert.match(page.html, /<li>Training\/New Player Friendly<\/li>/);
  assert.match(page.html, /class="platoon-page-logo platoon-logo-custom"/);
  assert.match(page.html, /<img src="\/assets\/platoons\/the-437-husky-squadron\.png" alt="" width="76" height="76" decoding="async">/);
  assert.doesNotMatch(page.html, /src="\/emblem\.svg"/);
  assert.doesNotMatch(page.html, /<!--platoon-body-->/);

  const meta = render.metaFor(model);
  assert.match(meta.title, /The 437 Husky Squadron/);
  assert.equal(meta.url, "https://www.hllrallypoint.com/platoons/the-437-husky-squadron");
  assert.equal(meta.robots, "index, follow");
  assert.ok(meta.description.length > 40 && meta.description.length <= 160);

  const urls = sitemap._urlsFor(listed);
  assert.ok(urls.includes("https://www.hllrallypoint.com/platoons/the-437-husky-squadron"));
  const xml = sitemap._xmlFor(urls);
  assert.match(xml, /<loc>https:\/\/www\.hllrallypoint\.com\/platoons\/the-437-husky-squadron<\/loc>/);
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
  assert.equal(PAGES.length, 18);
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
  assert.match(sw, /rallypoint-v46/);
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

test("member counts accept 10000 and the homepage lists Shorts instead of Regions", function () {
  const listed = loadPlatoons();
  assert.equal(listed[0].members, 250);
  assert.equal(listed[1].members, 45);
  assert.equal(listed[2].members, 20);
  assert.equal(listed[3].members, 215);
  assert.equal(listed[4].members, 2951);
  assert.equal(listed[5].members, 200);
  assert.equal(listed[6].members, 100);
  assert.equal(listed.reduce(function (sum, platoon) { return sum + platoon.members; }, 0), 3781);
  assert.equal(fields.LIMITS.members, 10000);
  const listing = {
    name: "Example Rifles",
    discord: "https://discord.gg/example",
    logo: "",
    region: "NA",
    platform: "PC",
    playstyles: ["Casual"],
    pitch: "Evening ops for new players.",
    contact: "leader",
    rules: true
  };
  assert.equal(fields.validatePlatoon(Object.assign({}, listing, { members: 2951 })).ok, true);
  assert.equal(fields.validatePlatoon(Object.assign({}, listing, { members: 10000 })).ok, true);
  assert.equal(fields.validatePlatoon(Object.assign({}, listing, { members: 10001 })).errors.members, "Enter an approximate member count from 1 to 10000.");
  assert.match(read("signup.html"), /name="members"[^>]*max="10000"/);
  assert.match(read("lib/platoon-fields.js"), /members > LIMITS\.members/);
  assert.doesNotMatch(read("lib/platoon-fields.js"), /1 to 999/);
  assert.doesNotMatch(read("signup.html"), /max="999"/);

  const clips = require("../js/clips");
  assert.equal(clips.shortsCount(), 18);
  assert.equal(clips.shortsCount([
    { youtubeId: "C2dgJBvbPEU", title: "Poor Little Fella!", creator: "HeHateMe#9836" },
    { youtubeId: "xUTdXeBEu5E", title: "Road Raging Bastard!", creator: "HeHateMe#9836" }
  ]), 2);
  assert.equal(clips.shortsCount([
    { youtubeId: "C2dgJBvbPEU", title: "Poor Little Fella!", creator: "HeHateMe#9836", format: "short" },
    { youtubeId: "M0ckClip123", title: "Landscape clip", creator: "MockSoldier#1111" }
  ]), 1);

  const directory = read("directory.js");
  assert.match(directory, /stat\("Platoons", platoons\.length\)/);
  assert.match(directory, /stat\("Soldiers listed", members\)/);
  assert.match(directory, /stat\("Shorts", shorts\)/);
  assert.doesNotMatch(directory, /stat\("Regions"/);
  const index = read("index.html");
  assert.ok(index.indexOf('src="js/clips.js"') < index.indexOf('src="directory.js"'));
  assert.match(index, /id="stats-bar"/);

  const css = read("style.css");
  assert.match(css, /\.rally-launcher \{[^}]*border-radius:\s*50%/);
  assert.match(css, /\.rally-launcher \{[^}]*width:\s*52px/);
  assert.match(css, /\.rally-launcher-icon \{ display: block; \}/);
  assert.match(read("rally-bot.js"), /title="' \+ launcherLabel \+ '"/);
  assert.match(read("rally-bot.js"), /aria-label="' \+ launcherLabel \+ '"/);
});
