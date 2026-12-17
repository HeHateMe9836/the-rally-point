/* GET /sitemap.xml — public pages plus /platoons/<slug> when a listing exists. */
const slugApi = require("../lib/platoon-slug");
const loadPlatoons = require("../lib/load-platoons");
const clipsApi = require("../js/clips");
const PAGES = require("../lib/site-pages");

function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function urlsFor(platoons, clips) {
  var urls = PAGES.map(function (page) { return page.loc; });
  slugApi.indexPlatoons(platoons).forEach(function (entry) {
    urls.push("https://www.hllrallypoint.com/platoons/" + entry.slug);
  });
  if (Array.isArray(clips)) {
    clipsApi.creators(clips).forEach(function (player) {
      urls.push("https://www.hllrallypoint.com/players/" + player.slug);
    });
  }
  return urls;
}

function xmlFor(urls) {
  var body = urls.map(function (loc) {
    return "  <url><loc>" + escapeXml(loc) + "</loc></url>";
  }).join("\n");
  return '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    body + "\n</urlset>\n";
}

function send(res, status, xml) {
  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=300, stale-while-revalidate=600");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.status(status).send(xml);
}

async function handler(req, res) {
  var method = String(req.method || "GET").toUpperCase();
  if (method !== "GET" && method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    return send(res, 405, "");
  }
  var platoons = [];
  try {
    platoons = loadPlatoons();
  } catch (error) {
    platoons = [];
  }
  var clipList = [];
  try {
    clipList = clipsApi.clips();
  } catch (error) {
    clipList = [];
  }
  var xml = xmlFor(urlsFor(platoons, clipList));
  if (method === "HEAD") {
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=0, s-maxage=300, stale-while-revalidate=600");
    res.status(200).end();
    return;
  }
  return send(res, 200, xml);
}

handler._urlsFor = urlsFor;
handler._xmlFor = xmlFor;
module.exports = handler;
