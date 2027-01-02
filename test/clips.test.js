const { describe, test, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const clipHandler = require("../api/submit-clip");
const fields = require("../lib/clip-fields");
const clips = require("../js/clips");
const playerPage = require("../api/player-page");
const platoonPage = require("../api/platoon-page");
const sitemap = require("../api/sitemap");
const loadPlatoons = require("../lib/load-platoons");

const root = path.join(__dirname, "..");
const HOOK = "https://discord.com/api/webhooks/123456789012345678/clipTokenSecretValue";
const originalFetch = global.fetch;

const SHORTS = [
  { youtubeId: "fuaQDS8qRqM", title: "Painting the walls red!", date: "2027-01-02", views: 990 },
  { youtubeId: "6kzqkeYZfLc", title: "2nd Rangers for the win!", date: "2027-01-01", views: 198 },
  { youtubeId: "0SKG0Eo-Kzk", title: "No Flanky Flanky!", date: "2026-12-31", views: 15 },
  { youtubeId: "KcJVAdXG7Lw", title: "Can you see the enemy?", date: "2026-12-31", views: 1064 },
  { youtubeId: "iNE1kmlVy5M", title: "December 30, 2026", date: "2026-12-30", views: 1146 },
  { youtubeId: "68l9MSrmVdk", title: "Hipfire Headshot!", date: "2026-12-30", views: 1024 },
  { youtubeId: "r-1O32XUhec", title: "Not On My Watch!", date: "2026-12-29", views: 915 },
  { youtubeId: "ABOacXI8TBg", title: "Supply Truck & Commander Eliminated!", date: "2026-12-28", views: 770 },
  { youtubeId: "8YfYbVLz4ZE", title: "MG Covering Push!", date: "2026-12-28", views: 659 },
  { youtubeId: "9fODaIhT_A4", title: "MG Effective!", date: "2026-12-27", views: 1243 },
  { youtubeId: "IaAa0HDk3eA", title: "Using MG Like a Sniper!", date: "2026-12-27", views: 1243 },
  { youtubeId: "3c5Dw6Kra-Y", title: "All but one! Garrison Marked.", date: "2026-12-27", views: 1088 },
  { youtubeId: "64oDOBorkgw", title: "Pure Chaos! Enemy Advancing!", date: "2026-12-26", views: 1213 },
  { youtubeId: "0Ln0dLit4Ic", title: "The Hunter Becomes The Hunted", date: "2026-12-25", views: 1175 },
  { youtubeId: "C2dgJBvbPEU", title: "Poor Little Fella!", date: "2026-12-25", views: 78 },
  { youtubeId: "xUTdXeBEu5E", title: "Road Raging Bastard!", date: "2026-12-25", views: 1342 },
  { youtubeId: "vjZQDEb36Zk", title: "Found Their Garrison!", date: "2026-12-25", views: 1424 },
  { youtubeId: "ewTA4QBzwkE", title: "Squad & Outpost Deleted!", date: "2026-12-25", views: 1298 },
  { youtubeId: "oL7xjFcZulk", title: "MG Trench Cleanup On Aisle #4", date: "2026-12-24", views: 728 },
  { youtubeId: "3QSsqkh0GP8", title: "It's All About Them Angles!", date: "2026-12-24", views: 1120 },
  { youtubeId: "fwpF_4khRVE", title: "Harry! You're Alive, But You're A Horrible Shot!", date: "2026-12-24", views: 1249 },
  { youtubeId: "TuAuCGE8vGI", title: "ping ping!", date: "2026-12-24", views: 1265 },
  { youtubeId: "N_5EO5dsr7Q", title: "MG Hip Fire Cleanup!", date: "2026-12-24", views: 1253 },
  { youtubeId: "v9NzTvjcbyM", title: "Flank Denied! Go Around!", date: "2026-12-23", views: 1112 }
];

const REAL_IDS = SHORTS.map(function (clip) { return clip.youtubeId; });

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function invoke(handler, { method, body, ip }) {
  const req = {
    method: method || "POST",
    body: body,
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": ip || "203.0.113.80"
    },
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

function clipBody(overrides) {
  return Object.assign({
    gamerTag: "HeHateMe#9836",
    youtubeUrl: "https://www.youtube.com/watch?v=zbWsFUEG0uY",
    title: "Hell Let Loose MG Clip",
    platoon: "",
    category: "General highlight",
    notes: "A short machine-gun clip.",
    company: ""
  }, overrides || {});
}

describe("submit-clip endpoint", { concurrency: false }, function () {
beforeEach(function () {
  clipHandler._resetForTests();
  delete process.env.DISCORD_WEBHOOK_URL;
});

afterEach(function () {
  delete process.env.DISCORD_WEBHOOK_URL;
  global.fetch = originalFetch;
});

test("GET /api/submit-clip is open when the submissions webhook is set", async function () {
  process.env.DISCORD_WEBHOOK_URL = HOOK;
  const result = await invoke(clipHandler, { method: "GET" });
  assert.equal(result.statusCode, 200);
  assert.deepEqual(result.payload, { ok: true, open: true });
});

test("clip submit stays closed without a Discord webhook and does not call out", async function () {
  let calls = 0;
  global.fetch = async function () { calls += 1; return { ok: true, status: 204 }; };
  const result = await invoke(clipHandler, { method: "GET", ip: "203.0.113.81" });
  assert.equal(result.statusCode, 503);
  assert.equal(result.payload.open, false);
  assert.equal(calls, 0);
  assert.equal(JSON.stringify(result.payload).includes("discord.com/api/webhooks"), false);
});

test("a valid clip posts a Discord embed with the YouTube ID and hides the webhook", async function () {
  process.env.DISCORD_WEBHOOK_URL = HOOK;
  let captured = null;
  global.fetch = async function (url, options) {
    captured = { url: url, options: options };
    return { ok: true, status: 204 };
  };
  const result = await invoke(clipHandler, {
    body: clipBody({
      youtubeUrl: "https://www.youtube.com/watch?v=zbWsFUEG0uY&t=12",
      platoon: "example-rifles",
      category: "Best Tank Kill"
    }),
    ip: "203.0.113.82"
  });
  assert.equal(result.statusCode, 200);
  assert.match(result.payload.message, /player profile/);
  assert.equal(captured.url, HOOK);
  const embed = JSON.parse(captured.options.body).embeds[0];
  assert.equal(embed.url, "https://www.youtube.com/watch?v=zbWsFUEG0uY");
  assert.equal(embed.fields.find(function (field) { return field.name === "YouTube ID"; }).value, "zbWsFUEG0uY");
  assert.match(embed.fields.find(function (field) { return field.name === "Gamer tag"; }).value, /HeHateMe#9836/);
  assert.match(embed.fields.find(function (field) { return field.name === "Add to js\/clips.js after approval"; }).value, /"platoonSlug":"example-rifles"/);
  assert.equal(JSON.stringify(result.payload).includes("clipTokenSecretValue"), false);
  assert.equal(JSON.stringify(result.payload).includes(HOOK), false);
});

test("watch, youtu.be, shorts, and a raw id all extract the same YouTube id", function () {
  [
    "https://www.youtube.com/watch?v=zbWsFUEG0uY",
    "https://youtu.be/zbWsFUEG0uY",
    "https://www.youtube.com/shorts/zbWsFUEG0uY",
    "https://m.youtube.com/watch?v=zbWsFUEG0uY",
    "zbWsFUEG0uY"
  ].forEach(function (input) {
    assert.equal(fields.youtubeIdFrom(input), "zbWsFUEG0uY", input);
  });
  ["https://vimeo.com/123456789", "https://www.youtube.com/watch?v=short", "not a url", "https://evil.example/watch?v=zbWsFUEG0uY", ""].forEach(function (input) {
    assert.equal(fields.youtubeIdFrom(input), "", input);
  });
});

test("invalid clip posts are rejected and do not call Discord", async function () {
  process.env.DISCORD_WEBHOOK_URL = HOOK;
  let calls = 0;
  global.fetch = async function () { calls += 1; return { ok: true, status: 204 }; };
  const missing = await invoke(clipHandler, {
    body: clipBody({ gamerTag: " ", youtubeUrl: "", title: "" }),
    ip: "203.0.113.83"
  });
  assert.equal(missing.statusCode, 400);
  assert.match(missing.payload.fields.gamerTag, /gamer tag/);
  assert.match(missing.payload.fields.youtubeUrl, /YouTube/);
  assert.match(missing.payload.fields.title, /title/);

  const badUrl = await invoke(clipHandler, {
    body: clipBody({ youtubeUrl: "https://vimeo.com/123456789" }),
    ip: "203.0.113.84"
  });
  assert.equal(badUrl.statusCode, 400);
  assert.match(badUrl.payload.fields.youtubeUrl, /YouTube/);

  const badCategory = await invoke(clipHandler, {
    body: clipBody({ category: "Best made-up category" }),
    ip: "203.0.113.85"
  });
  assert.equal(badCategory.statusCode, 400);
  assert.match(badCategory.payload.fields.category, /category/);
  assert.equal(calls, 0);
});

test("honeypot clip submissions look successful and do not call Discord", async function () {
  process.env.DISCORD_WEBHOOK_URL = HOOK;
  let calls = 0;
  global.fetch = async function () { calls += 1; return { ok: true, status: 204 }; };
  const result = await invoke(clipHandler, {
    body: clipBody({ company: "https://spam.example" }),
    ip: "203.0.113.86"
  });
  assert.equal(result.statusCode, 200);
  assert.equal(result.payload.ok, true);
  assert.equal(calls, 0);
});

test("a platoon name is not stored as a slug in the approval snippet", async function () {
  process.env.DISCORD_WEBHOOK_URL = HOOK;
  let captured = null;
  global.fetch = async function (url, options) {
    captured = JSON.parse(options.body).embeds[0];
    return { ok: true, status: 204 };
  };
  const result = await invoke(clipHandler, {
    body: clipBody({ platoon: "Example Rifles", youtubeUrl: "youtu.be/OefXpv3bq_w" }),
    ip: "203.0.113.87"
  });
  assert.equal(result.statusCode, 200);
  const snippet = captured.fields.find(function (field) { return field.name === "Add to js/clips.js after approval"; }).value;
  assert.equal(snippet.includes("platoonSlug"), false);
  assert.match(captured.fields.find(function (field) { return field.name === "Platoon note"; }).value, /directory slug/);
  assert.equal(captured.fields.find(function (field) { return field.name === "YouTube ID"; }).value, "OefXpv3bq_w");
});
});

test("the shared clip list is the twenty-four real HeHateMe Shorts and invents nothing", function () {
  const list = clips.clips();
  const listed = loadPlatoons();
  assert.equal(listed.length, 7);
  assert.equal(listed[0].name, "2nd Ranger Battalion");
  assert.equal(listed[1].name, "Marine Combat Reconnaissance");
  assert.equal(listed[2].name, "Hellbound Battalion");
  assert.equal(listed[3].name, "6th Armoured Division");
  assert.equal(listed[4].name, "THE 504TH DEVILS");
  assert.equal(listed[5].name, "Bad Company");
  assert.equal(listed[6].name, "The 437 Husky Squadron");
  assert.equal(listed[0].featuredVideos, undefined);
  assert.equal(listed[1].featuredVideos, undefined);
  assert.equal(listed[2].featuredVideos, undefined);
  assert.equal(listed[3].featuredVideos, undefined);
  assert.equal(listed[4].featuredVideos, undefined);
  assert.equal(listed[5].featuredVideos, undefined);
  assert.equal(listed[6].featuredVideos, undefined);
  assert.equal(list.length, 24);
  assert.equal(clips.shortsCount(), 24);
  assert.deepEqual(list.map(function (clip) { return clip.youtubeId; }), REAL_IDS);
  assert.equal(new Set(REAL_IDS).size, REAL_IDS.length);
  list.forEach(function (clip, index) {
    assert.equal(clip.creator, "HeHateMe#9836");
    assert.equal(clip.platoonSlug, undefined);
    assert.equal(clip.title, SHORTS[index].title);
    assert.equal(clip.date, SHORTS[index].date);
    assert.equal(clip.views, SHORTS[index].views);
    assert.equal(clip.format, "short");
    assert.equal(clips.isShortClip(clip), true);
    assert.deepEqual(clips.normalize(clip), clip);
  });
  assert.equal(clips.normalize({ youtubeId: "C2dgJBvbPEU", title: "Poor Little Fella!", creator: "HeHateMe#9836", isShort: true }).format, "short");
  assert.equal(clips.normalize({ youtubeId: "M0ckClip123", title: "Landscape clip", creator: "MockSoldier#1111" }).format, undefined);
  assert.equal(clips.playerPath("HeHateMe#9836"), "/players/hehateme-9836");
  assert.doesNotMatch(read("videos.js"), /C2dgJBvbPEU/);
  assert.match(read("videos.html"), /id="submit-clip"/);
  assert.match(read("videos.html"), /api\/submit-clip|submit-clip\.js/);
  assert.match(read("videos.html"), /data-video-grid/);
  assert.match(read("videos.html"), /src="js\/clips\.js"/);
  assert.match(read("videos.html"), /Watch YouTube Shorts from HeHateMe/);
  assert.doesNotMatch(read("videos.html"), /machine-gun clips/);
  assert.match(read("hehateme.html"), /videos\.html#submit-clip/);
  assert.match(read("sw.js"), /rallypoint-v49/);
  assert.doesNotMatch(read("sw.js"), /rallypoint-v31/);
  assert.match(read("sw.js"), /\/js\/clips\.js/);
  assert.match(read("sw.js"), /\/submit-clip\.js/);
  assert.match(read("sw.js"), /\/player\.html/);
  const sw = read("sw.js");
  const networkFirst = sw.slice(sw.indexOf("if (url.pathname.endsWith('/platoons.js')"), sw.indexOf("event.respondWith(fromCache(request)"));
  assert.match(networkFirst, /platoons\.js/);
  assert.match(networkFirst, /partners\.js/);
  assert.doesNotMatch(networkFirst, /clips\.js/);
  assert.match(sw, /fromCache\(request\)\.then\(cached => \{\s*if \(cached\) return cached;/);
  assert.match(read("index.html"), /google-site-verification" content="QJqSp8S0Hedd3AGERfsPe7Z9ewYwaqTA9mX49iHe_0k"/);
  assert.doesNotMatch(read("api/submit-clip.js"), /discord\.com\/api\/webhooks\/\d+/);
});

test("every approved Short renders a vertical thumbnail, shorts link, and nocookie embed id", function () {
  const list = clips.clips();
  const feed = clips.renderFeed(list);
  assert.equal((feed.match(/class="video-card is-short"/g) || []).length, 24);
  REAL_IDS.forEach(function (id, index) {
    assert.match(feed, new RegExp('data-youtube-id="' + id + '"'));
    assert.match(feed, new RegExp("https://i\\.ytimg\\.com/vi/" + id + "/oar2\\.jpg"));
    assert.match(feed, new RegExp("https://www\\.youtube\\.com/shorts/" + id));
    assert.doesNotMatch(feed, new RegExp("https://www\\.youtube\\.com/watch\\?v=" + id));
    assert.equal(list[index].youtubeId, id);
    assert.equal(clips.watchUrl(list[index]), "https://www.youtube.com/shorts/" + id);
    assert.equal(clips.thumbUrl(list[index]), "https://i.ytimg.com/vi/" + id + "/oar2.jpg");
  });
  assert.match(feed, /data-youtube-id="v9NzTvjcbyM"/);
  assert.match(feed, /width="720" height="1280"/);
  assert.match(read("videos.js"), /youtube-nocookie\.com\/embed\/" \+ id/);
  assert.match(read("style.css"), /\.video-card\.is-short \.video-frame \{ aspect-ratio: 9 \/ 16; \}/);
  const homepage = clips.renderFeed(list.slice(0, 3));
  REAL_IDS.slice(0, 3).forEach(function (id) {
    assert.match(homepage, new RegExp(id));
  });
  REAL_IDS.slice(3).forEach(function (id) {
    assert.doesNotMatch(homepage, new RegExp(id));
  });
});

test("one approved clip shows on the feed, the player page, and the platoon HQ", function () {
  const mock = {
    youtubeId: "M0ckClip123",
    title: "Mock <Hill> Push",
    creator: "MockSoldier#1111",
    platoonSlug: "mock-rifles",
    category: "Best Tank Kill"
  };
  const rosterPlatoon = {
    name: "Roster Rifles",
    slug: "roster-rifles",
    discord: "https://discord.gg/RosterRifles",
    region: "EU",
    platform: "PC",
    playstyles: ["Milsim"],
    members: 4,
    pitch: "Roster company.",
    roster: [{ gamerTag: "MockSoldier#1111", role: "Rifle" }]
  };
  const hqPlatoon = {
    name: "Mock Rifles",
    slug: "mock-rifles",
    discord: "https://discord.gg/MockRifles",
    region: "NA",
    platform: "PC",
    playstyles: ["Casual"],
    members: 6,
    pitch: "Evening ops."
  };

  const feed = clips.renderFeed([mock]);
  assert.match(feed, /Mock &lt;Hill&gt; Push/);
  assert.doesNotMatch(feed, /Mock <Hill>/);
  assert.match(feed, /href="\/players\/mocksoldier-1111"/);
  assert.match(feed, /href="\/platoons\/mock-rifles"/);
  assert.match(feed, /class="platoon-badge"/);
  assert.match(feed, /M0ckClip123/);
  assert.match(feed, /class="video-card"/);
  assert.doesNotMatch(feed, /class="video-card is-short"/);
  assert.match(feed, /https:\/\/www\.youtube\.com\/watch\?v=M0ckClip123/);
  assert.match(feed, /https:\/\/i\.ytimg\.com\/vi\/M0ckClip123\/hqdefault\.jpg/);

  const playerTemplate = read("player.html");
  const player = playerPage._pageFor([mock], [rosterPlatoon], "mocksoldier-1111", playerTemplate);
  assert.equal(player.status, 200);
  assert.match(player.html, /content="index, follow"/);
  assert.doesNotMatch(player.html, /content="noindex"/);
  assert.match(player.html, /M0ckClip123/);
  assert.match(player.html, /Mock &lt;Hill&gt; Push/);
  assert.match(player.html, /\/platoons\/mock-rifles/);
  assert.match(player.html, /\/platoons\/roster-rifles/);
  assert.match(player.html, /Roster Rifles/);
  assert.match(player.html, /data-rendered="server"/);

  const missing = playerPage._pageFor([mock], [], "nobody-here", playerTemplate);
  assert.equal(missing.status, 404);
  assert.match(missing.html, /content="noindex"/);
  assert.match(missing.html, /Player not listed/);
  assert.doesNotMatch(missing.html, /M0ckClip123/);

  const platoonTemplate = read("platoon.html");
  const hq = platoonPage._pageFor([hqPlatoon], "mock-rifles", platoonTemplate, [mock]);
  assert.equal(hq.status, 200);
  assert.match(hq.html, /Featured Gameplay Highlights/);
  assert.match(hq.html, /M0ckClip123/);
  assert.match(hq.html, /MockSoldier#1111/);
  assert.match(hq.html, /href="\/players\/mocksoldier-1111"/);

  const duplicated = Object.assign({}, hqPlatoon, {
    featuredVideos: [{ youtubeId: "M0ckClip123", title: "From the platoon", creator: "MockSoldier#1111" }]
  });
  const once = platoonPage._pageFor([duplicated], "mock-rifles", platoonTemplate, [mock]);
  assert.equal((once.html.match(/class="highlight-card"/g) || []).length, 1);
  assert.match(once.html, /From the platoon/);

  const rosterOnly = platoonPage._pageFor([rosterPlatoon], "roster-rifles", platoonTemplate, [mock]);
  assert.doesNotMatch(rosterOnly.html, /Featured Gameplay Highlights/);
  assert.doesNotMatch(rosterOnly.html, /M0ckClip123/);

  const invented = platoonPage._pageFor([], "mock-rifles", platoonTemplate, [mock]);
  assert.equal(invented.status, 404);
  assert.match(invented.html, /content="noindex"/);
});

test("the founder player page lists his real clips and the sitemap can name it", function () {
  const list = clips.clips();
  const page = playerPage._pageFor(list, [], "hehateme-9836", read("player.html"));
  assert.equal(page.status, 200);
  assert.match(page.html, /HeHateMe#9836/);
  assert.match(page.html, /24 approved clips/);
  REAL_IDS.forEach(function (id) {
    assert.match(page.html, new RegExp(id));
    assert.match(page.html, new RegExp("https://i\\.ytimg\\.com/vi/" + id + "/oar2\\.jpg"));
    assert.match(page.html, new RegExp("https://www\\.youtube\\.com/shorts/" + id));
  });
  assert.match(page.html, /500\+ views/);
  assert.match(page.html, /1K\+ views/);
  assert.doesNotMatch(page.html, /78 views/);
  const firstNew = page.html.indexOf("fuaQDS8qRqM");
  const firstOld = page.html.indexOf("v9NzTvjcbyM");
  assert.ok(firstNew > -1 && firstOld > firstNew);
  assert.match(page.html, /No platoon is listed on these clips yet/);
  const urls = sitemap._urlsFor([], list);
  assert.ok(urls.includes("https://www.hllrallypoint.com/players/hehateme-9836"));
  assert.equal(sitemap._urlsFor([]).length, 18);
});
