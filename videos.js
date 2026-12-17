/* Gameplay clips shared by the homepage and videos.html.
   To add a video, append one object: { id, title }.
   id is the YouTube video id. title is the oEmbed title, trimmed.
   Fetched from https://www.youtube.com/oembed on 2026-12-17. */
(function () {
  var GAMEPLAY_VIDEOS = [
    { id: "zbWsFUEG0uY", title: "Hell Let Loose MG Clip" },
    { id: "OefXpv3bq_w", title: "Hell Let Loose MG Clip" },
    { id: "1oNaAEUqJy0", title: "Hell Let Loose MG Clip" },
    { id: "sVjn2FV0di4", title: "Hell Let Loose MG Clip" },
    { id: "zGwPs8dC_JY", title: "Hell Let Loose MG clip" },
    { id: "FoGfBEFC15o", title: "Hell Let Loose MG clip" },
    { id: "Xkr41uN2K-w", title: "Hell Let Loose MG clip" },
    { id: "dYPTJBj4kLc", title: "Hell.Let Loose MG clip" },
    { id: "qtqmqf74fXo", title: "Hell Let Loose MG Gameplay" },
    { id: "GAhCpSKxi_g", title: "Hell Let Loose MG clip" }
  ];

  window.RALLY_VIDEO_COUNT = GAMEPLAY_VIDEOS.length;

  var CHANNEL = {
    name: "HeHateMe",
    url: "https://www.youtube.com/@HeHateMe9836"
  };

  var EMBED_ALLOW = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
  var ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;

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

    document.querySelectorAll("[data-video-grid]").forEach(function (grid) {
      var rawLimit = grid.getAttribute("data-limit");
      var limit = rawLimit ? Number(rawLimit) : GAMEPLAY_VIDEOS.length;
      if (!Number.isFinite(limit) || limit < 1) limit = GAMEPLAY_VIDEOS.length;
      var videos = GAMEPLAY_VIDEOS.slice(0, limit);
      var cards = videos.map(function (video, index) {
        return createCard(video, index, videos.length);
      }).filter(Boolean);
      grid.replaceChildren.apply(grid, cards);
    });
  }

  function createCard(video, index, total) {
    if (!video || !ID_PATTERN.test(video.id)) return null;

    var title = video.title || "Hell Let Loose gameplay";
    var figure = document.createElement("figure");
    figure.className = "video-card";

    var frame = document.createElement("div");
    frame.className = "video-frame";

    var button = document.createElement("button");
    button.type = "button";
    button.className = "video-thumb";
    button.setAttribute("aria-label", "Play " + title + " by HeHateMe (" + (index + 1) + " of " + total + ")");

    var img = document.createElement("img");
    img.src = "https://i.ytimg.com/vi/" + video.id + "/hqdefault.jpg";
    img.alt = "";
    img.loading = "lazy";
    img.decoding = "async";
    img.width = 480;
    img.height = 360;
    img.addEventListener("error", function () {
      img.remove();
    });

    var play = document.createElement("span");
    play.className = "video-play";
    play.setAttribute("aria-hidden", "true");

    button.append(img, play);
    button.addEventListener("click", function () {
      if (typeof window.va === "function") {
        window.va("event", { name: "video played", data: { video: video.id } });
      }
      frame.replaceChildren(createEmbed(video.id, title));
    });

    frame.append(button);

    var caption = document.createElement("figcaption");
    var heading = document.createElement("h3");
    heading.textContent = title;

    var byline = document.createElement("p");
    byline.className = "video-byline";
    byline.textContent = "by HeHateMe";

    var watch = document.createElement("a");
    watch.href = "https://www.youtube.com/watch?v=" + video.id;
    watch.target = "_blank";
    watch.rel = "noopener noreferrer";
    watch.textContent = "Watch on YouTube";
    watch.setAttribute("aria-label", "Watch " + title + " by HeHateMe on YouTube");

    caption.append(heading, byline, watch);
    figure.append(frame, caption);
    return figure;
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

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", renderGameplay);
  } else {
    renderGameplay();
  }
})();
