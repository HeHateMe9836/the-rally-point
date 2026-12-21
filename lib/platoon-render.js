/* HTML for one platoon page. Used by the browser and /api/platoon-page.
   Live Discord numbers are not baked in. The page asks /api/discord-stats.
   Featured clips merge js/clips.js entries whose platoonSlug matches. */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  root.RALLY_PLATOON_RENDER = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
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
    var fieldsApi = root.RALLY_FIELDS;
    if (!fieldsApi || typeof fieldsApi.displayLogo !== "function") {
      if (typeof module === "object" && module.exports && typeof require === "function") {
        try {
          fieldsApi = require("./platoon-fields");
        } catch (error) {
          fieldsApi = null;
        }
      }
    }
    if (!fieldsApi || typeof fieldsApi.displayLogo !== "function") return "";
    return fieldsApi.displayLogo(value);
  }

  function modelFrom(entry, fields, discord, clips) {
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
      featured: platoon.featured === true,
      sponsor: String(platoon.sponsor || "").trim(),
      url: ORIGIN + "/platoons/" + entry.slug,
      roster: hqList(platoon.roster, 60, rosterItem),
      announcements: hqList(platoon.announcements, 12, announcementItem),
      featuredVideos: mergeFeatured(hqList(platoon.featuredVideos, 12, videoItem), entry.slug, Array.isArray(clips) ? clips : defaultShared())
    };
  }

  function defaultShared() {
    var api = root.RALLY_CLIPS;
    if (!api || typeof api.clips !== "function") return [];
    try {
      var list = api.clips();
      return Array.isArray(list) ? list : [];
    } catch (error) {
      return [];
    }
  }

  function playerPathFor(creator, shared) {
    var api = root.RALLY_CLIPS;
    if (!api || typeof api.playerPath !== "function") return "";
    var path = api.playerPath(creator, shared) || "";
    if (!/^\/players\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(path)) return "";
    return path;
  }

  function mergeFeatured(own, slug, shared) {
    var seen = Object.create(null);
    var out = [];
    function add(video) {
      if (!video || !YOUTUBE_ID.test(video.youtubeId) || !video.title) return;
      var existing = seen[video.youtubeId];
      if (existing) {
        if (!existing.playerPath && video.playerPath) existing.playerPath = video.playerPath;
        if (!existing.creator && video.creator) existing.creator = video.creator;
        return;
      }
      var copy = {
        youtubeId: video.youtubeId,
        title: video.title,
        creator: video.creator || ""
      };
      if (video.playerPath) copy.playerPath = video.playerPath;
      seen[video.youtubeId] = copy;
      out.push(copy);
    }
    (own || []).forEach(function (video) {
      if (video && !video.playerPath) {
        var path = playerPathFor(video.creator, shared);
        if (path) video.playerPath = path;
      }
      add(video);
    });
    (shared || []).forEach(function (clip) {
      if (!clip || String(clip.platoonSlug || "") !== slug) return;
      var item = videoItem(clip);
      if (!item) return;
      var path = playerPathFor(item.creator, shared);
      if (path) item.playerPath = path;
      add(item);
    });
    return out.slice(0, 12);
  }

  var YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

  function clipText(value, max) {
    var text = String(value == null ? "" : value).replace(/[\u0000-\u001F]/g, "").replace(/\s+/g, " ").trim();
    if (text.length > max) text = text.slice(0, max).trim();
    return text;
  }

  function hqList(value, limit, mapItem) {
    if (!Array.isArray(value)) return [];
    var out = [];
    for (var i = 0; i < value.length && out.length < limit; i++) {
      var item = mapItem(value[i]);
      if (item) out.push(item);
    }
    return out;
  }

  function rosterItem(item) {
    if (!item || typeof item !== "object") return null;
    var gamerTag = clipText(item.gamerTag, 40);
    if (!gamerTag) return null;
    return { gamerTag: gamerTag, role: clipText(item.role, 48) };
  }

  function announcementItem(item) {
    if (!item || typeof item !== "object") return null;
    var title = clipText(item.title, 100);
    var body = clipText(item.body, 500);
    if (!title && !body) return null;
    return { date: clipText(item.date, 32), title: title, body: body };
  }

  function videoItem(item) {
    if (!item || typeof item !== "object") return null;
    var youtubeId = clipText(item.youtubeId, 11);
    var title = clipText(item.title, 120);
    if (!YOUTUBE_ID.test(youtubeId) || !title) return null;
    return { youtubeId: youtubeId, title: title, creator: clipText(item.creator, 40) };
  }

  function renderRoster(roster) {
    if (!roster || !roster.length) return "";
    var items = roster.map(function (member) {
      var role = member.role ? '<span class="roster-role">' + escapeHtml(member.role) + "</span>" : "";
      return '<li><span class="roster-tag">' + escapeHtml(member.gamerTag) + "</span>" + role + "</li>";
    }).join("");
    return '<section class="platoon-roster" aria-labelledby="platoon-roster-heading"><h2 id="platoon-roster-heading">Member Roster</h2><ul class="roster-list">' + items + "</ul></section>";
  }

  function renderAnnouncements(items) {
    if (!items || !items.length) return "";
    var blocks = items.map(function (item) {
      return '<article class="announcement">' +
        (item.date ? '<p class="announcement-date">' + escapeHtml(item.date) + "</p>" : "") +
        (item.title ? "<h3>" + escapeHtml(item.title) + "</h3>" : "") +
        (item.body ? "<p>" + escapeHtml(item.body) + "</p>" : "") +
        "</article>";
    }).join("");
    return '<section class="platoon-announcements" aria-labelledby="platoon-announcements-heading"><h2 id="platoon-announcements-heading">Platoon Announcements</h2>' + blocks + "</section>";
  }

  function creatorHtml(video) {
    if (!video.creator) return "";
    var name = escapeHtml(video.creator);
    var path = video.playerPath && /^\/players\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(video.playerPath)
      ? video.playerPath
      : "";
    if (!path) return '<p class="highlight-creator">' + name + "</p>";
    return '<p class="highlight-creator"><a href="' + escapeHtml(path) + '">' + name + "</a></p>";
  }

  function renderHighlights(videos) {
    if (!videos || !videos.length) return "";
    var cards = videos.map(function (video) {
      var href = "https://www.youtube.com/watch?v=" + video.youtubeId;
      var thumb = "https://i.ytimg.com/vi/" + video.youtubeId + "/hqdefault.jpg";
      return '<li class="highlight-card"><a href="' + href + '" target="_blank" rel="noopener noreferrer"><img src="' + thumb + '" alt="" width="480" height="360" loading="lazy" decoding="async"><span>' + escapeHtml(video.title) + "</span></a>" +
        creatorHtml(video) +
        "</li>";
    }).join("");
    return '<section class="platoon-highlights" aria-labelledby="platoon-highlights-heading"><h2 id="platoon-highlights-heading">Featured Gameplay Highlights</h2><ul class="highlight-list">' + cards + "</ul></section>";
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
      ? '<div class="platoon-page-logo platoon-logo-custom"><img src="' + escapeHtml(model.logo) + '" alt="" width="76" height="76" decoding="async"></div>'
      : '<img class="platoon-page-logo" src="/emblem.svg" alt="" width="76" height="76">';
    var week = model.featured
      ? '<p class="week-badge">Platoon of the Week</p>'
      : "";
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
      week,
      meta.length ? '<p class="platoon-meta">' + meta.join(" · ") + "</p>" : "",
      tags ? '<ul class="tags">' + tags + "</ul>" : "",
      model.pitch ? '<p class="pitch">' + escapeHtml(model.pitch) + "</p>" : "",
      sponsor,
      live,
      join,
      "</div>",
      "</div>",
      renderRoster(model.roster),
      renderAnnouncements(model.announcements),
      renderHighlights(model.featuredVideos),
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
