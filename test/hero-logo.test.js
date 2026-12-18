const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function jpegSize(rel) {
  const buf = fs.readFileSync(path.join(root, rel));
  assert.equal(buf[0], 0xff);
  assert.equal(buf[1], 0xd8);
  let offset = 2;
  while (offset < buf.length) {
    if (buf[offset] !== 0xff) break;
    const marker = buf[offset + 1];
    const length = buf.readUInt16BE(offset + 2);
    if (marker === 0xc0 || marker === 0xc2) {
      return { height: buf.readUInt16BE(offset + 5), width: buf.readUInt16BE(offset + 7) };
    }
    offset += 2 + length;
  }
  throw new Error("No JPEG size in " + rel);
}

test("the homepage hero plays the tank logo once and can replay it with sound", function () {
  const index = read("index.html");
  const hero = index.slice(index.indexOf('class="battle-hero"'), index.indexOf('class="stats-band"'));
  assert.match(hero, /<video\b[^>]*id="hero-logo"/);
  assert.match(hero, /poster="rally-point-tank-poster\.jpg"/);
  assert.match(hero, /src="rally-point-tank-intro\.mp4"/);
  assert.match(hero, /type="video\/mp4"/);
  assert.match(hero, /\bautoplay\b/);
  assert.match(hero, /\bmuted\b/);
  assert.match(hero, /\bplaysinline\b/);
  assert.match(hero, /preload="metadata"/);
  assert.doesNotMatch(hero, /\bloop\b/);
  assert.match(hero, /id="hero-logo-sound"/);
  assert.match(hero, /aria-label="Play the Rally Point tank logo with sound"/);
  assert.match(hero, />Play with sound</);
  assert.match(hero, /src="hero-logo\.js"/);
  assert.match(hero, /id="hero-logo-still"/);

  const css = read("style.css");
  assert.match(css, /\.hero-badge-frame\s*\{[^}]*border-radius:\s*22%/);
  assert.match(css, /\.hero-badge-frame\s*\{[^}]*overflow:\s*hidden/);
  assert.match(css, /\.hero-badge-media,\s*\.hero-badge-still\s*\{[^}]*transform:\s*scale\(1\.1\)/);
  assert.match(css, /\.hero-badge-sound\s*\{[^}]*min-height:\s*44px/);

  const js = read("hero-logo.js");
  assert.match(js, /prefers-reduced-motion:\s*reduce/);
  assert.match(js, /removeAttribute\("autoplay"\)/);
  assert.match(js, /video\.muted = false/);
  assert.match(js, /video\.currentTime = 0/);
  assert.match(js, /video\.play\(\)/);
  assert.match(js, /Replay with sound/);
  assert.match(js, /video\.pause\(\)/);
  assert.match(js, /video\.muted = true/);

  const poster = path.join(root, "rally-point-tank-poster.jpg");
  const intro = path.join(root, "rally-point-tank-intro.mp4");
  assert.equal(fs.existsSync(poster), true);
  assert.equal(fs.existsSync(intro), true);
  assert.deepEqual(jpegSize("rally-point-tank-poster.jpg"), { width: 480, height: 480 });
  const mp4 = fs.readFileSync(intro);
  assert.equal(mp4.subarray(4, 8).toString("ascii"), "ftyp");
  assert.ok(mp4.length > 100000 && mp4.length < 400000, mp4.length);

  const sw = read("sw.js");
  assert.match(sw, /rallypoint-v18/);
  const precache = sw.slice(sw.indexOf("const urlsToCache"), sw.indexOf("];"));
  assert.match(precache, /\/rally-point-tank-poster\.jpg/);
  assert.match(precache, /\/hero-logo\.js/);
  assert.doesNotMatch(precache, /rally-point-tank-intro\.mp4/);
});
