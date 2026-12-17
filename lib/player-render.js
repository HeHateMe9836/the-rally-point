/* HTML for one player profile. Used by the browser and /api/player-page.
   Clip entries come from js/clips.js. No player is invented here. */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  root.RALLY_PLAYER_RENDER = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  var ORIGIN = "https://www.hllrallypoint.com";

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function clipsApi() {
    return root.RALLY_CLIPS || null;
  }

  function modelFor(slug, clipList, entries) {
    var api = clipsApi();
    if (!api || typeof api.findCreator !== "function") return null;
    var found = api.findCreator(slug, clipList);
    if (!found) return null;
    var platoons = typeof api.memberships === "function"
      ? api.memberships(clipList, found.creator, entries)
      : [];
    var count = found.clips.length;
    var description = "Hell Let Loose clips from " + found.creator + " on The Rally Point.";
    if (count) description += " " + count + (count === 1 ? " approved clip." : " approved clips.");
    if (description.length > 160) description = description.slice(0, 157).replace(/\s+\S*$/, "") + "…";
    return {
      creator: found.creator,
      slug: found.slug,
      url: ORIGIN + "/players/" + found.slug,
      clips: found.clips,
      platoons: platoons,
      description: description,
      feedHtml: typeof api.renderFeed === "function" ? api.renderFeed(found.clips) : ""
    };
  }

  function metaFor(model) {
    return {
      title: model.creator + " | The Rally Point",
      description: model.description,
      url: model.url,
      robots: "index, follow"
    };
  }

  function missingMeta() {
    return {
      title: "Player not listed | The Rally Point",
      description: "That player has no approved Hell Let Loose clips on The Rally Point.",
      url: ORIGIN + "/videos.html",
      robots: "noindex"
    };
  }

  function jsonLd(model) {
    var data = {
      "@context": "https://schema.org",
      "@type": "Person",
      name: model.creator,
      url: model.url,
      description: model.description
    };
    return JSON.stringify(data).replace(/</g, "\\u003c");
  }

  function renderPlatoons(platoons) {
    if (!platoons || !platoons.length) {
      return '<section class="player-platoons" aria-labelledby="player-platoons-heading"><h2 id="player-platoons-heading">Platoons</h2><p>No platoon is listed on these clips yet.</p></section>';
    }
    var items = platoons.map(function (platoon) {
      return '<li><a class="platoon-badge" href="' + escapeHtml(platoon.href) + '">' + escapeHtml(platoon.name) + "</a></li>";
    }).join("");
    return '<section class="player-platoons" aria-labelledby="player-platoons-heading"><h2 id="player-platoons-heading">Platoons</h2><ul class="player-platoon-list">' + items + "</ul></section>";
  }

  function renderBody(model) {
    var creator = escapeHtml(model.creator);
    return [
      "<p>Approved Hell Let Loose clips from <strong>" + creator + "</strong>. Free to watch. Each clip is hosted on YouTube.</p>",
      renderPlatoons(model.platoons),
      '<section class="player-clips" aria-labelledby="player-clips-heading">',
      '<h2 id="player-clips-heading">Clips</h2>',
      '<div class="video-grid" data-video-grid data-creator="' + creator + '">' + model.feedHtml + "</div>",
      "</section>",
      '<p class="page-actions"><a class="btn" href="/videos.html#submit-clip">Submit a clip</a></p>'
    ].join("");
  }

  function renderMissing() {
    return [
      '<div class="empty-state">',
      "<h2>Not on the board</h2>",
      "<p>That player has no approved clips. Profiles appear after HeHateMe reviews a YouTube link. Nothing here is a placeholder.</p>",
      '<p class="page-actions"><a class="btn" href="/videos.html">Watch clips</a> <a class="btn secondary" href="/videos.html#submit-clip">Submit a clip</a></p>',
      "</div>"
    ].join("");
  }

  return {
    ORIGIN: ORIGIN,
    escapeHtml: escapeHtml,
    jsonLd: jsonLd,
    metaFor: metaFor,
    missingMeta: missingMeta,
    modelFor: modelFor,
    renderBody: renderBody,
    renderMissing: renderMissing
  };
});
