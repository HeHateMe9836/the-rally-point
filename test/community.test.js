const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const qr = require("../scripts/qr-mark");
const render = require("../lib/platoon-render");
const fields = require("../lib/platoon-fields");
const discord = require("../lib/discord-invite");
const slugApi = require("../lib/platoon-slug");
const loadPlatoons = require("../lib/load-platoons");
const platoonPage = require("../api/platoon-page");
const sitemap = require("../api/sitemap");

const root = path.join(__dirname, "..");

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

const CLIPS = [
  ["fuaQDS8qRqM", "Painting the walls red!"],
  ["6kzqkeYZfLc", "2nd Rangers for the win!"],
  ["0SKG0Eo-Kzk", "No Flanky Flanky!"],
  ["KcJVAdXG7Lw", "Can you see the enemy?"],
  ["iNE1kmlVy5M", "December 30, 2026"],
  ["68l9MSrmVdk", "Hipfire Headshot!"],
  ["r-1O32XUhec", "Not On My Watch!"],
  ["ABOacXI8TBg", "Supply Truck & Commander Eliminated!"],
  ["8YfYbVLz4ZE", "MG Covering Push!"],
  ["9fODaIhT_A4", "MG Effective!"],
  ["IaAa0HDk3eA", "Using MG Like a Sniper!"],
  ["3c5Dw6Kra-Y", "All but one! Garrison Marked."],
  ["64oDOBorkgw", "Pure Chaos! Enemy Advancing!"],
  ["0Ln0dLit4Ic", "The Hunter Becomes The Hunted"],
  ["C2dgJBvbPEU", "Poor Little Fella!"],
  ["xUTdXeBEu5E", "Road Raging Bastard!"],
  ["vjZQDEb36Zk", "Found Their Garrison!"],
  ["ewTA4QBzwkE", "Squad & Outpost Deleted!"],
  ["oL7xjFcZulk", "MG Trench Cleanup On Aisle #4"],
  ["3QSsqkh0GP8", "It's All About Them Angles!"],
  ["fwpF_4khRVE", "Harry! You're Alive, But You're A Horrible Shot!"],
  ["TuAuCGE8vGI", "ping ping!"],
  ["N_5EO5dsr7Q", "MG Hip Fire Cleanup!"],
  ["v9NzTvjcbyM", "Flank Denied! Go Around!"]
];

test("the frontline QR is a local asset and decodes to the site", function () {
  const svg = read("join-frontline-qr.svg");
  const png = fs.readFileSync(path.join(root, "join-frontline-qr.png"));
  assert.equal(qr.decodeSvg(svg), "https://www.hllrallypoint.com/");
  assert.equal(qr.decodePng(png), "https://www.hllrallypoint.com/");
  assert.equal(png.toString("ascii", 1, 4), "PNG");
  assert.doesNotMatch(svg, /api\.qrserver|chart\.googleapis|quickchart|qrserver/i);
  assert.doesNotMatch(svg, /<image\b/i);
  const index = read("index.html");
  assert.match(index, /id="join-the-frontline"/);
  assert.match(index, /Join the Frontline/);
  assert.match(index, /Scan to open The Rally Point/);
  assert.match(index, /Add it to your phone's home screen\./);
  assert.match(index, /href="join-frontline-qr\.png"/);
  assert.match(index, /src="join-frontline-qr\.svg"/);
  assert.match(index, /Download QR image/);
  assert.match(index, /Every Battle Has a Story\./);
  assert.match(index, /google-site-verification" content="QJqSp8S0Hedd3AGERfsPe7Z9ewYwaqTA9mX49iHe_0k"/);
  const sw = read("sw.js");
  assert.match(sw, /rallypoint-v49/);
  assert.match(sw, /join-frontline-qr\.svg/);
  assert.match(sw, /join-frontline-qr\.png/);
  assert.match(read("style.css"), /prefers-reduced-motion:\s*reduce/);
  assert.match(read("motion.js"), /prefers-reduced-motion:\s*reduce/);
});

test("Platoon HQ sections render roster, announcements, and clips only when present", function () {
  const listed = loadPlatoons();
  assert.equal(listed.length, 7);
  assert.equal(listed[0].name, "2nd Ranger Battalion");
  assert.equal(listed[1].name, "Marine Combat Reconnaissance");
  assert.equal(listed[2].name, "Hellbound Battalion");
  assert.equal(listed[3].name, "6th Armoured Division");
  assert.equal(listed[4].name, "THE 504TH DEVILS");
  assert.equal(listed[5].name, "Bad Company");
  assert.equal(listed[6].name, "The 437 Husky Squadron");
  listed.forEach(function (platoon) {
    assert.equal(platoon.roster, undefined);
    assert.equal(platoon.announcements, undefined);
    assert.equal(platoon.featuredVideos, undefined);
  });
  const source = read("platoons.js");
  assert.match(source, /roster: \[\{ gamerTag, role \}\]/);
  assert.match(source, /announcements: \[\{ date, title, body \}\]/);
  assert.match(source, /featuredVideos: \[\{ youtubeId, title, creator \}\]/);
  const template = read("platoon.html");
  const rich = {
    name: "Signal <Company>",
    discord: "https://discord.gg/SignalCo",
    region: "NA",
    platform: "PC",
    playstyles: ["Casual"],
    members: 8,
    pitch: "Night ops.",
    roster: [
      { gamerTag: "Ace<script>", role: "Tank <lead>" },
      { gamerTag: "", role: "Missing" }
    ],
    announcements: [
      { date: "2026-12-01", title: "Op <night>", body: "Bring a <radio>." },
      { title: "", body: "" }
    ],
    featuredVideos: [
      { youtubeId: "zbWsFUEG0uY", title: "Hill <push>", creator: "Ace<script>" },
      { youtubeId: "not-an-id", title: "Skip me", creator: "Nobody" },
      { youtubeId: "OefXpv3bq_w", title: "", creator: "Nobody" }
    ]
  };
  const entry = slugApi.findBySlug([rich], "signal-company");
  const model = render.modelFrom(entry, fields, discord);
  const html = render.renderBody(model);
  const page = platoonPage._pageFor([rich], "signal-company", template).html;
  assert.match(page, /Member Roster/);
  assert.match(page, /Platoon Announcements/);
  assert.match(page, /Featured Gameplay Highlights/);
  assert.match(html, /Ace&lt;script&gt;/);
  assert.match(html, /Tank &lt;lead&gt;/);
  assert.match(html, /Op &lt;night&gt;/);
  assert.match(html, /Bring a &lt;radio&gt;/);
  assert.match(html, /2026-12-01/);
  assert.match(html, /Hill &lt;push&gt;/);
  assert.match(html, /href="https:\/\/www\.youtube\.com\/watch\?v=zbWsFUEG0uY"/);
  assert.doesNotMatch(html, /<script/i);
  assert.doesNotMatch(html, /Missing/);
  assert.doesNotMatch(html, /not-an-id/);
  assert.doesNotMatch(html, /Skip me/);
  assert.equal(model.roster.length, 1);
  assert.equal(model.announcements.length, 1);
  assert.equal(model.featuredVideos.length, 1);

  const bare = {
    name: "Bare Rifles",
    discord: "https://discord.gg/barerifles",
    region: "EU",
    platform: "PC",
    playstyles: ["Milsim"],
    members: 4,
    pitch: "Quiet company.",
    roster: [],
    announcements: [],
    featuredVideos: [{ youtubeId: "bad", title: "nope" }]
  };
  const bareHtml = platoonPage._pageFor([bare], "bare-rifles", template).html;
  assert.equal(platoonPage._pageFor([bare], "bare-rifles", template).status, 200);
  assert.doesNotMatch(bareHtml, /Member Roster/);
  assert.doesNotMatch(bareHtml, /Platoon Announcements/);
  assert.doesNotMatch(bareHtml, /Featured Gameplay Highlights/);
  assert.match(bareHtml, /Get your Rally Point badge/);

  const rosterOnly = Object.assign({}, bare, {
    roster: [{ gamerTag: "North#1000", role: "Commander" }]
  });
  const rosterHtml = render.renderBody(render.modelFrom(slugApi.findBySlug([rosterOnly], "bare-rifles"), fields, discord));
  assert.match(rosterHtml, /Member Roster/);
  assert.match(rosterHtml, /North#1000/);
  assert.match(rosterHtml, /Commander/);
  assert.doesNotMatch(rosterHtml, /Platoon Announcements/);
  assert.doesNotMatch(rosterHtml, /Featured Gameplay Highlights/);
});

test("the founder profile shows the twenty-four real Shorts and no invented stats", function () {
  const page = read("hehateme.html");
  const videos = read("js/clips.js");
  const ids = Array.from(videos.matchAll(/youtubeId:\s*"([A-Za-z0-9_-]{11})"/g), function (match) { return match[1]; });
  assert.equal(ids.length, 24);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(ids, CLIPS.map(function (clip) { return clip[0]; }));
  CLIPS.forEach(function (clip) {
    assert.match(page, new RegExp("shorts/" + clip[0]));
    assert.match(page, new RegExp(clip[1].replace(/&/g, "&(?:amp;)?").replace(".", "\\.").replace("!", "\\!")));
  });
  assert.match(page, /Supply Truck &amp; Commander Eliminated!/);
  assert.match(page, /data-video-grid/);
  assert.match(page, /src="videos\.js"/);
  assert.match(page, /src="js\/clips\.js"/);
  assert.match(page, /data-creator="HeHateMe#9836"/);
  assert.match(page, /Approved platoon members can have their YouTube clips featured under their gamer tag too\./);
  assert.doesNotMatch(page, /\d[\d,]*\s+views/i);
  assert.doesNotMatch(page, /subscribers/i);
  assert.match(read("videos.html"), /href="hehateme\.html"/);
  assert.match(read("about.html"), /href="hehateme\.html"/);
  assert.match(read("sw.js"), /\/hehateme\.html/);
  const urls = sitemap._urlsFor([]);
  assert.ok(urls.includes("https://www.hllrallypoint.com/hehateme.html"));
  assert.equal(urls.length, 18);
});

test("the clip contest lists five categories and has no invented winner", function () {
  const videos = read("videos.html");
  const index = read("index.html");
  [
    "Best Tank Kill",
    "Funniest Battlefield Moment",
    "Best Sniper Shot",
    "Most Epic Last Stand",
    "Best Squad Coordination"
  ].forEach(function (category) {
    assert.match(videos, new RegExp(category));
  });
  assert.match(videos, /id="platoon-vs-platoon"/);
  assert.match(videos, /https:\/\/discord\.gg\/xus3jbVfuY/);
  assert.match(videos, /src="js\/config\.js"/);
  assert.match(videos, /Submissions are open for the first contest\./);
  assert.match(videos, /community votes in Discord/);
  assert.match(videos, /winning platoon is featured on the homepage/);
  assert.match(videos, /Share a YouTube clip link/);
  assert.doesNotMatch(videos, /last month's winner|congratulations to/i);
  assert.match(read("js/config.js"), /RALLY_POINT_DISCORD_INVITE = "xus3jbVfuY"/);
  assert.match(read("videos.js"), /RALLY_POINT_DISCORD_INVITE/);
  assert.match(index, /href="videos\.html#platoon-vs-platoon"/);
  assert.match(index, /Platoon vs\. Platoon/);
  assert.match(index, /Submissions are open for the first contest\./);
});
