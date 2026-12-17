/* Homepage stats, Platoon of the Week, and the platoon directory. */
(function () {
  var fields = window.RALLY_FIELDS;

  function list() {
    var source = window.RALLY_PLATOONS;
    if (!Array.isArray(source)) return [];
    return source.filter(function (platoon) {
      return platoon && typeof platoon === "object" && String(platoon.name || "").trim();
    });
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function emblem() {
    var img = document.createElement("img");
    img.src = "emblem.svg";
    img.alt = "";
    img.className = "emblem";
    return img;
  }

  function logoNode(platoon) {
    var wrap = el("div", "platoon-logo");
    var src = "";
    try {
      if (platoon.logo) {
        var url = new URL(platoon.logo);
        if (url.protocol === "https:") src = url.href;
      }
    } catch (error) {
      src = "";
    }
    if (!src) {
      wrap.append(emblem());
      return wrap;
    }
    var img = document.createElement("img");
    img.src = src;
    img.alt = "";
    img.loading = "lazy";
    img.decoding = "async";
    img.addEventListener("error", function () {
      img.replaceWith(emblem());
    });
    wrap.append(img);
    return wrap;
  }

  function discordLink(platoon) {
    var href = fields.normalizeDiscordInvite(platoon.discord);
    if (!href) return null;
    var link = el("a", "btn discord-btn", "Join Discord");
    link.href = href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.setAttribute("aria-label", "Join " + String(platoon.name) + " on Discord");
    return link;
  }

  function card(platoon) {
    var article = el("article", "platoon-card");
    article.append(logoNode(platoon));
    var body = el("div", "platoon-body");
    body.append(el("h3", null, String(platoon.name)));

    var region = fields.regionById(platoon.region);
    var meta = el("p", "platoon-meta");
    if (region) meta.append(el("span", "region", region.flag + " " + region.label));
    if (platoon.platform) meta.append(el("span", null, String(platoon.platform)));
    var members = Number(platoon.members);
    if (Number.isFinite(members) && members > 0) meta.append(el("span", null, members + " members"));
    body.append(meta);

    var styles = Array.isArray(platoon.playstyles) ? platoon.playstyles : [];
    if (styles.length) {
      var tags = el("ul", "tags");
      styles.forEach(function (style) {
        var item = el("li", null, String(style));
        tags.append(item);
      });
      body.append(tags);
    }

    if (platoon.pitch) body.append(el("p", "pitch", String(platoon.pitch)));
    var join = discordLink(platoon);
    if (join) body.append(join);
    article.append(body);
    return article;
  }

  function renderStats() {
    var root = document.getElementById("stats-bar");
    if (!root) return;
    var platoons = list();
    root.replaceChildren();
    if (platoons.length < 3) {
      var note = el("p", "stats-invite");
      note.append(document.createTextNode("Be one of the first platoons. "));
      var link = el("a", null, "List yours");
      link.href = "signup.html";
      note.append(link, document.createTextNode(" — it is free."));
      root.append(note);
      return;
    }
    var members = platoons.reduce(function (sum, platoon) {
      var count = Number(platoon.members);
      return sum + (Number.isFinite(count) && count > 0 ? count : 0);
    }, 0);
    var regions = {};
    platoons.forEach(function (platoon) {
      if (fields.regionById(platoon.region)) regions[platoon.region] = true;
    });
    var dl = document.createElement("dl");
    function stat(label, value) {
      if (!value) return;
      var wrap = el("div");
      wrap.append(el("dt", null, label), el("dd", null, String(value)));
      dl.append(wrap);
    }
    stat("Platoons", platoons.length);
    stat("Soldiers listed", members);
    stat("Regions", Object.keys(regions).length);
    root.append(dl);
  }

  function renderFeatured() {
    var section = document.getElementById("featured-platoon");
    var slot = document.getElementById("featured-slot");
    if (!section || !slot) return;
    var featured = list().filter(function (platoon) {
      return platoon.featured === true;
    })[0];
    if (!featured) {
      section.hidden = true;
      slot.replaceChildren();
      return;
    }
    var sponsor = String(featured.sponsor || "").trim();
    var heading = document.getElementById("featured-heading");
    if (heading) heading.textContent = "Platoon of the Week";
    var presented = document.getElementById("featured-sponsor");
    if (presented) {
      if (sponsor) {
        presented.hidden = false;
        presented.textContent = "presented by " + sponsor;
      } else {
        presented.hidden = true;
        presented.textContent = "";
      }
    }
    slot.replaceChildren(card(featured));
    section.hidden = false;
  }

  function matches(platoon, query, region, style) {
    if (region && platoon.region !== region) return false;
    var styles = Array.isArray(platoon.playstyles) ? platoon.playstyles : [];
    if (style && styles.indexOf(style) === -1) return false;
    if (!query) return true;
    var regionInfo = fields.regionById(platoon.region);
    var haystack = [
      platoon.name,
      platoon.pitch,
      platoon.platform,
      regionInfo ? regionInfo.label : "",
      regionInfo ? regionInfo.id : "",
      styles.join(" ")
    ].join(" ").toLowerCase();
    return haystack.indexOf(query) !== -1;
  }

  function renderDirectory() {
    var results = document.getElementById("platoon-results");
    if (!results) return;
    var search = document.getElementById("platoon-search");
    var regionSelect = document.getElementById("platoon-region");
    var styleSelect = document.getElementById("platoon-style");
    var query = search ? search.value.trim().toLowerCase() : "";
    var region = regionSelect ? regionSelect.value : "";
    var style = styleSelect ? styleSelect.value : "";
    var platoons = list();
    results.replaceChildren();

    if (!platoons.length) {
      results.append(emptyState());
      return;
    }

    var filtered = platoons.filter(function (platoon) {
      return matches(platoon, query, region, style);
    });
    if (!filtered.length) {
      var none = el("div", "empty-state");
      none.append(
        el("h2", null, "No platoons match that search"),
        el("p", null, "Try another region, playstyle, or name.")
      );
      results.append(none);
      return;
    }
    var grid = el("div", "platoon-grid");
    filtered.forEach(function (platoon) {
      grid.append(card(platoon));
    });
    results.append(grid);
  }

  function emptyState() {
    var box = el("div", "empty-state");
    var heading = el("h2", null, "No platoons listed yet");
    var copy = el("p", null, "The directory is open, and listing is free. Be the first name on the board and start recruiting on Discord.");
    var link = el("a", "btn btn-lg", "List your platoon");
    link.href = "signup.html";
    box.append(heading, copy, link);
    return box;
  }

  function fillFilters() {
    var regionSelect = document.getElementById("platoon-region");
    var styleSelect = document.getElementById("platoon-style");
    if (regionSelect && regionSelect.options.length < 2) {
      fields.REGIONS.forEach(function (region) {
        var option = document.createElement("option");
        option.value = region.id;
        option.textContent = region.flag + " " + region.label;
        regionSelect.append(option);
      });
    }
    if (styleSelect && styleSelect.options.length < 2) {
      fields.PLAYSTYLES.forEach(function (style) {
        var option = document.createElement("option");
        option.value = style;
        option.textContent = style;
        styleSelect.append(option);
      });
    }
  }

  function init() {
    if (!fields) return;
    renderStats();
    renderFeatured();
    fillFilters();
    renderDirectory();
    ["platoon-search", "platoon-region", "platoon-style"].forEach(function (id) {
      var node = document.getElementById(id);
      if (!node) return;
      node.addEventListener("input", renderDirectory);
      node.addEventListener("change", renderDirectory);
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
