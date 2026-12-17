/* GET /api/player-page?slug= — crawlable HTML for /players/<slug>.
   Vercel rewrites the pretty URL here. js/clips.js is the source of truth.
   Unknown players return 404 with noindex. */
const fs = require("fs");
const path = require("path");
const slugApi = require("../lib/platoon-slug");
const loadPlatoons = require("../lib/load-platoons");
const clips = require("../js/clips");
const render = require("../lib/player-render");

function readTemplate() {
  return fs.readFileSync(path.join(__dirname, "..", "player.html"), "utf8");
}

function replaceMeta(head, attr, name, content) {
  var pattern = new RegExp("(<meta\\s+" + attr + "=\"" + name + "\"\\s+content=\")[^\"]*(\")");
  if (pattern.test(head)) return head.replace(pattern, "$1" + render.escapeHtml(content) + "$2");
  return head + '\n  <meta ' + attr + '="' + name + '" content="' + render.escapeHtml(content) + '">';
}

function fillHead(html, meta, jsonLd) {
  return html.replace(/<head>([\s\S]*?)<\/head>/, function (_, head) {
    head = head.replace(/<title>[\s\S]*?<\/title>/, "<title>" + render.escapeHtml(meta.title) + "</title>");
    head = replaceMeta(head, "name", "description", meta.description);
    head = replaceMeta(head, "name", "robots", meta.robots);
    head = head.replace(/(<link\s+rel="canonical"\s+href=")[^"]*(")/, "$1" + render.escapeHtml(meta.url) + "$2");
    head = replaceMeta(head, "property", "og:title", meta.title);
    head = replaceMeta(head, "property", "og:description", meta.description);
    head = replaceMeta(head, "property", "og:url", meta.url);
    head = replaceMeta(head, "name", "twitter:title", meta.title);
    head = replaceMeta(head, "name", "twitter:description", meta.description);
    if (jsonLd) {
      head += '\n  <script type="application/ld+json">' + jsonLd + "</script>";
    }
    return "<head>" + head + "</head>";
  });
}

function fillBody(html, heading, kicker, body, rendered) {
  var next = html.replace(/<h1 id="player-heading">[\s\S]*?<\/h1>/, function () {
    return '<h1 id="player-heading">' + render.escapeHtml(heading) + "</h1>";
  });
  next = next.replace(/<p class="eyebrow" id="player-kicker">[\s\S]*?<\/p>/, function () {
    return '<p class="eyebrow" id="player-kicker">' + render.escapeHtml(kicker) + "</p>";
  });
  next = next.replace('<div id="player-root">', '<div id="player-root" data-rendered="' + rendered + '">');
  return next.replace(/<!--player-body-->[\s\S]*?<!--\/player-body-->/, function () {
    return body;
  });
}

function slugParam(req) {
  var value = req.query && req.query.slug != null ? req.query.slug : "";
  if (Array.isArray(value)) value = value[0];
  if (!value && req.url) {
    try {
      value = new URL(req.url, "https://www.hllrallypoint.com").searchParams.get("slug") || "";
    } catch (error) {
      value = "";
    }
  }
  return String(value || "").slice(0, 120);
}

function entriesFor(platoons) {
  return slugApi.indexPlatoons(Array.isArray(platoons) ? platoons : []);
}

function pageFor(clipList, platoons, slug, template) {
  var list = Array.isArray(clipList) ? clipList : clips.clips();
  var model = render.modelFor(slug, list, entriesFor(platoons));
  if (!model) {
    var missing = render.missingMeta();
    var html = fillHead(template, missing, "");
    html = fillBody(html, "Player not listed", "Directory", render.renderMissing(), "server");
    return { status: 404, html: html };
  }
  var meta = render.metaFor(model);
  var html = fillHead(template, meta, render.jsonLd(model));
  html = fillBody(html, model.creator, "Hell Let Loose player", render.renderBody(model), "server");
  return { status: 200, html: html };
}

function send(res, status, html) {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=120, stale-while-revalidate=300");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.status(status).send(html);
}

async function handler(req, res) {
  var method = String(req.method || "GET").toUpperCase();
  if (method !== "GET" && method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    return send(res, 405, "");
  }
  var template;
  var platoons;
  try {
    template = readTemplate();
    platoons = loadPlatoons();
  } catch (error) {
    return send(res, 500, "<!DOCTYPE html><title>Player page unavailable</title><p>The player page could not be built.</p>");
  }
  var page = pageFor(clips.clips(), platoons, slugParam(req), template);
  if (method === "HEAD") {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.status(page.status).end();
    return;
  }
  return send(res, page.status, page.html);
}

handler._pageFor = pageFor;
module.exports = handler;
