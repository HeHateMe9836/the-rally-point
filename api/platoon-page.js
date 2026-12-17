/* GET /api/platoon-page?slug= — crawlable HTML for /platoons/<slug>.
   Vercel rewrites the pretty URL here. The directory stays the source of truth.
   Optional Platoon HQ fields render only when a listing provides them:
   roster [{ gamerTag, role }], announcements [{ date, title, body }],
   featuredVideos [{ youtubeId, title, creator }]. Empty sections are omitted.
   lib/platoon-render.js builds that HTML so this response and the browser match. */
const fs = require("fs");
const path = require("path");
const slugApi = require("../lib/platoon-slug");
const fields = require("../lib/platoon-fields");
const discord = require("../lib/discord-invite");
const render = require("../lib/platoon-render");
const loadPlatoons = require("../lib/load-platoons");
const clipsApi = require("../js/clips");

function readTemplate() {
  return fs.readFileSync(path.join(__dirname, "..", "platoon.html"), "utf8");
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
  var next = html.replace(/<h1 id="platoon-heading">[\s\S]*?<\/h1>/, function () {
    return '<h1 id="platoon-heading">' + render.escapeHtml(heading) + "</h1>";
  });
  next = next.replace(/<p class="eyebrow" id="platoon-kicker">[\s\S]*?<\/p>/, function () {
    return '<p class="eyebrow" id="platoon-kicker">' + render.escapeHtml(kicker) + "</p>";
  });
  next = next.replace('<div id="platoon-root">', '<div id="platoon-root" data-rendered="' + rendered + '">');
  return next.replace(/<!--platoon-body-->[\s\S]*?<!--\/platoon-body-->/, function () {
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

function pageFor(platoons, slug, template, clips) {
  var entry = slugApi.findBySlug(platoons, slug);
  if (!entry) {
    var missing = {
      title: "Platoon not listed | The Rally Point",
      description: "That Hell Let Loose platoon is not listed on The Rally Point.",
      url: "https://www.hllrallypoint.com/platoons.html",
      robots: "noindex"
    };
    var html = fillHead(template, missing, "");
    html = fillBody(html, "Platoon not listed", "Directory", render.renderMissing(), "server");
    return { status: 404, html: html };
  }
  var shared = Array.isArray(clips) ? clips : clipsApi.clips();
  var model = render.modelFrom(entry, fields, discord, shared);
  var meta = render.metaFor(model);
  var html = fillHead(template, meta, render.jsonLd(model));
  html = fillBody(html, model.name, "Hell Let Loose platoon", render.renderBody(model), "server");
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
    return send(res, 500, "<!DOCTYPE html><title>Platoon page unavailable</title><p>The platoon page could not be built.</p>");
  }
  var page = pageFor(platoons, slugParam(req), template);
  if (method === "HEAD") {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.status(page.status).end();
    return;
  }
  return send(res, page.status, page.html);
}

handler._pageFor = pageFor;
module.exports = handler;
