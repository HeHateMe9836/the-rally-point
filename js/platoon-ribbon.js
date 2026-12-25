/* Slim platoon shoutout ribbon for the homepage and directory.
   Reads window.RALLY_PLATOONS. Slugs come from RALLY_SLUG. Discord
   invites are accepted only through RALLY_FIELDS.normalizeDiscordInvite.
   A new approved listing in platoons.js appears here with no extra edit.
   Do not invent platoons or links. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.RALLY_RIBBON = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function listedPlatoons(list) {
    var source = Array.isArray(list) ? list : [];
    return source.filter(function (platoon) {
      return platoon && typeof platoon === "object" && String(platoon.name || "").trim();
    });
  }

  function inviteHref(platoon, fields) {
    if (!fields || typeof fields.normalizeDiscordInvite !== "function") return "";
    return fields.normalizeDiscordInvite(platoon && platoon.discord) || "";
  }

  function ribbonEntries(list, slugApi, fields) {
    var platoons = listedPlatoons(list);
    if (!slugApi || typeof slugApi.indexPlatoons !== "function") return [];
    var indexed = slugApi.indexPlatoons(platoons);
    var entries = [];
    indexed.forEach(function (item) {
      var platoon = item && item.platoon;
      var slug = item && item.slug ? String(item.slug) : "";
      if (!platoon || !SLUG.test(slug)) return;
      var discord = inviteHref(platoon, fields);
      if (!discord) return;
      entries.push({
        name: String(platoon.name).trim(),
        slug: slug,
        href: "/platoons/" + slug,
        discord: discord,
        featured: platoon.featured === true
      });
    });
    entries.sort(function (a, b) {
      if (a.featured === b.featured) return 0;
      return a.featured ? -1 : 1;
    });
    return entries;
  }

  function renderItem(entry, duplicate) {
    var featured = entry.featured === true;
    var tab = duplicate ? ' tabindex="-1"' : "";
    var star = featured
      ? '<span class="platoon-ribbon-star" title="Platoon of the Week"><span aria-hidden="true">★</span><span class="sr-only">Platoon of the Week</span></span>'
      : "";
    return '<li class="platoon-ribbon-item' + (featured ? " is-featured" : "") + '">' +
      star +
      '<a class="platoon-ribbon-name" href="' + escapeHtml(entry.href) + '"' + tab + ">" + escapeHtml(entry.name) + "</a>" +
      '<span class="platoon-ribbon-sep" aria-hidden="true">·</span>' +
      '<a class="platoon-ribbon-discord" href="' + escapeHtml(entry.discord) + '" target="_blank" rel="noopener noreferrer"' + tab + ">Discord</a>" +
      "</li>";
  }

  function renderTrack(entries, duplicate) {
    var items = entries.map(function (entry) {
      return renderItem(entry, duplicate);
    }).join("");
    if (duplicate) {
      return '<ul class="platoon-ribbon-track" aria-hidden="true" inert>' + items + "</ul>";
    }
    return '<ul class="platoon-ribbon-track">' + items + "</ul>";
  }

  function renderRibbon(entries) {
    if (!Array.isArray(entries) || !entries.length) return "";
    return '<p class="platoon-ribbon-label">' +
      '<span class="platoon-ribbon-dot" aria-hidden="true"></span>' +
      '<span class="platoon-ribbon-label-full">Active platoons</span>' +
      '<span class="platoon-ribbon-label-short">Live</span>' +
      "</p>" +
      '<div class="platoon-ribbon-viewport">' +
      '<div class="platoon-ribbon-marquee">' +
      renderTrack(entries, false) +
      renderTrack(entries, true) +
      "</div></div>";
  }

  function pauseMs(entries) {
    var count = Array.isArray(entries) ? entries.length : 0;
    return Math.max(42, count * 12);
  }

  function bindPause(host) {
    if (!host || host.dataset.ribbonBound === "1") return;
    host.dataset.ribbonBound = "1";
    var resumeTimer = 0;

    function pause() {
      host.classList.add("is-paused");
    }

    function resumeSoon() {
      if (resumeTimer) clearTimeout(resumeTimer);
      resumeTimer = setTimeout(function () {
        resumeTimer = 0;
        if (host.matches(":hover") || host.contains(document.activeElement)) return;
        host.classList.remove("is-paused");
      }, 1400);
    }

    host.addEventListener("pointerdown", pause);
    host.addEventListener("touchstart", pause, { passive: true });
    host.addEventListener("focusin", pause);
    host.addEventListener("pointerup", resumeSoon);
    host.addEventListener("touchend", resumeSoon);
    host.addEventListener("pointercancel", resumeSoon);
    host.addEventListener("focusout", function (event) {
      if (host.contains(event.relatedTarget)) return;
      resumeSoon();
    });
  }

  function mount(host, options) {
    var node = host;
    if (!node && typeof document !== "undefined") node = document.getElementById("platoon-ribbon");
    if (!node) return [];
    var opts = options || {};
    var list = opts.list != null ? opts.list : (typeof window !== "undefined" ? window.RALLY_PLATOONS : []);
    var slugApi = opts.slugApi || (typeof window !== "undefined" ? window.RALLY_SLUG : null);
    var fields = opts.fields || (typeof window !== "undefined" ? window.RALLY_FIELDS : null);
    var entries = ribbonEntries(list, slugApi, fields);
    var html = renderRibbon(entries);
    if (!html) {
      node.hidden = true;
      node.innerHTML = "";
      node.classList.remove("is-paused");
      return [];
    }
    node.hidden = false;
    node.innerHTML = html;
    var marquee = node.querySelector(".platoon-ribbon-marquee");
    if (marquee) marquee.style.animationDuration = pauseMs(entries) + "s";
    bindPause(node);
    return entries;
  }

  function init() {
    mount();
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
  }

  return {
    escapeHtml: escapeHtml,
    ribbonEntries: ribbonEntries,
    renderRibbon: renderRibbon,
    mount: mount
  };
});
