/* Shared clip submission rules for the browser and /api/submit-clip. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.RALLY_CLIP_FIELDS = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var CATEGORIES = [
    "General highlight",
    "Best Tank Kill",
    "Funniest Battlefield Moment",
    "Best Sniper Shot",
    "Most Epic Last Stand",
    "Best Squad Coordination"
  ];

  var LIMITS = {
    gamerTag: 40,
    title: 120,
    platoon: 80,
    notes: 500,
    youtubeUrl: 500
  };

  var YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

  function clean(value) {
    return String(value == null ? "" : value).replace(/[\u0000-\u001F]/g, "").trim();
  }

  function youtubeIdFrom(input) {
    var raw = clean(input);
    if (!raw || raw.length > LIMITS.youtubeUrl) return "";
    if (YOUTUBE_ID.test(raw)) return raw;
    if (!/^https?:\/\//i.test(raw)) {
      if (/^(www\.)?(m\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com|music\.youtube\.com)\//i.test(raw)) {
        raw = "https://" + raw.replace(/^(www\.)/i, "");
      } else {
        return "";
      }
    }
    var url;
    try {
      url = new URL(raw);
    } catch (error) {
      return "";
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") return "";
    if (url.username || url.password) return "";
    var host = url.hostname.toLowerCase().replace(/^www\./, "");
    if (host === "m.youtube.com" || host === "music.youtube.com" || host === "youtube-nocookie.com") {
      host = "youtube.com";
    }
    var parts = url.pathname.split("/").filter(Boolean);
    var id = "";
    if (host === "youtu.be") {
      id = parts[0] || "";
    } else if (host === "youtube.com") {
      if (parts[0] === "watch") id = url.searchParams.get("v") || "";
      else if (parts[0] === "shorts" || parts[0] === "embed" || parts[0] === "live" || parts[0] === "v") id = parts[1] || "";
    }
    id = clean(id);
    if (!YOUTUBE_ID.test(id)) return "";
    return id;
  }

  function sample(overrides) {
    return Object.assign({
      gamerTag: "HeHateMe#9836",
      youtubeUrl: "https://www.youtube.com/watch?v=zbWsFUEG0uY",
      title: "Hell Let Loose MG Clip",
      platoon: "",
      category: "General highlight",
      notes: "",
      company: ""
    }, overrides || {});
  }

  function validateClip(input) {
    var source = input && typeof input === "object" ? input : {};
    var errors = {};
    var gamerTag = clean(source.gamerTag);
    var youtubeRaw = clean(source.youtubeUrl);
    var youtubeId = youtubeIdFrom(source.youtubeUrl);
    var title = clean(source.title).replace(/\s+/g, " ");
    var platoon = clean(source.platoon).replace(/\s+/g, " ");
    var category = clean(source.category);
    var notes = clean(source.notes).replace(/\s+/g, " ");
    var company = clean(source.company);

    if (gamerTag.length < 2 || gamerTag.length > LIMITS.gamerTag) {
      errors.gamerTag = "Enter your gamer tag (2–40 characters).";
    }
    if (!youtubeRaw || youtubeRaw.length > LIMITS.youtubeUrl || !youtubeId) {
      errors.youtubeUrl = "Paste a YouTube link (watch, youtu.be, or shorts) or the 11-character video id.";
    }
    if (title.length < 2 || title.length > LIMITS.title) {
      errors.title = "Enter a clip title (2–120 characters).";
    }
    if (platoon.length > LIMITS.platoon) errors.platoon = "Keep the platoon name under 80 characters.";
    if (category && CATEGORIES.indexOf(category) === -1) {
      errors.category = "Choose a contest category or general highlight.";
    }
    if (notes.length > LIMITS.notes) errors.notes = "Keep the note under 500 characters.";

    return {
      ok: Object.keys(errors).length === 0,
      honeypot: company.length > 0,
      errors: errors,
      value: {
        gamerTag: gamerTag,
        youtubeId: youtubeId,
        youtubeUrl: youtubeId ? "https://www.youtube.com/watch?v=" + youtubeId : "",
        title: title,
        platoon: platoon,
        category: category || "General highlight",
        notes: notes
      }
    };
  }

  return {
    CATEGORIES: CATEGORIES,
    LIMITS: LIMITS,
    validateClip: validateClip,
    youtubeIdFrom: youtubeIdFrom
  };
});
