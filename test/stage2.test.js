const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const db = require("../lib/db");
const auth = require("../lib/auth");
const stage2 = require("../lib/stage2");
const migrate = require("../scripts/migrate");
const authHandler = require("../api/auth");
const hqHandler = require("../api/platoon-hq");
const communityHandler = require("../api/community");

const root = path.join(__dirname, "..");
const SECRET = "stage2-test-session-secret-value";
const OWNER = "111111111111111111";
const LEADER = "222222222222222222";
const MEMBER = "333333333333333333";

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function createStore() {
  return {
    users: [],
    leaders: [],
    roster: [],
    announcements: [],
    comments: [],
    reactions: [],
    nextId: 1
  };
}

function mockSql(store) {
  return async function sql(strings, ...values) {
    const text = strings.join("?").replace(/\s+/g, " ").trim();
    const id = function () { return store.nextId++; };

    if (text.indexOf("INSERT INTO users") !== -1) {
      const row = {
        discord_id: values[0],
        username: values[1],
        global_name: values[2],
        avatar: values[3]
      };
      const index = store.users.findIndex(function (item) { return item.discord_id === row.discord_id; });
      if (index === -1) store.users.push(row);
      else store.users[index] = row;
      return [row];
    }
    if (text.indexOf("FROM users") !== -1) {
      return store.users.filter(function (item) { return item.discord_id === values[0]; }).slice(0, 1);
    }
    if (text.indexOf("SELECT platoon_slug") !== -1 && text.indexOf("FROM platoon_leaders") !== -1) {
      return store.leaders.filter(function (item) { return item.discord_id === values[0]; }).map(function (item) {
        return { platoon_slug: item.platoon_slug };
      });
    }
    if (text.indexOf("SELECT id") !== -1 && text.indexOf("FROM platoon_leaders") !== -1 && text.indexOf("platoon_slug =") !== -1) {
      return store.leaders.filter(function (item) {
        return item.platoon_slug === values[0] && item.discord_id === values[1];
      }).slice(0, 1);
    }
    if (text.indexOf("FROM platoon_leaders") !== -1 && text.indexOf("WHERE platoon_slug") !== -1 && text.indexOf("SELECT id, platoon_slug") !== -1) {
      return store.leaders.filter(function (item) { return item.platoon_slug === values[0]; });
    }
    if (text.indexOf("INSERT INTO platoon_leaders") !== -1) {
      const existing = store.leaders.find(function (item) {
        return item.platoon_slug === values[0] && item.discord_id === values[1];
      });
      if (existing) {
        existing.role = values[2];
        return [existing];
      }
      const row = { id: id(), platoon_slug: values[0], discord_id: values[1], role: values[2], created_at: new Date().toISOString() };
      store.leaders.push(row);
      return [row];
    }
    if (text.indexOf("DELETE FROM platoon_leaders") !== -1) {
      const before = store.leaders.length;
      store.leaders = store.leaders.filter(function (item) {
        return !(item.platoon_slug === values[0] && item.discord_id === values[1]);
      });
      return before === store.leaders.length ? [] : [{ id: 1 }];
    }
    if (text.indexOf("FROM platoon_roster") !== -1 && text.indexOf("SELECT id, platoon_slug, gamer_tag") !== -1) {
      return store.roster.filter(function (item) { return item.platoon_slug === values[0]; });
    }
    if (text.indexOf("INSERT INTO platoon_roster") !== -1) {
      const row = {
        id: id(),
        platoon_slug: values[0],
        gamer_tag: values[1],
        role: values[2],
        discord_id: values[3],
        sort_order: values[4],
        created_by: values[5],
        created_at: new Date().toISOString()
      };
      store.roster.push(row);
      return [row];
    }
    if (text.indexOf("UPDATE platoon_roster") !== -1) {
      const row = store.roster.find(function (item) { return item.id === values[4] && item.platoon_slug === values[5]; });
      if (!row) return [];
      if (values[0]) row.gamer_tag = values[0];
      if (values[1] != null) row.role = values[1];
      if (values[2]) row.discord_id = values[2];
      if (values[3] != null) row.sort_order = values[3];
      return [row];
    }
    if (text.indexOf("DELETE FROM platoon_roster") !== -1) {
      const before = store.roster.length;
      store.roster = store.roster.filter(function (item) {
        return !(item.id === values[0] && item.platoon_slug === values[1]);
      });
      return before === store.roster.length ? [] : [{ id: values[0] }];
    }
    if (text.indexOf("FROM platoon_announcements") !== -1 && text.indexOf("SELECT id, platoon_slug, title") !== -1) {
      return store.announcements.filter(function (item) { return item.platoon_slug === values[0]; });
    }
    if (text.indexOf("INSERT INTO platoon_announcements") !== -1) {
      const row = {
        id: id(),
        platoon_slug: values[0],
        title: values[1],
        body: values[2],
        author_discord_id: values[3],
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      store.announcements.push(row);
      return [row];
    }
    if (text.indexOf("UPDATE platoon_announcements") !== -1) {
      const row = store.announcements.find(function (item) { return item.id === values[2] && item.platoon_slug === values[3]; });
      if (!row) return [];
      if (values[0]) row.title = values[0];
      if (values[1]) row.body = values[1];
      return [row];
    }
    if (text.indexOf("DELETE FROM platoon_announcements") !== -1) {
      const before = store.announcements.length;
      store.announcements = store.announcements.filter(function (item) {
        return !(item.id === values[0] && item.platoon_slug === values[1]);
      });
      return before === store.announcements.length ? [] : [{ id: values[0] }];
    }
    if (text.indexOf("FROM comments c") !== -1) {
      return store.comments.filter(function (item) {
        return item.target_type === values[0] && item.target_id === values[1];
      }).map(function (item) {
        const user = store.users.find(function (entry) { return entry.discord_id === item.author_discord_id; }) || {};
        return Object.assign({}, item, user);
      });
    }
    if (text.indexOf("INSERT INTO comments") !== -1) {
      const row = {
        id: id(),
        target_type: values[0],
        target_id: values[1],
        author_discord_id: values[2],
        body: values[3],
        created_at: new Date().toISOString()
      };
      store.comments.push(row);
      return [row];
    }
    if (text.indexOf("FROM comments") !== -1 && text.indexOf("WHERE id") !== -1) {
      return store.comments.filter(function (item) { return item.id === values[0]; }).slice(0, 1);
    }
    if (text.indexOf("DELETE FROM comments") !== -1) {
      const before = store.comments.length;
      store.comments = store.comments.filter(function (item) { return item.id !== values[0]; });
      return before === store.comments.length ? [] : [{ id: values[0] }];
    }
    if (text.indexOf("SELECT reaction, discord_id") !== -1) {
      return store.reactions.filter(function (item) {
        return item.target_type === values[0] && item.target_id === values[1];
      });
    }
    if (text.indexOf("FROM reactions") !== -1 && text.indexOf("SELECT id") !== -1) {
      return store.reactions.filter(function (item) {
        return item.target_type === values[0] && item.target_id === values[1] && item.discord_id === values[2] && item.reaction === values[3];
      }).slice(0, 1);
    }
    if (text.indexOf("INSERT INTO reactions") !== -1) {
      const exists = store.reactions.find(function (item) {
        return item.target_type === values[0] && item.target_id === values[1] && item.discord_id === values[2] && item.reaction === values[3];
      });
      if (exists) return [];
      const row = { id: id(), target_type: values[0], target_id: values[1], discord_id: values[2], reaction: values[3] };
      store.reactions.push(row);
      return [row];
    }
    if (text.indexOf("DELETE FROM reactions") !== -1) {
      const before = store.reactions.length;
      store.reactions = store.reactions.filter(function (item) {
        return !(item.target_type === values[0] && item.target_id === values[1] && item.discord_id === values[2] && item.reaction === values[3]);
      });
      return before === store.reactions.length ? [] : [{ id: 1 }];
    }
    throw new Error("Unhandled mock SQL: " + text);
  };
}

function invoke(handler, options) {
  const opts = options || {};
  const req = {
    method: opts.method || "GET",
    url: opts.url || "/",
    query: opts.query || {},
    body: opts.body,
    headers: Object.assign({
      host: "www.hllrallypoint.com",
      "x-forwarded-proto": "https"
    }, opts.headers || {}),
    socket: { remoteAddress: "127.0.0.1" }
  };
  let statusCode = 0;
  let payload = null;
  let ended = false;
  const res = {
    headers: {},
    setHeader: function (name, value) { this.headers[name] = value; },
    getHeader: function (name) { return this.headers[name]; },
    status: function (code) { statusCode = code; return this; },
    json: function (obj) { payload = obj; ended = true; return this; },
    end: function () { ended = true; return this; }
  };
  return Promise.resolve(handler(req, res)).then(function () {
    return { statusCode: statusCode, payload: payload, headers: res.headers, ended: ended };
  });
}

function configureEnv() {
  process.env.DATABASE_URL = "postgres://stage2-test";
  process.env.DISCORD_CLIENT_ID = "discord-client-id";
  process.env.DISCORD_CLIENT_SECRET = "discord-client-secret";
  process.env.SESSION_SECRET = SECRET;
  process.env.OWNER_DISCORD_ID = OWNER;
}

function clearEnv() {
  delete process.env.DATABASE_URL;
  delete process.env.DISCORD_CLIENT_ID;
  delete process.env.DISCORD_CLIENT_SECRET;
  delete process.env.SESSION_SECRET;
  delete process.env.OWNER_DISCORD_ID;
}

function sessionCookie(discordId) {
  return auth.SESSION_COOKIE + "=" + encodeURIComponent(auth.signPayload({
    discordId: discordId,
    exp: Math.floor(Date.now() / 1000) + 3600
  }, SECRET));
}

test.beforeEach(function () {
  clearEnv();
  db.resetDbForTests();
  stage2.resetRateLimits();
});

test.afterEach(function () {
  clearEnv();
  db.resetDbForTests();
  stage2.resetRateLimits();
});

test("lib/db stays lazy and safe without DATABASE_URL", function () {
  assert.equal(db.isDbConfigured(), false);
  assert.equal(db.getDb(), null);
  assert.doesNotThrow(function () { require("../lib/db"); });
  assert.doesNotThrow(function () { require("../api/auth"); });
  assert.doesNotThrow(function () { require("../api/platoon-hq"); });
  assert.doesNotThrow(function () { require("../api/community"); });
});

test("session signing rejects expiry and tampering", function () {
  const token = auth.signPayload({ discordId: MEMBER, exp: 100 }, SECRET);
  assert.equal(auth.verifySigned(token, SECRET, 99).discordId, MEMBER);
  assert.equal(auth.verifySigned(token, SECRET, 101), null);
  assert.equal(auth.verifySigned(token.slice(0, -2) + "aa", SECRET, 99), null);
  assert.equal(auth.verifySigned(token, "other-secret", 99), null);
});

test("CSRF state, next-path validation, and owner check", function () {
  configureEnv();
  const req = { headers: { host: "www.hllrallypoint.com", "x-forwarded-proto": "https" } };
  const state = auth.createStateCookie("/platoons/2nd-ranger-battalion", req, 1000);
  const cookieReq = { headers: { cookie: auth.STATE_COOKIE + "=" + encodeURIComponent(state.cookie.split("=")[1].split(";")[0]) } };
  cookieReq.headers.cookie = state.cookie.split(";")[0];
  assert.equal(auth.readState(cookieReq, "wrong-nonce", 1001), null);
  const ok = auth.readState(cookieReq, state.nonce, 1001);
  assert.equal(ok.next, "/platoons/2nd-ranger-battalion");
  assert.equal(auth.readState(cookieReq, state.nonce, 1000 + auth.STATE_TTL_SEC + 5), null);
  assert.equal(auth.safeNextPath("https://evil.example/phish"), "/");
  assert.equal(auth.safeNextPath("//evil.example"), "/");
  assert.equal(auth.safeNextPath("/videos.html"), "/videos.html");
  assert.equal(auth.isOwner(OWNER), true);
  assert.equal(auth.isOwner(MEMBER), false);
});

test("unconfigured GET endpoints return 200 configured:false and writes return 503", async function () {
  const me = await invoke(authHandler, { url: "/api/auth/me", query: { action: "me" } });
  assert.equal(me.statusCode, 200);
  assert.equal(me.payload.ok, true);
  assert.equal(me.payload.configured, false);
  assert.equal(me.payload.user, null);
  assert.deepEqual(me.payload.leaderSlugs, []);

  const hq = await invoke(hqHandler, { url: "/api/platoon-hq?slug=2nd-ranger-battalion", query: { slug: "2nd-ranger-battalion" } });
  assert.equal(hq.statusCode, 200);
  assert.equal(hq.payload.configured, false);
  assert.deepEqual(hq.payload.roster, []);
  assert.deepEqual(hq.payload.announcements, []);

  const comments = await invoke(communityHandler, {
    url: "/api/comments?target_type=clip&target_id=kMqXI6Sbv8M",
    query: { resource: "comments", target_type: "clip", target_id: "kMqXI6Sbv8M" }
  });
  assert.equal(comments.statusCode, 200);
  assert.equal(comments.payload.configured, false);
  assert.deepEqual(comments.payload.comments, []);

  const reactions = await invoke(communityHandler, {
    url: "/api/reactions?target_type=platoon&target_id=2nd-ranger-battalion",
    query: { resource: "reactions", target_type: "platoon", target_id: "2nd-ranger-battalion" }
  });
  assert.equal(reactions.statusCode, 200);
  assert.equal(reactions.payload.configured, false);
  assert.deepEqual(reactions.payload.mine, []);

  const login = await invoke(authHandler, { url: "/api/auth/login", query: { action: "login" } });
  assert.equal(login.statusCode, 503);
  assert.equal(login.payload.configured, false);

  const postComment = await invoke(communityHandler, {
    method: "POST",
    url: "/api/comments",
    query: { resource: "comments" },
    body: { targetType: "clip", targetId: "kMqXI6Sbv8M", body: "Hello" }
  });
  assert.equal(postComment.statusCode, 503);

  const postHq = await invoke(hqHandler, {
    method: "POST",
    body: { slug: "2nd-ranger-battalion", gamerTag: "Test" }
  });
  assert.equal(postHq.statusCode, 503);
});

test("configured auth me never leaks secrets and login sets a CSRF cookie", async function () {
  configureEnv();
  db.setSqlForTests(mockSql(createStore()));
  const me = await invoke(authHandler, { url: "/api/auth/me", query: { action: "me" } });
  assert.equal(me.statusCode, 200);
  assert.equal(me.payload.configured, true);
  const dumped = JSON.stringify(me.payload) + JSON.stringify(me.headers);
  assert.equal(dumped.indexOf("discord-client-secret"), -1);
  assert.equal(dumped.indexOf(SECRET), -1);

  const login = await invoke(authHandler, {
    url: "/api/auth/login?next=/videos.html",
    query: { action: "login", next: "/videos.html" }
  });
  assert.equal(login.statusCode, 302);
  assert.match(String(login.headers.Location), /^https:\/\/discord.com\/oauth2\/authorize\?/);
  assert.match(String(login.headers.Location), /scope=identify/);
  assert.match(String(login.headers["Set-Cookie"]), /HttpOnly/);
  assert.match(String(login.headers["Set-Cookie"]), /SameSite=Lax/);
  assert.match(String(login.headers["Set-Cookie"]), /Secure/);
});

test("roster writes allow leaders and owners, and reject other signed-in users", async function () {
  configureEnv();
  const store = createStore();
  store.leaders.push({ id: 1, platoon_slug: "2nd-ranger-battalion", discord_id: LEADER, role: "leader" });
  store.users.push({ discord_id: LEADER, username: "Leader", global_name: "Leader", avatar: "" });
  db.setSqlForTests(mockSql(store));

  const denied = await invoke(hqHandler, {
    method: "POST",
    headers: { cookie: sessionCookie(MEMBER) },
    body: { slug: "2nd-ranger-battalion", resource: "roster", gamerTag: "Nope" }
  });
  assert.equal(denied.statusCode, 403);

  const leaderWrite = await invoke(hqHandler, {
    method: "POST",
    headers: { cookie: sessionCookie(LEADER) },
    body: { slug: "2nd-ranger-battalion", resource: "roster", gamerTag: "Sgt. York", role: "SL" }
  });
  assert.equal(leaderWrite.statusCode, 200);
  assert.equal(leaderWrite.payload.member.gamerTag, "Sgt. York");

  const ownerWrite = await invoke(hqHandler, {
    method: "POST",
    headers: { cookie: sessionCookie(OWNER) },
    body: { slug: "2nd-ranger-battalion", resource: "announcements", title: "Ops night", body: "Meet at 1900." }
  });
  assert.equal(ownerWrite.statusCode, 200);
  assert.equal(ownerWrite.payload.announcement.title, "Ops night");

  const leaderGrant = await invoke(hqHandler, {
    method: "POST",
    headers: { cookie: sessionCookie(LEADER) },
    body: { slug: "2nd-ranger-battalion", resource: "leaders", discordId: MEMBER }
  });
  assert.equal(leaderGrant.statusCode, 403);

  const ownerGrant = await invoke(hqHandler, {
    method: "POST",
    headers: { cookie: sessionCookie(OWNER) },
    body: { slug: "2nd-ranger-battalion", resource: "leaders", discordId: MEMBER }
  });
  assert.equal(ownerGrant.statusCode, 200);
});

test("comments enforce length, auth, deletion rights, and store raw text for the client to escape", async function () {
  configureEnv();
  const store = createStore();
  store.users.push({ discord_id: MEMBER, username: "Member", global_name: "Member", avatar: "" });
  db.setSqlForTests(mockSql(store));

  const anon = await invoke(communityHandler, {
    method: "POST",
    query: { resource: "comments" },
    body: { targetType: "clip", targetId: "kMqXI6Sbv8M", body: "Hello" }
  });
  assert.equal(anon.statusCode, 401);

  const tooLong = await invoke(communityHandler, {
    method: "POST",
    headers: { cookie: sessionCookie(MEMBER) },
    query: { resource: "comments" },
    body: { targetType: "clip", targetId: "kMqXI6Sbv8M", body: "x".repeat(stage2.COMMENT_MAX + 1) }
  });
  assert.equal(tooLong.statusCode, 400);
  assert.equal(tooLong.payload.error, "comment_too_long");

  const xss = '<script>alert(1)</script>';
  const posted = await invoke(communityHandler, {
    method: "POST",
    headers: { cookie: sessionCookie(MEMBER) },
    query: { resource: "comments" },
    body: { targetType: "clip", targetId: "kMqXI6Sbv8M", body: xss }
  });
  assert.equal(posted.statusCode, 200);
  assert.equal(posted.payload.comment.body, xss);
  assert.equal(stage2.escapeHtml(xss), "&lt;script&gt;alert(1)&lt;/script&gt;");
  assert.match(read("stage2.js"), /textContent/);
  assert.doesNotMatch(read("stage2.js"), /innerHTML\s*=\s*[^;]*comment/);

  const listed = await invoke(communityHandler, {
    query: { resource: "comments", target_type: "clip", target_id: "kMqXI6Sbv8M" }
  });
  assert.equal(listed.payload.comments.length, 1);

  const otherDelete = await invoke(communityHandler, {
    method: "DELETE",
    headers: { cookie: sessionCookie(LEADER) },
    query: { resource: "comments" },
    body: { id: posted.payload.comment.id }
  });
  assert.equal(otherDelete.statusCode, 403);

  const ownerDelete = await invoke(communityHandler, {
    method: "DELETE",
    headers: { cookie: sessionCookie(OWNER) },
    query: { resource: "comments" },
    body: { id: posted.payload.comment.id }
  });
  assert.equal(ownerDelete.statusCode, 200);
});

test("reactions use a strict allowlist and toggle for the signed-in user", async function () {
  configureEnv();
  db.setSqlForTests(mockSql(createStore()));

  const bad = await invoke(communityHandler, {
    method: "POST",
    headers: { cookie: sessionCookie(MEMBER) },
    query: { resource: "reactions" },
    body: { targetType: "clip", targetId: "kMqXI6Sbv8M", reaction: "nuke" }
  });
  assert.equal(bad.statusCode, 400);
  assert.equal(bad.payload.error, "invalid_reaction");

  const first = await invoke(communityHandler, {
    method: "POST",
    headers: { cookie: sessionCookie(MEMBER) },
    query: { resource: "reactions" },
    body: { targetType: "clip", targetId: "kMqXI6Sbv8M", reaction: "salute" }
  });
  assert.equal(first.statusCode, 200);
  assert.equal(first.payload.counts.salute, 1);
  assert.deepEqual(first.payload.mine, ["salute"]);

  const second = await invoke(communityHandler, {
    method: "POST",
    headers: { cookie: sessionCookie(MEMBER) },
    query: { resource: "reactions" },
    body: { targetType: "clip", targetId: "kMqXI6Sbv8M", reaction: "salute" }
  });
  assert.equal(second.payload.counts.salute, 0);
  assert.deepEqual(second.payload.mine, []);
});

test("schema, migrate helper, frontend hide rules, and Hobby function count", function () {
  const schema = read("db/schema.sql");
  ["users", "platoon_leaders", "platoon_roster", "platoon_announcements", "comments", "reactions"].forEach(function (table) {
    assert.match(schema, new RegExp("CREATE TABLE IF NOT EXISTS " + table));
  });
  assert.match(schema, /UNIQUE \(platoon_slug, discord_id\)/);
  assert.match(schema, /UNIQUE \(target_type, target_id, discord_id, reaction\)/);
  assert.ok(migrate.statementsFrom(schema).length >= 6);

  const frontend = read("stage2.js");
  assert.match(frontend, /\/api\/auth\/me/);
  assert.match(frontend, /if \(!data\.configured\) return;/);
  assert.match(read("platoon.html"), /stage2\.js/);
  assert.match(read("videos.html"), /stage2\.js/);
  assert.match(read("sw.js"), /rallypoint-v31/);
  assert.match(read("sw.js"), /\/stage2\.js/);
  assert.match(read("sw.js"), /startsWith\('\/api\/'\)/);

  const apiFiles = fs.readdirSync(path.join(root, "api")).filter(function (name) {
    return name.endsWith(".js") && name.charAt(0) !== "_" && name.charAt(0) !== ".";
  });
  assert.ok(apiFiles.length <= 12, "Hobby deployments allow at most 12 serverless functions, found " + apiFiles.length);
  assert.equal(apiFiles.length, 12);

  const nav = read("platoon.html").split('id="site-nav"')[1].split("</ul>")[0];
  assert.equal((nav.match(/<a /g) || []).length, 6);
  assert.match(read("index.html"), /google-site-verification" content="QJqSp8S0Hedd3AGERfsPe7Z9ewYwaqTA9mX49iHe_0k"/);
});

test("migrate exits cleanly when DATABASE_URL is missing", async function () {
  const { spawnSync } = require("child_process");
  const result = spawnSync(process.execPath, ["scripts/migrate.js"], {
    cwd: root,
    encoding: "utf8",
    env: Object.assign({}, process.env, { DATABASE_URL: "" })
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /DATABASE_URL is not set/);
});
