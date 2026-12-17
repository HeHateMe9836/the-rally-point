/* Stable public slugs for /platoons/<slug>. Shared by the browser and the API.
   An optional platoon.slug wins. Otherwise the name is slugified.
   Collisions get -2, -3, and so on. No platoon is invented here. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.RALLY_SLUG = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function slugify(value) {
    var text = String(value == null ? "" : value).normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
    text = text.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    if (text.length > 80) text = text.slice(0, 80).replace(/-+$/g, "");
    return text;
  }

  function explicitSlug(platoon) {
    if (!platoon || platoon.slug == null || String(platoon.slug).trim() === "") return "";
    return slugify(platoon.slug);
  }

  function indexPlatoons(list) {
    var source = Array.isArray(list) ? list : [];
    var taken = Object.create(null);
    var entries = [];
    source.forEach(function (platoon) {
      if (!platoon || typeof platoon !== "object" || !String(platoon.name || "").trim()) return;
      var base = explicitSlug(platoon) || slugify(platoon.name) || "platoon";
      var slug = base;
      var n = 2;
      while (taken[slug]) {
        var suffix = "-" + n;
        var room = 80 - suffix.length;
        slug = (room > 0 ? base.slice(0, room) : "platoon") + suffix;
        slug = slug.replace(/^-+|-+$/g, "");
        n += 1;
        if (n > 1000) return;
      }
      taken[slug] = true;
      entries.push({ slug: slug, platoon: platoon });
    });
    return entries;
  }

  function findBySlug(list, slug) {
    var wanted = slugify(slug);
    if (!wanted) return null;
    var entries = indexPlatoons(list);
    for (var i = 0; i < entries.length; i += 1) {
      if (entries[i].slug === wanted) return entries[i];
    }
    return null;
  }

  return {
    slugify: slugify,
    indexPlatoons: indexPlatoons,
    findBySlug: findBySlug
  };
});
