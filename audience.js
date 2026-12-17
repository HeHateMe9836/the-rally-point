/* Real audience figures for the sponsor kit and the media kit.
   Counts come from platoons.js, videos.js, and /api/discord-stats.
   Monthly visitors are never filled in here. */
(function () {
  function setText(id, value) {
    var node = document.getElementById(id);
    if (node) node.textContent = value;
  }

  function platoonCount() {
    var source = window.RALLY_PLATOONS;
    if (!Array.isArray(source)) return 0;
    return source.filter(function (platoon) {
      return platoon && typeof platoon === "object" && String(platoon.name || "").trim();
    }).length;
  }

  function videoCount() {
    var count = Number(window.RALLY_VIDEO_COUNT);
    return Number.isFinite(count) && count >= 0 ? count : null;
  }

  function formatCount(value) {
    return Number(value).toLocaleString("en-US");
  }

  function inviteCode() {
    var discord = window.RALLY_DISCORD;
    if (!discord || !discord.extractCode) return "";
    return discord.extractCode(window.RALLY_POINT_DISCORD_INVITE || "");
  }

  function inviteUrl() {
    var discord = window.RALLY_DISCORD;
    if (!discord || !discord.inviteUrl) return "";
    return discord.inviteUrl(window.RALLY_POINT_DISCORD_INVITE || "");
  }

  function asResult(data) {
    if (!data || typeof data !== "object") return null;
    if (Array.isArray(data.results)) return data.results[0] || null;
    if (typeof data.ok === "boolean") return data;
    return null;
  }

  function usable(stat) {
    return !!(stat && stat.ok && Number.isFinite(stat.members) && Number.isFinite(stat.online));
  }

  function paintDiscord(stat, code) {
    var note = document.getElementById("discord-stat-note");
    if (!code) {
      setText("stat-discord-members", "Unavailable");
      setText("stat-discord-online", "Unavailable");
      if (note) note.textContent = "No community invite is configured, so this count is not shown.";
      return;
    }
    if (!usable(stat)) {
      setText("stat-discord-members", "Unavailable");
      setText("stat-discord-online", "Unavailable");
      if (note) note.textContent = "The live count comes from the Discord invite. It is unavailable right now, and it is not estimated.";
      return;
    }
    setText("stat-discord-members", formatCount(stat.members));
    setText("stat-discord-online", formatCount(stat.online));
    if (note) {
      var name = stat.name ? String(stat.name) + ". " : "";
      note.textContent = name + "Live member and online counts from Discord. Not an estimate.";
    }
  }

  function wireJoin() {
    var url = inviteUrl();
    document.querySelectorAll("[data-community-join]").forEach(function (link) {
      if (!url) {
        link.hidden = true;
        return;
      }
      link.href = url;
      link.hidden = false;
    });
  }

  function wirePrint() {
    var button = document.getElementById("print-kit");
    if (!button) return;
    button.addEventListener("click", function () {
      window.print();
    });
  }

  function loadDiscord(code) {
    if (!code) {
      paintDiscord(null, "");
      return;
    }
    fetch("/api/discord-stats?code=" + encodeURIComponent(code), { headers: { Accept: "application/json" } })
      .then(function (res) {
        if (!res.ok) return null;
        return res.json();
      })
      .then(function (data) {
        paintDiscord(asResult(data), code);
      })
      .catch(function () {
        paintDiscord(null, code);
      });
  }

  function init() {
    setText("stat-platoons", String(platoonCount()));
    var videos = videoCount();
    setText("stat-videos", videos == null ? "Unavailable" : String(videos));
    wireJoin();
    wirePrint();
    loadDiscord(inviteCode());
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
