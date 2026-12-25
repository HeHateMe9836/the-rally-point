const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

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

test("the Videos page invites Update 22 Lake Balaton and tank clips", function () {
  const videos = read("videos.html");
  const banner = sliceBetween(videos, 'id="update-22"', "</aside>", "update banner");

  assert.match(videos, /class="update-banner"/);
  assert.match(banner, /Update 22/);
  assert.match(banner, /Lake Balaton &amp; Tank Clips/);
  assert.match(banner, /Tank crews, AT players, and squads/);
  assert.match(banner, /Lake Balaton or armor clip/);
  assert.match(banner, /free Monthly Platoon vs\. Platoon Clip Contest/);
  assert.match(banner, /href="#submit-clip"/);
  assert.match(banner, />Submit a clip</);

  const heroAt = videos.indexOf('class="page-hero"');
  const bannerAt = videos.indexOf('id="update-22"');
  const contestAt = videos.indexOf('id="platoon-vs-platoon"');
  const submitAt = videos.indexOf('id="submit-clip"');
  assert.ok(heroAt !== -1 && bannerAt > heroAt);
  assert.ok(contestAt > bannerAt);
  assert.ok(submitAt > contestAt);

  assert.match(videos, /id="platoon-vs-platoon"/);
  assert.match(videos, /id="contest-heading"/);
  assert.match(videos, /Submissions are open for the first contest\./);
  assert.match(videos, /id="submit-clip"/);
  assert.match(videos, /id="clip-form"/);
  assert.match(videos, /id="submit-clip-heading">Submit a Clip</);
  assert.doesNotMatch(videos, /stripe|paypal|patreon/i);
});

test("the Update 22 banner stays compact and the six-item nav is unchanged", function () {
  const css = read("style.css");
  assert.match(css, /\.update-banner \{/);
  assert.match(css, /\.update-banner \{[\s\S]*border-left:\s*3px solid var\(--gold\)/);
  assert.match(css, /@media \(min-width: 700px\) \{[\s\S]*\.update-banner \{[\s\S]*grid-template-columns:\s*minmax\(0, 1fr\) auto/);
  assert.match(css, /@media \(max-width: 480px\) \{[\s\S]*\.update-banner \.page-actions \.btn/);
  assert.match(css, /\.suggestion-callout \{/);
  assert.match(css, /\.clip-contest \{/);

  const videos = read("videos.html");
  const header = sliceBetween(videos, 'id="site-nav"', "</ul>", "videos nav");
  const labels = Array.from(header.matchAll(/<a href="[^"]+"[^>]*>([^<]+)<\/a>/g)).map(function (match) {
    return match[1];
  });
  assert.deepEqual(labels, ["Home", "Platoons", "List Platoon", "Videos", "Sponsor", "Support"]);

  const sw = read("sw.js");
  assert.match(sw, /rallypoint-v30/);
  assert.doesNotMatch(sw, /rallypoint-v27/);
  const precache = sw.slice(sw.indexOf("const urlsToCache"), sw.indexOf("];"));
  assert.match(precache, /\/videos\.html/);
  assert.match(precache, /\/style\.css/);
  assert.match(precache, /\/motion\.js/);
  assert.match(read("motion.js"), /\.update-banner/);
});
