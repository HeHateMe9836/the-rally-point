/* Approved Hell Let Loose clips. This is the only clip list.
   videos.html, /players/<slug>, and platoon HQ pages all read it.
   To feature a clip HeHateMe approved, put one object at the top:
   { youtubeId, title, creator, platoonSlug, category, date }
   videos.html, the homepage grid, and player profiles paint CLIPS in
   array order, so newest approved uploads belong first.
   youtubeId is the 11-character YouTube id.
   creator is the player's gamer tag. That tag gets /players/<slug>.
   platoonSlug is optional. When it matches a directory slug, the clip
   is also listed on that platoon's HQ page.
   Do not invent clips, players, or platoons. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.RALLY_CLIPS = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
  var SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

  var CLIPS = [
    { youtubeId: "kMqXI6Sbv8M", title: "Hell Let Loose Clip", creator: "HeHateMe#9836", date: "2026-12-23" },
    { youtubeId: "fm7xkVc-aY8", title: "Hell Let Loose Clip", creator: "HeHateMe#9836", date: "2026-12-23" },
    { youtubeId: "fcxUtO37y7Y", title: "Hell Let Loose Clip", creator: "HeHateMe#9836", date: "2026-12-23" },
    { youtubeId: "5_Nd7AtOS0U", title: "Hell Let Loose Clip", creator: "HeHateMe#9836", date: "2026-12-23" },
    { youtubeId: "LdLi3jGRbbA", title: "Hell Let Loose Clip", creator: "HeHateMe#9836", date: "2026-12-23" },
    { youtubeId: "w6e7wYWLTKY", title: "Hell Let Loose Clip", creator: "HeHateMe#9836", date: "2026-12-23" },
    { youtubeId: "bRDW-9ORzLY", title: "Hell Let Loose Clip", creator: "HeHateMe#9836", date: "2026-12-23" },
    { youtubeId: "v9NzTvjcbyM", title: "Hell Let Loose Clip", creator: "HeHateMe#9836", date: "2026-12-23" },
    { youtubeId: "zbWsFUEG0uY", title: "Hell Let Loose MG Clip", creator: "HeHateMe#9836" },
    { youtubeId: "OefXpv3bq_w", title: "Hell Let Loose MG Clip", creator: "HeHateMe#9836" },
    { youtubeId: "1oNaAEUqJy0", title: "Hell Let Loose MG Clip", creator: "HeHateMe#9836" },
    { youtubeId: "sVjn2FV0di4", title: "Hell Let Loose MG Clip", creator: "HeHateMe#9836" },
    { youtubeId: "zGwPs8dC_JY", title: "Hell Let Loose MG clip", creator: "HeHateMe#9836" },
    { youtubeId: "FoGfBEFC15o", title: "Hell Let Loose MG clip", creator: "HeHateMe#9836" },
    { youtubeId: "Xkr41uN2K-w", title: "Hell Let Loose MG clip", creator: "HeHateMe#9836" },
    { youtubeId: "dYPTJBj4kLc", title: "Hell.Let Loose MG clip", creator: "HeHateMe#9836" },
    { youtubeId: "qtqmqf74fXo", title: "Hell Let Loose MG Gameplay", creator: "HeHateMe#9836" },
    { youtubeId: "GAhCpSKxi_g", title: "Hell Let Loose MG clip", creator: "HeHateMe#9836" }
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
    var clip = { youtubeId: youtubeId, title: title, creator: creator };
    if (platoonSlug) clip.platoonSlug = platoonSlug;
    if (category) clip.category = category;
    if (date) clip.date = date;
    return clip;
  }

  function clips() {
    var out = [];
    CLIPS.forEach(function (item) {
      var clip = normalize(item);
      if (clip) out.push(clip);
    });
    return out;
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
    return '<figure class="video-card">' +
      '<div class="video-frame">' +
      '<button type="button" class="video-thumb" data-youtube-id="' + video.youtubeId + '" data-title="' + title + '" aria-label="Play ' + title + " by " + creator + " (" + position + ')">' +
      '<img src="https://i.ytimg.com/vi/' + video.youtubeId + '/hqdefault.jpg" alt="" width="480" height="360" loading="lazy" decoding="async">' +
      '<span class="video-play" aria-hidden="true"></span>' +
      "</button></div>" +
      "<figcaption><h3>" + title + "</h3>" +
      '<p class="video-byline">' + byline + "</p>" +
      badge + category + dated +
      '<a href="https://www.youtube.com/watch?v=' + video.youtubeId + '" target="_blank" rel="noopener noreferrer">Watch on YouTube</a>' +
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
    labelFromSlug: labelFromSlug,
    memberships: memberships,
    normalize: normalize,
    playerPath: playerPath,
    platoonPath: platoonPath,
    renderFeed: renderFeed,
    slugify: slugify
  };
});
