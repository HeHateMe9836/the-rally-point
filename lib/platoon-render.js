/* HTML for one platoon page. Used by the browser and /api/platoon-page.
   Live Discord numbers are not baked in. The page asks /api/discord-stats. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.RALLY_PLATOON_RENDER = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var ORIGIN = "https://www.hllrallypoint.com";
  var BADGE = ORIGIN + "/badge.png";

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeLogo(value) {
    try {
      var url = new URL(String(value || ""));
      if (url.protocol !== "https:") return "";
      if (url.username || url.password) return "";
      return url.href;
    } catch (error) {
      return "";
    }
  }

  function modelFrom(entry, fields, discord) {
    var platoon = entry.platoon;
    var region = fields && fields.regionById ? fields.regionById(platoon.region) : null;
    var invite = fields && fields.normalizeDiscordInvite ? fields.normalizeDiscordInvite(platoon.discord) : "";
    var code = invite && discord && discord.extractCode ? discord.extractCode(invite) : "";
    var members = Number(platoon.members);
    var styles = Array.isArray(platoon.playstyles) ? platoon.playstyles.map(function (style) {
      return String(style);
    }).filter(Boolean) : [];
    return {
      slug: entry.slug,
      name: String(platoon.name).trim(),
      pitch: String(platoon.pitch || "").replace(/\s+/g, " ").trim(),
      regionLabel: region ? region.flag + " " + region.label : "",
      platform: String(platoon.platform || "").trim(),
      playstyles: styles,
      members: Number.isFinite(members) && members > 0 ? Math.round(members) : null,
      invite: invite,
      code: code,
      logo: safeLogo(platoon.logo),
      sponsor: String(platoon.sponsor || "").trim(),
      url: ORIGIN + "/platoons/" + entry.slug
    };
  }

  function metaFor(model) {
    var bits = [];
    if (model.regionLabel) bits.push(model.regionLabel);
    if (model.platform) bits.push(model.platform);
    var where = bits.join(" · ");
    var description = model.name + " is a Hell Let Loose platoon on The Rally Point.";
    if (where) description += " " + where + ".";
    if (model.pitch) description += " " + model.pitch;
    if (description.length > 160) description = description.slice(0, 157).replace(/\s+\S*$/, "") + "…";
    return {
      title: model.name + " | Hell Let Loose Platoon",
      description: description,
      url: model.url,
      robots: "index, follow"
    };
  }

  function jsonLd(model) {
    var data = {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: model.name,
      url: model.url,
      description: model.pitch || metaFor(model).description,
      memberOf: {
        "@type": "Organization",
        name: "The Rally Point",
        url: ORIGIN + "/"
      }
    };
    if (model.invite) data.sameAs = [model.invite];
    return JSON.stringify(data).replace(/</g, "\\u003c");
  }

  function badgeHtml(model) {
    return '<a href="' + model.url + '"><img alt="Listed on The Rally Point" src="' + BADGE + '" width="320" height="80"></a>';
  }

  function badgeMarkdown(model) {
    return "[![Listed on The Rally Point](" + BADGE + ")](" + model.url + ")";
  }

  function renderBody(model) {
    var meta = [];
    if (model.regionLabel) meta.push(escapeHtml(model.regionLabel));
    if (model.platform) meta.push(escapeHtml(model.platform));
    if (model.members != null) meta.push(escapeHtml(String(model.members)) + " listed members");
    var tags = model.playstyles.map(function (style) {
      return "<li>" + escapeHtml(style) + "</li>";
    }).join("");
    var logo = model.logo
      ? '<img class="platoon-page-logo" src="' + escapeHtml(model.logo) + '" alt="" width="76" height="76">'
      : '<img class="platoon-page-logo" src="/emblem.svg" alt="" width="76" height="76">';
    var sponsor = model.sponsor
      ? '<p class="presented">Featured, presented by ' + escapeHtml(model.sponsor) + "</p>"
      : "";
    var join = model.invite
      ? '<p class="page-actions"><a class="btn discord-btn" data-discord-join="platoon" href="' + escapeHtml(model.invite) + '" target="_blank" rel="noopener noreferrer">Join Discord</a></p>'
      : '<p>This listing has no Discord invite yet.</p>';
    var live = model.code
      ? '<p id="platoon-live" class="platoon-live" data-discord-code="' + escapeHtml(model.code) + '">Loading live Discord counts…</p>'
      : '<p id="platoon-live" class="platoon-live">No Discord invite is on this listing, so there is no live count.</p>';
    var snippet = badgeHtml(model);
    var markdown = badgeMarkdown(model);
    return [
      '<div class="platoon-page-top">',
      logo,
      "<div>",
      meta.length ? '<p class="platoon-meta">' + meta.join(" · ") + "</p>" : "",
      tags ? '<ul class="tags">' + tags + "</ul>" : "",
      model.pitch ? '<p class="pitch">' + escapeHtml(model.pitch) + "</p>" : "",
      sponsor,
      live,
      join,
      "</div>",
      "</div>",
      '<section class="badge-kit" id="badge">',
      "<h2>Get your Rally Point badge</h2>",
      "<p>Put this on Discord or your own site. It links back to this platoon on The Rally Point.</p>",
      '<p><img src="/badge.png" width="320" height="80" alt="Listed on The Rally Point"></p>',
      "<h3>HTML</h3>",
      '<pre id="badge-html">' + escapeHtml(snippet) + "</pre>",
      '<button type="button" class="btn secondary" data-copy="badge-html">Copy HTML</button>',
      "<h3>Markdown</h3>",
      '<pre id="badge-markdown">' + escapeHtml(markdown) + "</pre>",
      '<button type="button" class="btn secondary" data-copy="badge-markdown">Copy markdown</button>',
      "</section>"
    ].join("");
  }

  function renderMissing() {
    return [
      '<div class="empty-state">',
      "<h2>Not on the board</h2>",
      "<p>That platoon is not listed. The directory only shows platoons HeHateMe has reviewed. Nothing here is a placeholder.</p>",
      '<p class="page-actions"><a class="btn" href="/platoons.html">Browse platoons</a> <a class="btn secondary" href="/signup.html">List your platoon</a></p>',
      "</div>"
    ].join("");
  }

  function itemList(entries) {
    return {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: "Hell Let Loose platoons",
      url: ORIGIN + "/platoons.html",
      numberOfItems: entries.length,
      itemListElement: entries.map(function (entry, index) {
        return {
          "@type": "ListItem",
          position: index + 1,
          name: String(entry.platoon.name).trim(),
          url: ORIGIN + "/platoons/" + entry.slug
        };
      })
    };
  }

  return {
    ORIGIN: ORIGIN,
    escapeHtml: escapeHtml,
    modelFrom: modelFrom,
    metaFor: metaFor,
    jsonLd: jsonLd,
    renderBody: renderBody,
    renderMissing: renderMissing,
    itemList: itemList
  };
});
