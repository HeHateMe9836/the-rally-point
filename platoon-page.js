/* Fills /platoon.html?id=slug and hydrates live counts on /platoons/<slug>.
   The server render is left in place when data-rendered="server". */
(function () {
  var slugApi = window.RALLY_SLUG;
  var fields = window.RALLY_FIELDS;
  var discord = window.RALLY_DISCORD;
  var render = window.RALLY_PLATOON_RENDER;

  function currentSlug() {
    var path = window.location.pathname.replace(/\/+$/, "");
    var match = path.match(/\/platoons\/([^/]+)$/);
    if (match) {
      try {
        return decodeURIComponent(match[1]);
      } catch (error) {
        return match[1];
      }
    }
    var params = new URLSearchParams(window.location.search);
    return params.get("id") || params.get("slug") || "";
  }

  function setMeta(name, attr, content) {
    var node = document.querySelector("meta[" + attr + '="' + name + '"]');
    if (node) node.setAttribute("content", content);
  }

  function setLink(rel, href) {
    var node = document.querySelector('link[rel="' + rel + '"]');
    if (node) node.setAttribute("href", href);
  }

  function applyMeta(meta) {
    document.title = meta.title;
    setMeta("description", "name", meta.description);
    setMeta("og:title", "property", meta.title);
    setMeta("og:description", "property", meta.description);
    setMeta("og:url", "property", meta.url);
    setMeta("twitter:title", "name", meta.title);
    setMeta("twitter:description", "name", meta.description);
    setLink("canonical", meta.url);
    var heading = document.getElementById("platoon-heading");
    if (heading) heading.textContent = meta.heading;
  }

  function show(heading, body, meta) {
    var root = document.getElementById("platoon-root");
    if (!root) return;
    root.innerHTML = body;
    if (meta) applyMeta(meta);
    else {
      var title = document.getElementById("platoon-heading");
      if (title) title.textContent = heading;
    }
  }

  function formatCount(value) {
    return Number(value).toLocaleString("en-US");
  }

  function paintLive(slot, stat) {
    if (!slot) return;
    var usable = stat && stat.ok && Number.isFinite(stat.members) && Number.isFinite(stat.online);
    if (!usable) {
      slot.textContent = "Live Discord counts are unavailable right now. They are not estimated.";
      return;
    }
    slot.textContent = "";
    var members = document.createElement("span");
    members.textContent = formatCount(stat.members) + (stat.members === 1 ? " member" : " members");
    var online = document.createElement("span");
    online.className = "online-now";
    var dot = document.createElement("span");
    dot.className = "online-dot";
    dot.setAttribute("aria-hidden", "true");
    online.append(dot, document.createTextNode(formatCount(stat.online) + " online now"));
    slot.append(members, document.createTextNode(" · "), online);
  }

  function loadLive(root) {
    var slot = (root || document).querySelector("#platoon-live");
    if (!slot) return;
    var code = slot.getAttribute("data-discord-code") || "";
    if (!code) return;
    fetch("/api/discord-stats?code=" + encodeURIComponent(code), { headers: { Accept: "application/json" } })
      .then(function (res) {
        if (!res.ok) return null;
        return res.json();
      })
      .then(function (data) {
        var stat = data;
        if (data && Array.isArray(data.results)) stat = data.results[0] || null;
        paintLive(slot, stat);
      })
      .catch(function () {
        paintLive(slot, null);
      });
  }

  function renderClient() {
    var root = document.getElementById("platoon-root");
    var slug = currentSlug();
    if (!slugApi || !fields || !render || !Array.isArray(window.RALLY_PLATOONS)) {
      show("Platoon", render ? render.renderMissing() : "");
      return;
    }
    var entry = slugApi.findBySlug(window.RALLY_PLATOONS, slug);
    if (!entry) {
      show("Platoon not listed", render.renderMissing());
      document.title = "Platoon not listed | The Rally Point";
      return;
    }
    var model = render.modelFrom(entry, fields, discord);
    var meta = render.metaFor(model);
    meta.heading = model.name;
    show(model.name, render.renderBody(model), meta);
    if (root) root.setAttribute("data-rendered", "client");
    loadLive(root);
  }

  function start() {
    var root = document.getElementById("platoon-root");
    if (root && root.getAttribute("data-rendered") === "server") {
      loadLive(root);
      return;
    }
    renderClient();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
