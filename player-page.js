/* Fills /player.html?slug= and leaves the server render in place
   when data-rendered="server". */
(function () {
  var clips = window.RALLY_CLIPS;
  var render = window.RALLY_PLAYER_RENDER;
  var slugApi = window.RALLY_SLUG;

  function currentSlug() {
    var path = window.location.pathname.replace(/\/+$/, "");
    var match = path.match(/\/players\/([^/]+)$/);
    if (match) {
      try {
        return decodeURIComponent(match[1]);
      } catch (error) {
        return match[1];
      }
    }
    var params = new URLSearchParams(window.location.search);
    return params.get("slug") || params.get("id") || "";
  }

  function setMeta(name, attr, content) {
    var node = document.querySelector("meta[" + attr + '="' + name + '"]');
    if (node) node.setAttribute("content", content);
  }

  function setLink(rel, href) {
    var node = document.querySelector('link[rel="' + rel + '"]');
    if (node) node.setAttribute("href", href);
  }

  function applyMeta(meta, heading) {
    document.title = meta.title;
    setMeta("description", "name", meta.description);
    setMeta("robots", "name", meta.robots);
    setMeta("og:title", "property", meta.title);
    setMeta("og:description", "property", meta.description);
    setMeta("og:url", "property", meta.url);
    setMeta("twitter:title", "name", meta.title);
    setMeta("twitter:description", "name", meta.description);
    setLink("canonical", meta.url);
    var title = document.getElementById("player-heading");
    if (title) title.textContent = heading;
  }

  function show(heading, kicker, body, meta) {
    var root = document.getElementById("player-root");
    if (!root) return;
    root.innerHTML = body;
    var eyebrow = document.getElementById("player-kicker");
    if (eyebrow) eyebrow.textContent = kicker;
    if (meta) applyMeta(meta, heading);
    else {
      var title = document.getElementById("player-heading");
      if (title) title.textContent = heading;
    }
  }

  function renderClient() {
    if (!clips || !render || typeof clips.clips !== "function") return;
    var entries = slugApi && Array.isArray(window.RALLY_PLATOONS)
      ? slugApi.indexPlatoons(window.RALLY_PLATOONS)
      : [];
    var model = render.modelFor(currentSlug(), clips.clips(), entries);
    if (!model) {
      var missing = render.missingMeta();
      show("Player not listed", "Directory", render.renderMissing(), missing);
      return;
    }
    show(model.creator, "Hell Let Loose player", render.renderBody(model), render.metaFor(model));
    var root = document.getElementById("player-root");
    if (root) root.setAttribute("data-rendered", "client");
    if (typeof window.RALLY_RENDER_VIDEOS === "function") window.RALLY_RENDER_VIDEOS();
  }

  function start() {
    var root = document.getElementById("player-root");
    if (root && root.getAttribute("data-rendered") === "server") return;
    renderClient();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
