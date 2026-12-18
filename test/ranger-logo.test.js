const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const fields = require("../lib/platoon-fields");
const render = require("../lib/platoon-render");
const discord = require("../lib/discord-invite");
const loadPlatoons = require("../lib/load-platoons");
const platoonPage = require("../api/platoon-page");

const root = path.join(__dirname, "..");
const LOGO = "/assets/platoons/2nd-ranger-battalion.png";

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function pngCornerAlpha(rel) {
  const data = fs.readFileSync(path.join(root, rel));
  assert.equal(data.toString("ascii", 1, 4), "PNG");
  let off = 8;
  let width = 0;
  let height = 0;
  let bit = 0;
  let color = 0;
  let plte = null;
  let trns = null;
  const idat = [];
  while (off + 8 <= data.length) {
    const length = data.readUInt32BE(off);
    const type = data.toString("ascii", off + 4, off + 8);
    const chunk = data.subarray(off + 8, off + 8 + length);
    if (type === "IHDR") {
      width = chunk.readUInt32BE(0);
      height = chunk.readUInt32BE(4);
      bit = chunk[8];
      color = chunk[9];
    } else if (type === "PLTE") {
      plte = chunk;
    } else if (type === "tRNS") {
      trns = chunk;
    } else if (type === "IDAT") {
      idat.push(chunk);
    } else if (type === "IEND") {
      break;
    }
    off += 12 + length;
  }
  assert.equal(bit, 8);
  assert.equal(color, 3);
  assert.ok(trns && trns.length > 0);
  assert.ok(plte);
  const channels = 1;
  const stride = width * channels;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const rows = [];
  let i = 0;
  let prev = Buffer.alloc(stride);
  function paeth(a, b, c) {
    const p = a + b - c;
    const pa = Math.abs(p - a);
    const pb = Math.abs(p - b);
    const pc = Math.abs(p - c);
    if (pa <= pb && pa <= pc) return a;
    if (pb <= pc) return b;
    return c;
  }
  for (let y = 0; y < height; y += 1) {
    const filter = raw[i];
    i += 1;
    const row = Buffer.from(raw.subarray(i, i + stride));
    i += stride;
    if (filter === 1 || filter === 3 || filter === 4) {
      for (let x = 0; x < stride; x += 1) {
        const left = x >= channels ? row[x - channels] : 0;
        const up = prev[x];
        const upLeft = x >= channels ? prev[x - channels] : 0;
        if (filter === 1) row[x] = (row[x] + left) & 255;
        else if (filter === 3) row[x] = (row[x] + Math.floor((left + up) / 2)) & 255;
        else row[x] = (row[x] + paeth(left, up, upLeft)) & 255;
      }
    } else if (filter === 2) {
      for (let x = 0; x < stride; x += 1) row[x] = (row[x] + prev[x]) & 255;
    } else if (filter !== 0) {
      throw new Error("unexpected PNG filter " + filter);
    }
    rows.push(row);
    prev = row;
  }
  const alpha = new Array(256).fill(255);
  for (let index = 0; index < trns.length; index += 1) alpha[index] = trns[index];
  function pixel(x, y) {
    return alpha[rows[y][x]];
  }
  return {
    width: width,
    height: height,
    corners: [pixel(0, 0), pixel(width - 1, 0), pixel(0, height - 1), pixel(width - 1, height - 1)]
  };
}

test("the 2nd Ranger Battalion crest file is a transparent PNG", function () {
  const info = pngCornerAlpha("assets/platoons/2nd-ranger-battalion.png");
  assert.deepEqual({ width: info.width, height: info.height }, { width: 512, height: 512 });
  assert.deepEqual(info.corners, [0, 0, 0, 0]);
});

test("platoons.js points at the crest and the detail page renders it with no logo box", function () {
  const source = read("platoons.js");
  assert.match(source, /logo:\s*"\/assets\/platoons\/2nd-ranger-battalion\.png"/);
  const listed = loadPlatoons();
  assert.equal(listed[0].name, "2nd Ranger Battalion");
  assert.equal(listed[0].discord, "https://discord.gg/Hm5gUzfQ3");
  assert.equal(listed[0].region, "NA");
  assert.equal(listed[0].platform, "Crossplay");
  assert.equal(listed[0].playstyles.length, 1);
  assert.equal(listed[0].playstyles[0], "Casual");
  assert.equal(listed[0].members, 250);
  assert.equal(listed[0].logo, LOGO);
  assert.equal(fields.displayLogo(listed[0].logo), LOGO);
  assert.equal(fields.displayLogo("https://cdn.example.com/mark.png"), "https://cdn.example.com/mark.png");
  assert.equal(fields.displayLogo("javascript:alert(1)"), "");
  assert.equal(fields.displayLogo("//evil.example/a.png"), "");
  assert.equal(fields.displayLogo("/assets/../secret.png"), "");
  assert.equal(fields.displayLogo("http://cdn.example.com/a.png"), "");

  const template = read("platoon.html");
  const page = platoonPage._pageFor(listed, "2nd-ranger-battalion", template);
  assert.equal(page.status, 200);
  assert.match(page.html, /href="\/style\.css"/);
  assert.match(page.html, /class="platoon-page-logo platoon-logo-custom"/);
  assert.match(page.html, /<img src="\/assets\/platoons\/2nd-ranger-battalion\.png" alt="" width="76" height="76" decoding="async">/);
  assert.doesNotMatch(page.html, /platoon-logo-custom[\s\S]*emblem\.svg|emblem\.svg[\s\S]*platoon-logo-custom/);
  assert.doesNotMatch(page.html, /src="\/emblem\.svg"/);

  const plain = render.renderBody(render.modelFrom({
    slug: "plain-rifles",
    platoon: {
      name: "Plain Rifles",
      discord: "https://discord.gg/plain",
      region: "EU",
      platform: "PC",
      playstyles: ["Milsim"],
      members: 12
    }
  }, fields, discord));
  assert.match(plain, /<img class="platoon-page-logo" src="\/emblem\.svg"/);
  assert.doesNotMatch(plain, /platoon-logo-custom/);

  const css = read("style.css");
  assert.match(css, /\.platoon-logo \{[^}]*background:\s*#121710[^}]*\}/);
  assert.match(css, /\.platoon-logo \{[^}]*border:\s*1px solid #c6a15b[^}]*\}/);
  assert.match(css, /\.platoon-page-logo \{[^}]*background:\s*#121710[^}]*\}/);
  assert.match(css, /\.platoon-page-logo \{[^}]*border:\s*1px solid var\(--gold\)[^}]*\}/);
  [".platoon-logo.platoon-logo-custom", ".platoon-logo.platoon-logo-custom img", ".platoon-page-logo.platoon-logo-custom", ".platoon-page-logo.platoon-logo-custom img"].forEach(function (selector) {
    const rule = css.slice(css.indexOf(selector + " {"), css.indexOf("}", css.indexOf(selector + " {")));
    assert.match(rule, /background:\s*transparent/, selector);
    assert.match(rule, /border:\s*none/, selector);
    assert.match(rule, /box-shadow:\s*none/, selector);
    if (selector.indexOf("img") !== -1 || selector.indexOf("platoon-page-logo.platoon-logo-custom") !== -1) {
      assert.match(rule, /object-fit:\s*contain/, selector);
    }
  });

  const directory = read("directory.js");
  assert.match(directory, /fields\.displayLogo/);
  assert.match(directory, /platoon-logo platoon-logo-custom/);
  assert.match(directory, /wrap\.className = "platoon-logo"/);
  assert.match(read("platoons.html"), /src="directory\.js"/);

  const sw = read("sw.js");
  assert.match(sw, /rallypoint-v20/);
  const precache = sw.slice(sw.indexOf("const urlsToCache"), sw.indexOf("];"));
  assert.match(precache, /\/assets\/platoons\/2nd-ranger-battalion\.png/);
});
