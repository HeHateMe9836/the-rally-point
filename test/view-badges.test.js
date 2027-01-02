const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const clips = require("../js/clips");
const playerPage = require("../api/player-page");

const root = path.join(__dirname, "..");

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function cardFor(feed, youtubeId) {
  const marker = 'data-youtube-id="' + youtubeId + '"';
  const start = feed.indexOf(marker);
  assert.ok(start > -1, youtubeId + " is missing from the feed");
  const from = feed.lastIndexOf("<figure", start);
  const to = feed.indexOf("</figure>", start);
  assert.ok(from > -1 && to > from, youtubeId + " card markup is incomplete");
  return feed.slice(from, to + "</figure>".length);
}

test("formatViewBadge returns no badge below 500 views or for missing counts", function () {
  [
    undefined,
    null,
    "",
    "views",
    "12.5",
    NaN,
    Infinity,
    -1,
    0,
    59,
    499,
    {},
    []
  ].forEach(function (views) {
    assert.equal(clips.formatViewBadge(views), null, String(views));
  });
});

test("formatViewBadge uses 500+, then K+, then M+ milestone labels", function () {
  assert.deepEqual(clips.formatViewBadge(500), { label: "500+ views", tier: "500" });
  assert.deepEqual(clips.formatViewBadge(874), { label: "500+ views", tier: "500" });
  assert.deepEqual(clips.formatViewBadge(999), { label: "500+ views", tier: "500" });
  assert.deepEqual(clips.formatViewBadge(1000), { label: "1K+ views", tier: "1k" });
  assert.deepEqual(clips.formatViewBadge(1395), { label: "1K+ views", tier: "1k" });
  assert.deepEqual(clips.formatViewBadge(1999), { label: "1K+ views", tier: "1k" });
  assert.deepEqual(clips.formatViewBadge(2000), { label: "2K+ views", tier: "1k" });
  assert.deepEqual(clips.formatViewBadge(2999), { label: "2K+ views", tier: "1k" });
  assert.deepEqual(clips.formatViewBadge(3000), { label: "3K+ views", tier: "1k" });
  assert.deepEqual(clips.formatViewBadge(10500), { label: "10K+ views", tier: "1k" });
  assert.deepEqual(clips.formatViewBadge(999999), { label: "999K+ views", tier: "1k" });
  assert.deepEqual(clips.formatViewBadge(1000000), { label: "1M+ views", tier: "1m" });
  assert.deepEqual(clips.formatViewBadge(2500000), { label: "2M+ views", tier: "1m" });
  assert.deepEqual(clips.formatViewBadge("874"), { label: "500+ views", tier: "500" });
});

test("Short cards render the matching view badge and skip clips under 500 views", function () {
  const list = clips.clips();
  const feed = clips.renderFeed(list);
  const low = list.find(function (clip) { return clip.youtubeId === "C2dgJBvbPEU"; });
  const newest = list.find(function (clip) { return clip.youtubeId === "fuaQDS8qRqM"; });
  const secondNewest = list.find(function (clip) { return clip.youtubeId === "6kzqkeYZfLc"; });
  const under500 = list.find(function (clip) { return clip.youtubeId === "0SKG0Eo-Kzk"; });
  const fiveHundred = list.find(function (clip) { return clip.youtubeId === "r-1O32XUhec"; });
  const thousand = list.find(function (clip) { return clip.youtubeId === "KcJVAdXG7Lw"; });

  assert.equal(low.views, 78);
  assert.equal(newest.title, "Painting the walls red!");
  assert.equal(newest.views, 990);
  assert.equal(secondNewest.title, "2nd Rangers for the win!");
  assert.equal(secondNewest.views, 198);
  assert.equal(under500.title, "No Flanky Flanky!");
  assert.equal(under500.views, 15);
  assert.equal(fiveHundred.title, "Not On My Watch!");
  assert.equal(fiveHundred.views, 915);
  assert.equal(thousand.views, 1064);
  assert.equal(clips.formatViewBadge(low.views), null);
  assert.deepEqual(clips.formatViewBadge(newest.views), { label: "500+ views", tier: "500" });
  assert.equal(clips.formatViewBadge(secondNewest.views), null);
  assert.equal(clips.formatViewBadge(under500.views), null);
  assert.deepEqual(clips.formatViewBadge(fiveHundred.views), { label: "500+ views", tier: "500" });
  assert.deepEqual(clips.formatViewBadge(thousand.views), { label: "1K+ views", tier: "1k" });

  const lowCard = cardFor(feed, "C2dgJBvbPEU");
  const newestCard = cardFor(feed, "fuaQDS8qRqM");
  const secondNewestCard = cardFor(feed, "6kzqkeYZfLc");
  const under500Card = cardFor(feed, "0SKG0Eo-Kzk");
  const fiveHundredCard = cardFor(feed, "r-1O32XUhec");
  const thousandCard = cardFor(feed, "KcJVAdXG7Lw");

  assert.doesNotMatch(lowCard, /view-badge/);
  assert.doesNotMatch(lowCard, /views/);
  assert.match(newestCard, /class="view-badge view-badge--500"/);
  assert.match(newestCard, />500\+ views</);
  assert.doesNotMatch(newestCard, /1K\+ views/);
  assert.doesNotMatch(secondNewestCard, /view-badge/);
  assert.doesNotMatch(secondNewestCard, /views/);
  assert.doesNotMatch(under500Card, /view-badge/);
  assert.doesNotMatch(under500Card, /views/);
  assert.match(fiveHundredCard, /class="view-badge view-badge--500"/);
  assert.match(fiveHundredCard, />500\+ views</);
  assert.doesNotMatch(fiveHundredCard, /1K\+ views/);
  assert.match(thousandCard, /class="view-badge view-badge--1k"/);
  assert.match(thousandCard, />1K\+ views</);

  list.forEach(function (clip) {
    const card = cardFor(feed, clip.youtubeId);
    const badge = clips.formatViewBadge(clip.views);
    if (!badge) {
      assert.doesNotMatch(card, /view-badge/, clip.youtubeId);
      return;
    }
    assert.match(card, new RegExp('class="view-badge view-badge--' + badge.tier + '"'));
    assert.match(card, new RegExp(">" + badge.label.replace("+", "\\+") + "<"));
  });
});

test("player pages and badge styles keep Short milestone pills readable", function () {
  const page = playerPage._pageFor(clips.clips(), [], "hehateme-9836", read("player.html"));
  assert.equal(page.status, 200);
  assert.match(page.html, /data-youtube-id="fuaQDS8qRqM"/);
  assert.match(cardFor(page.html, "fuaQDS8qRqM"), />500\+ views</);
  assert.doesNotMatch(cardFor(page.html, "6kzqkeYZfLc"), /view-badge/);
  assert.doesNotMatch(cardFor(page.html, "0SKG0Eo-Kzk"), /view-badge/);
  assert.match(cardFor(page.html, "KcJVAdXG7Lw"), />1K\+ views</);
  assert.match(cardFor(page.html, "iNE1kmlVy5M"), />1K\+ views</);
  assert.match(cardFor(page.html, "68l9MSrmVdk"), />1K\+ views</);
  assert.match(cardFor(page.html, "r-1O32XUhec"), />500\+ views</);
  assert.match(cardFor(page.html, "ABOacXI8TBg"), />500\+ views</);
  assert.match(cardFor(page.html, "8YfYbVLz4ZE"), />500\+ views</);
  assert.match(cardFor(page.html, "9fODaIhT_A4"), />1K\+ views</);
  assert.match(cardFor(page.html, "vjZQDEb36Zk"), />1K\+ views</);
  assert.doesNotMatch(cardFor(page.html, "C2dgJBvbPEU"), /view-badge/);

  const css = read("style.css");
  assert.match(css, /\.view-badge \{[\s\S]*white-space:\s*nowrap/);
  assert.match(css, /\.view-badge--500 \{[\s\S]*background:\s*rgba\(74, 93, 35/);
  assert.match(css, /\.view-badge--1k,[\s\S]*border:\s*1px solid var\(--gold\)/);
  assert.match(read("sw.js"), /rallypoint-v49/);
});
