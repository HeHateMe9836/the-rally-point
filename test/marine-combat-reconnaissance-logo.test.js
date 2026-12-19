const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const fields = require("../lib/platoon-fields");
const loadPlatoons = require("../lib/load-platoons");
const platoonPage = require("../api/platoon-page");

const root = path.join(__dirname, "..");
const LOGO = "/assets/platoons/marine-combat-reconnaissance.png";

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
    } else if (type === "IDAT") {
      idat.push(chunk);
    } else if (type === "IEND") {
      break;
    }
    off += 12 + length;
  }
  assert.equal(bit, 8);
  assert.equal(color, 6);
  const channels = 4;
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
  function pixel(x, y) {
    const offset = x * channels;
    return [rows[y][offset], rows[y][offset + 1], rows[y][offset + 2], rows[y][offset + 3]];
  }
  return {
    width: width,
    height: height,
    corners: [pixel(0, 0), pixel(width - 1, 0), pixel(0, height - 1), pixel(width - 1, height - 1)]
  };
}

test("the Marine Combat Reconnaissance emblem file is a transparent RGBA PNG", function () {
  const info = pngCornerAlpha("assets/platoons/marine-combat-reconnaissance.png");
  assert.deepEqual({ width: info.width, height: info.height }, { width: 512, height: 512 });
  assert.deepEqual(info.corners, [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
});

test("platoons.js points at the emblem and the detail page renders it with no logo box", function () {
  const source = read("platoons.js");
  assert.match(source, /logo:\s*"\/assets\/platoons\/marine-combat-reconnaissance\.png"/);
  const listed = loadPlatoons();
  assert.equal(listed[1].name, "Marine Combat Reconnaissance");
  assert.equal(listed[1].logo, LOGO);
  assert.equal(fields.displayLogo(listed[1].logo), LOGO);

  const template = read("platoon.html");
  const page = platoonPage._pageFor(listed, "marine-combat-reconnaissance", template);
  assert.equal(page.status, 200);
  assert.match(page.html, /class="platoon-page-logo platoon-logo-custom"/);
  assert.match(page.html, /<img src="\/assets\/platoons\/marine-combat-reconnaissance\.png" alt="" width="76" height="76" decoding="async">/);
  assert.doesNotMatch(page.html, /src="\/emblem\.svg"/);

  const sw = read("sw.js");
  assert.match(sw, /rallypoint-v26/);
  const precache = sw.slice(sw.indexOf("const urlsToCache"), sw.indexOf("];"));
  assert.match(precache, /\/assets\/platoons\/marine-combat-reconnaissance\.png/);
});
