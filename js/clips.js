/* Approved Hell Let Loose clips. This is the only clip list.
   videos.html, /players/<slug>, and platoon HQ pages all read it.
   To feature a clip HeHateMe approved, put one object at the top:
   { youtubeId, title, creator, platoonSlug, category, date, format, views }
   videos.html, the homepage grid, and player profiles paint CLIPS in
   array order, so newest approved uploads belong first.
   youtubeId is the 11-character YouTube id.
   creator is the player's gamer tag. That tag gets /players/<slug>.
   platoonSlug is optional. When it matches a directory slug, the clip
   is also listed on that platoon's HQ page.
   format is optional. Use "short" for a YouTube Short so cards stay 9:16
   and outbound links open /shorts/<id>.
   views is optional. Use the live YouTube view count as a whole number.
   Short cards show a milestone badge from 500 views upward.
   Do not invent clips, players, platoons, or view counts. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.RALLY_CLIPS = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
  var SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

  var CLIPS = [
    { youtubeId: "fuaQDS8qRqM", title: "Painting the walls red!", creator: "HeHateMe#9836", date: "2027-01-02", format: "short", views: 990 },
    { youtubeId: "6kzqkeYZfLc", title: "2nd Rangers for the win!", creator: "HeHateMe#9836", date: "2027-01-01", format: "short", views: 198 },
    { youtubeId: "0SKG0Eo-Kzk", title: "No Flanky Flanky!", creator: "HeHateMe#9836", date: "2026-12-31", format: "short", views: 15 },
    { youtubeId: "KcJVAdXG7Lw", title: "Can you see the enemy?", creator: "HeHateMe#9836", date: "2026-12-31", format: "short", views: 1064 },
    { youtubeId: "iNE1kmlVy5M", title: "December 30, 2026", creator: "HeHateMe#9836", date: "2026-12-30", format: "short", views: 1146 },
    { youtubeId: "68l9MSrmVdk", title: "Hipfire Headshot!", creator: "HeHateMe#9836", date: "2026-12-30", format: "short", views: 1024 },
    { youtubeId: "r-1O32XUhec", title: "Not On My Watch!", creator: "HeHateMe#9836", date: "2026-12-29", format: "short", views: 915 },
    { youtubeId: "ABOacXI8TBg", title: "Supply Truck & Commander Eliminated!", creator: "HeHateMe#9836", date: "2026-12-28", format: "short", views: 770 },
    { youtubeId: "8YfYbVLz4ZE", title: "MG Covering Push!", creator: "HeHateMe#9836", date: "2026-12-28", format: "short", views: 659 },
    { youtubeId: "9fODaIhT_A4", title: "MG Effective!", creator: "HeHateMe#9836", date: "2026-12-27", format: "short", views: 1243 },
    { youtubeId: "IaAa0HDk3eA", title: "Using MG Like a Sniper!", creator: "HeHateMe#9836", date: "2026-12-27", format: "short", views: 1243 },
    { youtubeId: "3c5Dw6Kra-Y", title: "All but one! Garrison Marked.", creator: "HeHateMe#9836", date: "2026-12-27", format: "short", views: 1088 },
    { youtubeId: "64oDOBorkgw", title: "Pure Chaos! Enemy Advancing!", creator: "HeHateMe#9836", date: "2026-12-26", format: "short", views: 1213 },
    { youtubeId: "0Ln0dLit4Ic", title: "The Hunter Becomes The Hunted", creator: "HeHateMe#9836", date: "2026-12-25", format: "short", views: 1175 },
    { youtubeId: "C2dgJBvbPEU", title: "Poor Little Fella!", creator: "HeHateMe#9836", date: "2026-12-25", format: "short", views: 78 },
    { youtubeId: "xUTdXeBEu5E", title: "Road Raging Bastard!", creator: "HeHateMe#9836", date: "2026-12-25", format: "short", views: 1342 },
    { youtubeId: "vjZQDEb36Zk", title: "Found Their Garrison!", creator: "HeHateMe#9836", date: "2026-12-25", format: "short", views: 1424 },
    { youtubeId: "ewTA4QBzwkE", title: "Squad & Outpost Deleted!", creator: "HeHateMe#9836", date: "2026-12-25", format: "short", views: 1298 },
    { youtubeId: "oL7xjFcZulk", title: "MG Trench Cleanup On Aisle #4", creator: "HeHateMe#9836", date: "2026-12-24", format: "short", views: 728 },
    { youtubeId: "3QSsqkh0GP8", title: "It's All About Them Angles!", creator: "HeHateMe#9836", date: "2026-12-24", format: "short", views: 1120 },
    { youtubeId: "fwpF_4khRVE", title: "Harry! You're Alive, But You're A Horrible Shot!", creator: "HeHateMe#9836", date: "2026-12-24", format: "short", views: 1249 },
    { youtubeId: "TuAuCGE8vGI", title: "ping ping!", creator: "HeHateMe#9836", date: "2026-12-24", format: "short", views: 1265 },
    { youtubeId: "N_5EO5dsr7Q", title: "MG Hip Fire Cleanup!", creator: "HeHateMe#9836", date: "2026-12-24", format: "short", views: 1253 },
    { youtubeId: "v9NzTvjcbyM", title: "Flank Denied! Go Around!", creator: "HeHateMe#9836", date: "2026-12-23", format: "short", views: 1112 }
  ];

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function clipText(value, max) {
    var text = String(value == null ? "" : value).replace(/[\u0000-\u001F]/g, "").replace(/\s+/g, " ").trim();
    if (text.length > max) text = text.slice(0, max).trim();
    return text;
  }

  function slugify(value) {
    var text = String(value == null ? "" : value).normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
    text = text.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    if (text.length > 80) text = text.slice(0, 80).replace(/-+$/g, "");
    return text;
  }

  function parseViews(value) {
    if (typeof value === "number") {
      if (!Number.isFinite(value) || value < 0) return null;
      return Math.floor(value);
    }
    if (typeof value === "string") {
      var text = value.replace(/,/g, "").trim();
      if (!/^\d+$/.test(text)) return null;
      var parsed = Number(text);
      if (!Number.isFinite(parsed) || parsed < 0) return null;
      return parsed;
    }
    return null;
  }

  function formatViewBadge(views) {
    var count = parseViews(views);
    if (count == null || count < 500) return null;
    if (count < 1000) return { label: "500+ views", tier: "500" };
    if (count < 1000000) {
      var k = Math.floor(count / 1000);
      return { label: k + "K+ views", tier: "1k" };
    }
    var m = Math.floor(count / 1000000);
    return { label: m + "M+ views", tier: "1m" };
  }

  function normalize(item) {
    if (!item || typeof item !== "object") return null;
    var youtubeId = clipText(item.youtubeId || item.id, 11);
    var title = clipText(item.title, 120);
    var creator = clipText(item.creator, 40);
    if (!YOUTUBE_ID.test(youtubeId) || !title || !creator) return null;
    var platoonSlug = clipText(item.platoonSlug, 80).toLowerCase();
    if (platoonSlug && !SLUG.test(platoonSlug)) platoonSlug = "";
    var category = clipText(item.category, 80);
    var date = clipText(item.date, 32);
    var format = clipText(item.format, 16).toLowerCase();
    var isShort = format === "short" || item.isShort === true || item.short === true;
    var views = parseViews(item.views);
    var clip = { youtubeId: youtubeId, title: title, creator: creator };
    if (platoonSlug) clip.platoonSlug = platoonSlug;
    if (category) clip.category = category;
    if (date) clip.date = date;
    if (isShort) clip.format = "short";
    if (views != null) clip.views = views;
    return clip;
  }

  function isShortClip(clip) {
    return !!(clip && clip.format === "short");
  }

  function watchUrl(clip) {
    var id = clip && clip.youtubeId ? clip.youtubeId : "";
    if (!YOUTUBE_ID.test(id)) return "";
    return isShortClip(clip)
      ? "https://www.youtube.com/shorts/" + id
      : "https://www.youtube.com/watch?v=" + id;
  }

  function thumbUrl(clip) {
    var id = clip && clip.youtubeId ? clip.youtubeId : "";
    if (!YOUTUBE_ID.test(id)) return "";
    return isShortClip(clip)
      ? "https://i.ytimg.com/vi/" + id + "/oar2.jpg"
      : "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg";
  }

  function clips() {
    var out = [];
    CLIPS.forEach(function (item) {
      var clip = normalize(item);
      if (clip) out.push(clip);
    });
    return out;
  }

  function shortsCount(list) {
    var videos = normalizeList(list);
    var tagged = 0;
    videos.forEach(function (clip) {
      if (isShortClip(clip)) tagged += 1;
    });
    return tagged || videos.length;
  }

  function normalizeList(list) {
    var source = Array.isArray(list) ? list : clips();
    var out = [];
    source.forEach(function (item) {
      var clip = normalize(item);
      if (clip) out.push(clip);
    });
    return out;
  }

  function indexCreators(list) {
    var byName = Object.create(null);
    var bySlug = Object.create(null);
    var ordered = [];
    normalizeList(list).forEach(function (clip) {
      if (byName[clip.creator]) return;
      var base = slugify(clip.creator) || "player";
      var slug = base;
      var n = 2;
      while (bySlug[slug]) {
        var suffix = "-" + n;
        var room = 80 - suffix.length;
        slug = (room > 0 ? base.slice(0, room).replace(/-+$/g, "") : "player") + suffix;
        n += 1;
        if (n > 1000) return;
      }
      byName[clip.creator] = slug;
      bySlug[slug] = clip.creator;
      ordered.push({ creator: clip.creator, slug: slug });
    });
    return { byName: byName, bySlug: bySlug, list: ordered };
  }

  function creators(list) {
    return indexCreators(list).list;
  }

  function playerPath(creator, list) {
    var name = clipText(creator, 40);
    if (!name) return "";
    var slug = indexCreators(list).byName[name];
    if (!slug || !SLUG.test(slug)) return "";
    return "/players/" + slug;
  }

  function platoonPath(slug) {
    var safe = clipText(slug, 80).toLowerCase();
    if (!SLUG.test(safe)) return "";
    return "/platoons/" + safe;
  }

  function labelFromSlug(slug) {
    return String(slug || "").split("-").map(function (part) {
      if (!part) return "";
      return part.charAt(0).toUpperCase() + part.slice(1);
    }).filter(Boolean).join(" ");
  }

  function findCreator(slug, list) {
    var wanted = slugify(slug);
    if (!wanted) return null;
    var source = normalizeList(list);
    var index = indexCreators(source);
    var creator = index.bySlug[wanted];
    if (!creator) return null;
    return {
      creator: creator,
      slug: wanted,
      clips: source.filter(function (clip) { return clip.creator === creator; })
    };
  }

  function memberships(list, creator, entries) {
    var name = clipText(creator, 40);
    var source = normalizeList(list);
    var slugs = [];
    source.forEach(function (clip) {
      if (clip.creator !== name || !clip.platoonSlug) return;
      if (slugs.indexOf(clip.platoonSlug) === -1) slugs.push(clip.platoonSlug);
    });
    var roster = Array.isArray(entries) ? entries : [];
    roster.forEach(function (entry) {
      if (!entry || !entry.slug || !SLUG.test(entry.slug)) return;
      var members = entry.platoon && Array.isArray(entry.platoon.roster) ? entry.platoon.roster : [];
      var listed = members.some(function (member) {
        return member && clipText(member.gamerTag, 40) === name;
      });
      if (listed && slugs.indexOf(entry.slug) === -1) slugs.push(entry.slug);
    });
    return slugs.map(function (slug) {
      var entry = null;
      for (var i = 0; i < roster.length; i += 1) {
        if (roster[i] && roster[i].slug === slug) entry = roster[i];
      }
      var platoonName = entry && entry.platoon ? clipText(entry.platoon.name, 80) : "";
      return {
        slug: slug,
        name: platoonName || labelFromSlug(slug) || slug,
        href: "/platoons/" + slug
      };
    });
  }

  function renderCard(video, index, total, list) {
    var profile = playerPath(video.creator, list);
    var platoon = video.platoonSlug ? platoonPath(video.platoonSlug) : "";
    var title = escapeHtml(video.title);
    var creator = escapeHtml(video.creator);
    var position = (index + 1) + " of " + total;
    var shortClip = isShortClip(video);
    var byline = profile
      ? 'by <a href="' + profile + '">' + creator + "</a>"
      : "by " + creator;
    var badge = platoon
      ? '<p class="video-platoon"><a class="platoon-badge" href="' + platoon + '">' + escapeHtml(labelFromSlug(video.platoonSlug)) + "</a></p>"
      : "";
    var category = video.category
      ? '<p class="video-category">' + escapeHtml(video.category) + "</p>"
      : "";
    var dated = video.date
      ? '<p class="video-date">' + escapeHtml(video.date) + "</p>"
      : "";
    var viewBadge = shortClip ? formatViewBadge(video.views) : null;
    var viewsHtml = viewBadge
      ? '<p class="video-views"><span class="view-badge view-badge--' + escapeHtml(viewBadge.tier) + '">' + escapeHtml(viewBadge.label) + "</span></p>"
      : "";
    var thumb = thumbUrl(video);
    var fallback = shortClip ? "https://i.ytimg.com/vi/" + video.youtubeId + "/hqdefault.jpg" : "";
    var watch = watchUrl(video);
    var size = shortClip ? ' width="720" height="1280"' : ' width="480" height="360"';
    return '<figure class="video-card' + (shortClip ? " is-short" : "") + '">' +
      '<div class="video-frame">' +
      '<button type="button" class="video-thumb" data-youtube-id="' + video.youtubeId + '" data-title="' + title + '" aria-label="Play ' + title + " by " + creator + " (" + position + ')">' +
      '<img src="' + thumb + '" alt=""' + size + (fallback ? ' data-fallback="' + fallback + '"' : "") + ' loading="lazy" decoding="async">' +
      '<span class="video-play" aria-hidden="true"></span>' +
      "</button></div>" +
      "<figcaption><h3>" + title + "</h3>" +
      '<p class="video-byline">' + byline + "</p>" +
      badge + category + dated + viewsHtml +
      '<a href="' + watch + '" target="_blank" rel="noopener noreferrer">Watch on YouTube</a>' +
      "</figcaption></figure>";
  }

  function renderFeed(list) {
    var videos = normalizeList(list);
    return videos.map(function (video, index) {
      return renderCard(video, index, videos.length, videos);
    }).join("");
  }

  return {
    clips: clips,
    creators: creators,
    escapeHtml: escapeHtml,
    findCreator: findCreator,
    formatViewBadge: formatViewBadge,
    labelFromSlug: labelFromSlug,
    memberships: memberships,
    isShortClip: isShortClip,
    normalize: normalize,
    playerPath: playerPath,
    platoonPath: platoonPath,
    renderFeed: renderFeed,
    shortsCount: shortsCount,
    slugify: slugify,
    thumbUrl: thumbUrl,
    watchUrl: watchUrl
  };
});
