/* Gameplay grid for the homepage, videos.html, and player profiles.
   Clip records live in js/clips.js. This file only paints them. */
(function () {
  var EMBED_ALLOW = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
  var ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;
  var CHANNEL = {
    name: "HeHateMe",
    url: "https://www.youtube.com/@HeHateMe9836"
  };

  function allClips() {
    var api = window.RALLY_CLIPS;
    if (!api || typeof api.clips !== "function") return [];
    var list = api.clips();
    return Array.isArray(list) ? list : [];
  }

  function renderGameplay() {
    var rallyCode = window.RALLY_POINT_DISCORD_INVITE;
    if (rallyCode && /^[A-Za-z0-9-]{2,32}$/.test(rallyCode)) {
      document.querySelectorAll("[data-rally-discord]").forEach(function (link) {
        link.href = "https://discord.gg/" + rallyCode;
      });
    }

    document.querySelectorAll("[data-channel-link]").forEach(function (link) {
      link.href = CHANNEL.url;
    });

    var clips = allClips();
    window.RALLY_VIDEO_COUNT = clips.length;
    if (!window.RALLY_CLIPS || typeof window.RALLY_CLIPS.renderFeed !== "function") return;

    document.querySelectorAll("[data-video-grid]").forEach(function (grid) {
      var creator = grid.getAttribute("data-creator") || "";
      var videos = creator ? clips.filter(function (clip) { return clip.creator === creator; }) : clips.slice();
      var rawLimit = grid.getAttribute("data-limit");
      var limit = rawLimit ? Number(rawLimit) : videos.length;
      if (!Number.isFinite(limit) || limit < 1) limit = videos.length;
      grid.innerHTML = window.RALLY_CLIPS.renderFeed(videos.slice(0, limit));
      bindGrid(grid);
    });
  }

  function bindGrid(grid) {
    grid.querySelectorAll(".video-thumb").forEach(function (button) {
      button.addEventListener("click", function () {
        var id = button.getAttribute("data-youtube-id") || "";
        if (!ID_PATTERN.test(id)) return;
        var title = button.getAttribute("data-title") || "Hell Let Loose gameplay";
        if (typeof window.va === "function") {
          window.va("event", { name: "video played", data: { video: id } });
        }
        var frame = button.parentElement;
        if (frame) frame.replaceChildren(createEmbed(id, title));
      });
    });
    grid.querySelectorAll(".video-thumb img").forEach(function (img) {
      img.addEventListener("error", function () {
        img.remove();
      });
    });
  }

  function createEmbed(id, title) {
    var iframe = document.createElement("iframe");
    iframe.src = "https://www.youtube-nocookie.com/embed/" + id + "?autoplay=1";
    iframe.title = title;
    iframe.loading = "lazy";
    iframe.setAttribute("allow", EMBED_ALLOW);
    iframe.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    iframe.setAttribute("allowfullscreen", "");
    return iframe;
  }

  window.RALLY_VIDEO_COUNT = allClips().length;
  window.RALLY_RENDER_VIDEOS = renderGameplay;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", renderGameplay);
  } else {
    renderGameplay();
  }
})();
