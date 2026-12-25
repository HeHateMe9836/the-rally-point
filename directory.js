/* Homepage stats, Platoon of the Week, and the platoon directory. */
(function () {
  var fields = window.RALLY_FIELDS;
  var discord = window.RALLY_DISCORD;
  var liveByCode = {};
  var rallyStat = null;
  var statsPromise = null;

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

  function logoSrc(value) {
    if (fields && typeof fields.displayLogo === "function") return fields.displayLogo(value);
    return "";
  }

  function logoNode(platoon) {
    var src = logoSrc(platoon && platoon.logo);
    var wrap = el("div", src ? "platoon-logo platoon-logo-custom" : "platoon-logo");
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
      wrap.className = "platoon-logo";
      img.replaceWith(emblem());
    });
    wrap.append(img);
    return wrap;
  }

  function extractInviteCode(input) {
    if (!discord || !discord.extractCode) return "";
    return discord.extractCode(input);
  }

  function rallyCode() {
    return extractInviteCode(window.RALLY_POINT_DISCORD_INVITE);
  }

  function rallyInviteUrl() {
    if (!discord || !discord.inviteUrl) return "";
    return discord.inviteUrl(window.RALLY_POINT_DISCORD_INVITE);
  }

  function inviteCode(platoon) {
    if (!platoon) return "";
    var href = fields.normalizeDiscordInvite(platoon.discord);
    return extractInviteCode(href || platoon.discord);
  }

  function formatCount(value) {
    return Number(value).toLocaleString("en-US");
  }

  function memberLabel(count) {
    return formatCount(count) + (count === 1 ? " member" : " members");
  }

  function usableStat(stat) {
    return !!(stat && stat.ok && Number.isFinite(stat.members) && Number.isFinite(stat.online));
  }

  function safeIcon(url) {
    try {
      var parsed = new URL(url);
      if (parsed.protocol !== "https:") return "";
      if (parsed.hostname !== "cdn.discordapp.com") return "";
      return parsed.href;
    } catch (error) {
      return "";
    }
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

  function presenceNode() {
    var line = el("p", "platoon-presence");
    line.hidden = true;
    return line;
  }

  function platoonHref(platoon) {
    if (!window.RALLY_SLUG || !window.RALLY_SLUG.indexPlatoons) return "";
    var entries = window.RALLY_SLUG.indexPlatoons(list());
    for (var i = 0; i < entries.length; i += 1) {
      if (entries[i].platoon === platoon) return "/platoons/" + entries[i].slug;
    }
    return "";
  }

  function renderItemList() {
    var node = document.getElementById("platoon-itemlist");
    if (!node || !window.RALLY_PLATOON_RENDER || !window.RALLY_SLUG) return;
    var data = window.RALLY_PLATOON_RENDER.itemList(window.RALLY_SLUG.indexPlatoons(list()));
    node.textContent = JSON.stringify(data);
  }

  function weekBadge() {
    return el("p", "week-badge", "Platoon of the Week");
  }

  function card(platoon) {
    var featured = platoon && platoon.featured === true;
    var article = el("article", featured ? "platoon-card is-featured" : "platoon-card");
    article.append(logoNode(platoon));
    var body = el("div", "platoon-body");
    if (featured) body.append(weekBadge());
    var heading = el("h3");
    var href = platoonHref(platoon);
    if (href) {
      var pageLink = el("a", "platoon-name-link", String(platoon.name));
      pageLink.href = href;
      heading.append(pageLink);
    } else {
      heading.textContent = String(platoon.name);
    }
    body.append(heading);

    var region = fields.regionById(platoon.region);
    var meta = el("p", "platoon-meta");
    if (region) meta.append(el("span", "region", region.flag + " " + region.label));
    if (platoon.platform) meta.append(el("span", null, String(platoon.platform)));
    var members = Number(platoon.members);
    if (Number.isFinite(members) && members > 0) meta.append(el("span", "listed-members", members + " members"));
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
    var code = inviteCode(platoon);
    if (code) article.dataset.discordCode = code;
    body.append(presenceNode());
    var join = discordLink(platoon);
    if (join) body.append(join);
    article.append(body);
    applyPresence(article);
    return article;
  }

  function applyPresence(article) {
    var code = article.dataset.discordCode || "";
    var stat = code ? liveByCode[code] : null;
    var presence = article.querySelector(".platoon-presence");
    var listed = article.querySelector(".listed-members");
    if (!presence) return;
    if (!usableStat(stat)) {
      presence.hidden = true;
      presence.replaceChildren();
      if (listed) listed.hidden = false;
      return;
    }
    presence.hidden = false;
    presence.replaceChildren();
    presence.append(el("span", null, memberLabel(stat.members)));
    var online = el("span", "online-now");
    var dot = el("span", "online-dot");
    dot.setAttribute("aria-hidden", "true");
    online.append(dot, document.createTextNode(formatCount(stat.online) + " online now"));
    presence.append(online);
    if (listed) listed.hidden = true;
  }

  function paintCards() {
    document.querySelectorAll(".platoon-card").forEach(applyPresence);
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
      appendDiscordStats(root);
      return;
    }
    var members = platoons.reduce(function (sum, platoon) {
      var count = Number(platoon.members);
      return sum + (Number.isFinite(count) && count > 0 ? count : 0);
    }, 0);
    var shorts = 0;
    if (window.RALLY_CLIPS && typeof window.RALLY_CLIPS.shortsCount === "function") {
      shorts = window.RALLY_CLIPS.shortsCount();
    } else if (window.RALLY_CLIPS && typeof window.RALLY_CLIPS.clips === "function") {
      var clipList = window.RALLY_CLIPS.clips();
      var tagged = 0;
      clipList.forEach(function (clip) {
        if (clip && clip.format === "short") tagged += 1;
      });
      shorts = tagged || clipList.length;
    }
    var dl = document.createElement("dl");
    function stat(label, value) {
      if (!value) return;
      var wrap = el("div");
      wrap.append(el("dt", null, label), el("dd", null, String(value)));
      dl.append(wrap);
    }
    stat("Platoons", platoons.length);
    stat("Soldiers listed", members);
    stat("Shorts", shorts);
    root.append(dl);
    appendDiscordStats(root);
  }

  function appendDiscordStats(root) {
    if (!usableStat(rallyStat)) return;
    var dl = root.querySelector("dl");
    if (!dl) {
      dl = document.createElement("dl");
      root.append(dl);
    }
    function add(label, value, online) {
      var wrap = el("div");
      var dd = el("dd");
      if (online) {
        var dot = el("span", "online-dot");
        dot.setAttribute("aria-hidden", "true");
        dd.append(dot);
      }
      dd.append(document.createTextNode(value));
      wrap.append(el("dt", null, label), dd);
      dl.append(wrap);
    }
    add("Discord members", formatCount(rallyStat.members), false);
    add("Online now", formatCount(rallyStat.online), true);
  }

  function paintRallyCard() {
    var band = document.getElementById("rally-discord-band");
    var join = document.getElementById("rally-discord-join");
    if (!band || !join) return;
    var url = rallyInviteUrl();
    if (!url) {
      band.hidden = true;
      return;
    }
    join.href = url;
    band.hidden = false;

    var live = document.getElementById("rally-discord-live");
    var name = document.getElementById("rally-discord-name");
    var members = document.getElementById("rally-discord-members");
    var online = document.getElementById("rally-discord-online");
    var icon = document.getElementById("rally-discord-icon");
    if (!usableStat(rallyStat)) {
      if (live) live.hidden = true;
      if (name) name.textContent = "";
      if (members) members.textContent = "";
      if (online) online.textContent = "";
      if (icon) {
        icon.hidden = true;
        icon.removeAttribute("src");
      }
      return;
    }
    if (live) live.hidden = false;
    if (name) {
      name.textContent = rallyStat.name || "";
      name.hidden = !rallyStat.name;
    }
    if (members) members.textContent = memberLabel(rallyStat.members);
    if (online) online.textContent = formatCount(rallyStat.online) + " online now";
    if (icon) {
      var src = safeIcon(rallyStat.icon);
      if (src) {
        icon.hidden = false;
        icon.src = src;
        icon.addEventListener("error", function () { icon.hidden = true; }, { once: true });
      } else {
        icon.hidden = true;
        icon.removeAttribute("src");
      }
    }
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
    var sort = currentSort();
    var platoons = list();
    results.replaceChildren();

    if (!platoons.length) {
      results.append(emptyState());
      return;
    }

    var filtered = platoons.filter(function (platoon) {
      return matches(platoon, query, region, style);
    });
    if (sort === "active") {
      filtered.sort(function (a, b) {
        var ao = onlineCount(a);
        var bo = onlineCount(b);
        if (ao == null && bo == null) return 0;
        if (ao == null) return 1;
        if (bo == null) return -1;
        if (bo !== ao) return bo - ao;
        return String(a.name || "").localeCompare(String(b.name || ""), "en");
      });
    }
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

  function currentSort() {
    var sort = document.getElementById("platoon-sort");
    return sort ? sort.value : "";
  }

  function onlineCount(platoon) {
    var code = inviteCode(platoon);
    var stat = code ? liveByCode[code] : null;
    if (!usableStat(stat)) return null;
    return stat.online;
  }

  function asResults(data) {
    if (!data || typeof data !== "object") return [];
    if (Array.isArray(data.results)) return data.results;
    if (typeof data.ok === "boolean") return [data];
    return [];
  }

  function collectCodes() {
    var codes = [];
    function add(code) {
      if (code && codes.indexOf(code) === -1) codes.push(code);
    }
    add(rallyCode());
    list().forEach(function (platoon) { add(inviteCode(platoon)); });
    codes.sort();
    return codes;
  }

  function loadStats(codes) {
    var collected = [];
    var chain = Promise.resolve();
    var size = discord && discord.MAX_CODES ? discord.MAX_CODES : 30;
    for (var i = 0; i < codes.length; i += size) {
      chain = chain.then(fetchGroup(codes.slice(i, i + size), collected));
    }
    return chain.then(function () { return collected; });
  }

  function fetchGroup(batch, collected) {
    return function () {
      return fetch("/api/discord-stats?code=" + encodeURIComponent(batch.join(",")), { headers: { Accept: "application/json" } })
        .then(function (res) {
          if (!res.ok) return null;
          return res.json();
        })
        .then(function (data) {
          if (data) collected.push.apply(collected, asResults(data));
        })
        .catch(function () {});
    };
  }

  function ensureLiveStats() {
    if (statsPromise) return statsPromise;
    var codes = collectCodes();
    if (!codes.length) {
      statsPromise = Promise.resolve([]);
      return statsPromise;
    }
    statsPromise = loadStats(codes).then(function (results) {
      results.forEach(function (stat) {
        if (stat && stat.code) liveByCode[stat.code] = stat;
      });
      var code = rallyCode();
      rallyStat = code ? (liveByCode[code] || null) : null;
      renderStats();
      paintRallyCard();
      if (currentSort() === "active") renderDirectory();
      paintCards();
      return results;
    }).catch(function () {
      return [];
    });
    return statsPromise;
  }

  function init() {
    if (!fields) return;
    paintRallyCard();
    renderStats();
    renderFeatured();
    fillFilters();
    renderDirectory();
    renderItemList();
    ["platoon-search", "platoon-region", "platoon-style", "platoon-sort"].forEach(function (id) {
      var node = document.getElementById(id);
      if (!node) return;
      node.addEventListener("input", renderDirectory);
      node.addEventListener("change", renderDirectory);
    });
    ensureLiveStats();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
