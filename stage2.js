/* Progressive Stage 2 UI for Platoon HQ and Videos.
   Widgets stay hidden until /api/auth/me reports configured: true. */
(function () {
  var REACTIONS = [
    { id: "salute", label: "Salute" },
    { id: "gg", label: "GG" },
    { id: "fire", label: "Fire" },
    { id: "tank", label: "Tank" }
  ];

  function currentSlug() {
    var path = window.location.pathname.replace(/\/+$/, "");
    var match = path.match(/\/platoons\/([^/]+)$/);
    if (match) {
      try { return decodeURIComponent(match[1]); } catch (error) { return match[1]; }
    }
    var params = new URLSearchParams(window.location.search);
    return params.get("id") || params.get("slug") || "";
  }

  function isPlatoonPage() {
    return Boolean(document.getElementById("platoon-root"));
  }

  function isVideosPage() {
    return Boolean(document.querySelector("[data-video-grid]") && document.getElementById("submit-clip"));
  }

  function api(path, options) {
    var opts = options || {};
    opts.credentials = "same-origin";
    opts.headers = Object.assign({ Accept: "application/json" }, opts.headers || {});
    if (opts.body && typeof opts.body !== "string") {
      opts.headers["Content-Type"] = "application/json";
      opts.body = JSON.stringify(opts.body);
    }
    return fetch(path, opts).then(function (res) {
      return res.json().then(function (data) {
        return { ok: res.ok, status: res.status, data: data };
      }).catch(function () {
        return { ok: res.ok, status: res.status, data: null };
      });
    });
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function displayName(user) {
    if (!user) return "";
    return user.globalName || user.username || "Soldier";
  }

  function loginHref() {
    return "/api/auth/login?next=" + encodeURIComponent(window.location.pathname + window.location.search + window.location.hash);
  }

  function renderBar(state) {
    var host = document.getElementById("stage2-bar");
    if (!host) {
      host = el("div", "stage2-bar");
      host.id = "stage2-bar";
      var main = document.getElementById("content");
      if (main) main.insertBefore(host, main.firstChild);
    }
    host.hidden = false;
    host.replaceChildren();
    if (state.user) {
      var who = el("p", "stage2-who");
      who.append(document.createTextNode("Signed in as "));
      var strong = document.createElement("strong");
      strong.textContent = displayName(state.user);
      who.append(strong);
      var out = el("button", "btn secondary stage2-signout", "Sign out");
      out.type = "button";
      out.addEventListener("click", function () {
        api("/api/auth/logout", { method: "POST" }).then(function () {
          window.location.reload();
        });
      });
      host.append(who, out);
    } else {
      var prompt = el("p", "stage2-who", "Sign in with Discord to comment, react, and manage a platoon HQ.");
      var link = el("a", "btn discord-btn", "Sign in with Discord");
      link.href = loginHref();
      host.append(prompt, link);
    }
  }

  function reactionBar(targetType, targetId, signedIn) {
    var wrap = el("div", "stage2-reactions");
    wrap.setAttribute("data-target-type", targetType);
    wrap.setAttribute("data-target-id", targetId);
    REACTIONS.forEach(function (item) {
      var btn = el("button", "stage2-pill", item.label);
      btn.type = "button";
      btn.setAttribute("data-reaction", item.id);
      btn.addEventListener("click", function () {
        if (!signedIn) {
          window.location.href = loginHref();
          return;
        }
        api("/api/reactions", {
          method: "POST",
          body: { targetType: targetType, targetId: targetId, reaction: item.id }
        }).then(function (result) {
          if (result.data && result.data.ok) paintReactions(wrap, result.data);
        });
      });
      wrap.append(btn);
    });
    api("/api/reactions?target_type=" + encodeURIComponent(targetType) + "&target_id=" + encodeURIComponent(targetId))
      .then(function (result) {
        if (result.data && result.data.configured) paintReactions(wrap, result.data);
      })
      .catch(function () {});
    return wrap;
  }

  function paintReactions(wrap, data) {
    var counts = data.counts || {};
    var mine = data.mine || [];
    wrap.querySelectorAll("[data-reaction]").forEach(function (btn) {
      var id = btn.getAttribute("data-reaction");
      var label = btn.getAttribute("data-label") || btn.textContent.replace(/\s+\d+$/, "");
      btn.setAttribute("data-label", label);
      btn.textContent = label + " " + String(counts[id] || 0);
      btn.classList.toggle("is-active", mine.indexOf(id) !== -1);
    });
  }

  function commentBlock(targetType, targetId, state) {
    var section = el("section", "stage2-comments");
    var heading = el("h3", "", "Comments");
    var list = el("div", "stage2-comment-list");
    section.append(heading, list);

    function load() {
      api("/api/comments?target_type=" + encodeURIComponent(targetType) + "&target_id=" + encodeURIComponent(targetId))
        .then(function (result) {
          list.replaceChildren();
          var comments = result.data && Array.isArray(result.data.comments) ? result.data.comments : [];
          if (!comments.length) {
            list.append(el("p", "stage2-empty", "No comments yet."));
            return;
          }
          comments.forEach(function (comment) {
            var article = el("article", "stage2-comment");
            var author = el("p", "stage2-comment-author", displayName(comment.author) || "Soldier");
            var body = el("p", "stage2-comment-body", comment.body || "");
            article.append(author, body);
            var canDelete = state.user && (state.isOwner || (comment.author && comment.author.discordId === state.user.discordId));
            if (canDelete) {
              var del = el("button", "btn secondary stage2-delete", "Remove");
              del.type = "button";
              del.addEventListener("click", function () {
                api("/api/comments", { method: "DELETE", body: { id: comment.id } }).then(load);
              });
              article.append(del);
            }
            list.append(article);
          });
        })
        .catch(function () {});
    }

    if (state.user) {
      var form = el("form", "stage2-comment-form");
      var area = document.createElement("textarea");
      area.maxLength = 500;
      area.rows = 3;
      area.required = true;
      area.placeholder = "Keep it useful and in bounds.";
      var submit = el("button", "btn", "Post comment");
      submit.type = "submit";
      form.append(area, submit);
      form.addEventListener("submit", function (event) {
        event.preventDefault();
        api("/api/comments", {
          method: "POST",
          body: { targetType: targetType, targetId: targetId, body: area.value }
        }).then(function (result) {
          if (result.data && result.data.ok) {
            area.value = "";
            load();
          }
        });
      });
      section.append(form);
    } else {
      var note = el("p", "stage2-signin-note");
      var link = document.createElement("a");
      link.href = loginHref();
      link.className = "text-link";
      link.textContent = "Sign in with Discord";
      note.append(link, document.createTextNode(" to leave a comment."));
      section.append(note);
    }
    load();
    return section;
  }

  function editorControls(slug, state, hq) {
    var canEdit = Boolean(state.isOwner || (state.leaderSlugs || []).indexOf(slug) !== -1 || (hq && hq.canEdit));
    if (!canEdit) return null;
    var box = el("section", "stage2-editor");
    box.append(el("h2", "", "HQ editor"));

    var rosterForm = el("form", "stage2-inline-form");
    var tag = document.createElement("input");
    tag.placeholder = "Gamer tag";
    tag.maxLength = 40;
    tag.required = true;
    var role = document.createElement("input");
    role.placeholder = "Role";
    role.maxLength = 48;
    var addMember = el("button", "btn", "Add member");
    addMember.type = "submit";
    rosterForm.append(tag, role, addMember);
    rosterForm.addEventListener("submit", function (event) {
      event.preventDefault();
      api("/api/platoon-hq", {
        method: "POST",
        body: { slug: slug, resource: "roster", gamerTag: tag.value, role: role.value }
      }).then(function () { window.location.reload(); });
    });
    box.append(el("h3", "", "Add roster member"), rosterForm);

    var noteForm = el("form", "stage2-stack-form");
    var title = document.createElement("input");
    title.placeholder = "Announcement title";
    title.maxLength = 100;
    title.required = true;
    var body = document.createElement("textarea");
    body.placeholder = "Announcement";
    body.maxLength = 500;
    body.rows = 3;
    body.required = true;
    var addNote = el("button", "btn", "Post announcement");
    addNote.type = "submit";
    noteForm.append(title, body, addNote);
    noteForm.addEventListener("submit", function (event) {
      event.preventDefault();
      api("/api/platoon-hq", {
        method: "POST",
        body: { slug: slug, resource: "announcements", title: title.value, body: body.value }
      }).then(function () { window.location.reload(); });
    });
    box.append(el("h3", "", "Add announcement"), noteForm);

    if (state.isOwner) {
      var leaderForm = el("form", "stage2-inline-form");
      var discordId = document.createElement("input");
      discordId.placeholder = "Leader Discord ID";
      discordId.required = true;
      var grant = el("button", "btn", "Grant leader");
      grant.type = "submit";
      leaderForm.append(discordId, grant);
      leaderForm.addEventListener("submit", function (event) {
        event.preventDefault();
        api("/api/platoon-hq", {
          method: "POST",
          body: { slug: slug, resource: "leaders", discordId: discordId.value }
        }).then(function () { window.location.reload(); });
      });
      box.append(el("h3", "", "Assign platoon leader"), leaderForm);
    }
    return box;
  }

  function renderLiveHq(slug, hq, state) {
    var root = document.getElementById("platoon-root");
    if (!root || !hq) return;
    var live = document.getElementById("stage2-live-hq");
    if (!live) {
      live = el("div", "stage2-live-hq");
      live.id = "stage2-live-hq";
      root.append(live);
    }
    live.replaceChildren();

    var liveRoster = (hq.roster || []).filter(function (row) { return row && row.source === "live"; });
    if (liveRoster.length) {
      var rosterSection = el("section", "platoon-roster");
      rosterSection.append(el("h2", "", "Live roster"));
      var list = el("ul", "roster-list");
      liveRoster.forEach(function (member) {
        var item = document.createElement("li");
        var tag = el("span", "roster-tag", member.gamerTag || "");
        item.append(tag);
        if (member.role) item.append(el("span", "roster-role", member.role));
        if (hq.canEdit && member.id) {
          var remove = el("button", "btn secondary stage2-delete", "Remove");
          remove.type = "button";
          remove.addEventListener("click", function () {
            api("/api/platoon-hq", { method: "DELETE", body: { slug: slug, resource: "roster", id: member.id } })
              .then(function () { window.location.reload(); });
          });
          item.append(remove);
        }
        list.append(item);
      });
      rosterSection.append(list);
      live.append(rosterSection);
    }

    var liveNotes = (hq.announcements || []).filter(function (row) { return row && row.source === "live"; });
    if (liveNotes.length) {
      var notes = el("section", "platoon-announcements");
      notes.append(el("h2", "", "Live announcements"));
      liveNotes.forEach(function (item) {
        var article = el("article", "announcement");
        if (item.title) article.append(el("h3", "", item.title));
        if (item.body) article.append(el("p", "", item.body));
        if (hq.canEdit && item.id) {
          var remove = el("button", "btn secondary stage2-delete", "Remove");
          remove.type = "button";
          remove.addEventListener("click", function () {
            api("/api/platoon-hq", { method: "DELETE", body: { slug: slug, resource: "announcements", id: item.id } })
              .then(function () { window.location.reload(); });
          });
          article.append(remove);
        }
        notes.append(article);
      });
      live.append(notes);
    }

    var editor = editorControls(slug, state, hq);
    if (editor) live.append(editor);
    live.append(reactionBar("platoon", slug, Boolean(state.user)));
    live.append(commentBlock("platoon", slug, state));
  }

  function enhanceVideos(state) {
    document.querySelectorAll(".video-card").forEach(function (card) {
      if (card.getAttribute("data-stage2") === "1") return;
      var thumb = card.querySelector("[data-youtube-id]");
      var id = thumb ? thumb.getAttribute("data-youtube-id") : "";
      if (!/^[A-Za-z0-9_-]{11}$/.test(id)) return;
      card.setAttribute("data-stage2", "1");
      var caption = card.querySelector("figcaption") || card;
      caption.append(reactionBar("clip", id, Boolean(state.user)));
      caption.append(commentBlock("clip", id, state));
    });
  }

  function startConfigured(state) {
    renderBar(state);
    if (isPlatoonPage()) {
      var slug = currentSlug();
      if (!slug) return;
      var tries = 0;
      function waitForHq() {
        var root = document.getElementById("platoon-root");
        var ready = root && (root.getAttribute("data-rendered") || (root.textContent && root.textContent.indexOf("Loading this platoon") === -1));
        if (!ready && tries < 20) {
          tries += 1;
          setTimeout(waitForHq, 150);
          return;
        }
        api("/api/platoon-hq?slug=" + encodeURIComponent(slug)).then(function (result) {
          if (result.data && result.data.configured) renderLiveHq(slug, result.data, state);
        });
      }
      waitForHq();
    }
    if (isVideosPage()) {
      enhanceVideos(state);
      var grid = document.querySelector("[data-video-grid]");
      if (grid && window.MutationObserver) {
        var observer = new MutationObserver(function () { enhanceVideos(state); });
        observer.observe(grid, { childList: true, subtree: true });
      }
    }
  }

  function start() {
    if (!isPlatoonPage() && !isVideosPage()) return;
    api("/api/auth/me").then(function (result) {
      var data = result.data || {};
      if (!data.configured) return;
      startConfigured({
        user: data.user || null,
        isOwner: Boolean(data.isOwner),
        leaderSlugs: Array.isArray(data.leaderSlugs) ? data.leaderSlugs : []
      });
    }).catch(function () {});
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
