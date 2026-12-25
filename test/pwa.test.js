const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function pngSize(rel) {
  const buf = fs.readFileSync(path.join(root, rel));
  assert.equal(buf.toString("ascii", 1, 4), "PNG");
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

test("manifest is installable and names the shortcuts", function () {
  const manifest = JSON.parse(read("manifest.json"));
  assert.equal(manifest.name, "The Rally Point");
  assert.equal(manifest.short_name, "Rally Point");
  assert.equal(manifest.start_url, "/?source=pwa");
  assert.equal(manifest.scope, "/");
  assert.equal(manifest.id, "/");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.background_color, "#1a2118");
  assert.equal(manifest.theme_color, "#4a5d23");
  assert.deepEqual(manifest.categories, ["games", "social"]);
  assert.ok(manifest.description && manifest.description.length > 20);
  const icons = manifest.icons;
  assert.deepEqual(icons.map(icon => icon.purpose + " " + icon.sizes), [
    "any 192x192",
    "any 512x512",
    "maskable 192x192",
    "maskable 512x512"
  ]);
  icons.forEach(function (icon) {
    assert.equal(icon.type, "image/png");
    assert.equal(pngSize(icon.src.slice(1)).width, Number(icon.sizes.split("x")[0]));
  });
  assert.deepEqual(manifest.shortcuts.map(item => item.name), [
    "Find a Platoon",
    "List Your Platoon",
    "Videos"
  ]);
});

test("service worker caches a new version and falls back offline", function () {
  const source = read("sw.js");
  assert.match(source, /rallypoint-v32/);
  assert.match(source, /startsWith\('\/_vercel\/'\)/);
  assert.match(source, /sponsor\.html/);
  assert.match(source, /offline\.html/);
  assert.match(source, /privacy\.html/);
  assert.match(source, /ignoreSearch:\s*true/);
  assert.match(source, /request\.mode === ['"]navigate['"]/);
  assert.match(source, /navigator\.serviceWorker|self\.addEventListener\(['"]fetch['"]/);
});

test("every page links the manifest, registers the worker, and links privacy", function () {
  const pages = fs.readdirSync(root).filter(name => name.endsWith(".html"));
  assert.ok(pages.includes("privacy.html"));
  assert.ok(pages.includes("offline.html"));
  pages.forEach(function (name) {
    const html = read(name);
    assert.match(html, /rel="manifest" href="\/manifest\.json"/, name);
    assert.match(html, /serviceWorker\.register\("\/sw\.js"\)/, name);
    assert.match(html, /href="\/?privacy\.html"(?: class="active"(?: aria-current="page")?)?>Privacy</, name);
  });
});

test("asset links name the app and keep the fingerprint marked", function () {
  const links = JSON.parse(read(".well-known/assetlinks.json"));
  assert.equal(links.length, 1);
  assert.deepEqual(links[0].relation, ["delegate_permission/common.handle_all_urls"]);
  assert.equal(links[0].target.namespace, "android_app");
  assert.equal(links[0].target.package_name, "com.hllrallypoint.app");
  assert.deepEqual(links[0].target.sha256_cert_fingerprints, ["REPLACE_WITH_PLAY_APP_SIGNING_SHA256"]);
  const vercel = JSON.parse(read("vercel.json"));
  const header = vercel.headers.find(item => item.source === "/.well-known/assetlinks.json");
  assert.ok(header);
  assert.ok(header.headers.some(item => item.key === "Content-Type" && item.value === "application/json"));
  assert.deepEqual(vercel.rewrites.map(item => item.source + " -> " + item.destination), [
    "/platoons/:slug -> /api/platoon-page?slug=:slug",
    "/players/:slug -> /api/player-page?slug=:slug",
    "/sitemap.xml -> /api/sitemap",
    "/api/auth/login -> /api/auth?action=login",
    "/api/auth/callback -> /api/auth?action=callback",
    "/api/auth/logout -> /api/auth?action=logout",
    "/api/auth/me -> /api/auth?action=me",
    "/api/comments -> /api/community?resource=comments",
    "/api/reactions -> /api/community?resource=reactions"
  ]);
  assert.equal(vercel.redirects, undefined);
  assert.ok(vercel.functions["api/platoon-page.js"]);
  assert.ok(vercel.functions["api/sitemap.js"]);
});

test("play listing text fits the store limits and the graphics are the right size", function () {
  const listing = read("play-store/listing.md");
  const title = listing.split("## App title")[1].split("##")[0].trim().split("\n")[0].trim();
  const short = listing.split("## Short description")[1].split("##")[0].trim().split("\n")[0].trim();
  const full = listing.split("## Full description")[1].split("## Category")[0].trim();
  assert.equal(title, "The Rally Point");
  assert.ok(title.length <= 30, title.length);
  assert.ok(short.length <= 80, short + " " + short.length);
  assert.ok(full.length <= 4000, full.length);
  assert.match(read("play-store/README.md"), /com\.hllrallypoint\.app/);
  assert.match(read("play-store/README.md"), /REPLACE_WITH_PLAY_APP_SIGNING_SHA256/);
  assert.match(read("play-store/README.md"), /12 testers/);
  const icon = pngSize("play-store/icon-512.png");
  assert.deepEqual(icon, { width: 512, height: 512 });
  const feature = pngSize("play-store/feature-graphic.png");
  assert.deepEqual(feature, { width: 1024, height: 500 });
  ["screenshot-home.jpg", "screenshot-platoons.jpg", "screenshot-signup.jpg", "screenshot-videos.jpg"].forEach(function (name) {
    assert.deepEqual(jpegSize("play-store/" + name), { width: 1080, height: 1920 }, name);
  });
});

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
