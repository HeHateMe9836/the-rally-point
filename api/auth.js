/* Stage 2 Discord OAuth2 router.
   Public URLs (via vercel.json rewrites):
     GET  /api/auth/login
     GET  /api/auth/callback
     POST /api/auth/logout
     GET  /api/auth/me
   Unconfigured GET /me returns 200 configured:false. Writes and login return 503. */

const auth = require("../lib/auth");
const db = require("../lib/db");
const data = require("../lib/stage2-data");
const stage2 = require("../lib/stage2");

function isStage2Configured() {
  return auth.isAuthConfigured() && db.isDbConfigured();
}

function actionFrom(req) {
  const queryAction = stage2.queryParam(req, "action").toLowerCase();
  if (queryAction) return queryAction;
  const path = stage2.pathName(req);
  const match = path.match(/\/api\/auth\/([a-z]+)$/);
  return match ? match[1] : "";
}

function publicUser(row) {
  if (!row) return null;
  return {
    discordId: String(row.discord_id || row.discordId || ""),
    username: String(row.username || ""),
    globalName: row.global_name || row.globalName || "",
    avatar: row.avatar || ""
  };
}

async function handleMe(req, res) {
  if (!isStage2Configured()) {
    return stage2.send(res, 200, stage2.unconfiguredGet({
      user: null,
      isOwner: false,
      leaderSlugs: []
    }));
  }
  const session = auth.readSession(req);
  if (!session) {
    return stage2.send(res, 200, {
      ok: true,
      configured: true,
      user: null,
      isOwner: false,
      leaderSlugs: []
    });
  }
  let user = null;
  let slugs = [];
  try {
    user = publicUser(await data.getUser(session.discordId));
    slugs = await data.leaderSlugs(session.discordId);
  } catch (error) {
    user = { discordId: session.discordId, username: "", globalName: "", avatar: "" };
    slugs = [];
  }
  if (!user) {
    user = { discordId: session.discordId, username: "", globalName: "", avatar: "" };
  }
  return stage2.send(res, 200, {
    ok: true,
    configured: true,
    user: user,
    isOwner: auth.isOwner(session.discordId),
    leaderSlugs: slugs
  });
}

function handleLogin(req, res) {
  if (!auth.isAuthConfigured()) {
    return stage2.send(res, 503, stage2.unconfiguredWrite());
  }
  const nextPath = auth.safeNextPath(stage2.queryParam(req, "next") || "/");
  const state = auth.createStateCookie(nextPath, req);
  auth.appendCookie(res, state.cookie);
  return stage2.sendRedirect(res, auth.authorizeUrl(req, state.nonce));
}

async function handleCallback(req, res) {
  if (!auth.isAuthConfigured()) {
    return stage2.send(res, 503, stage2.unconfiguredWrite());
  }
  const error = stage2.queryParam(req, "error");
  const code = stage2.queryParam(req, "code");
  const state = stage2.queryParam(req, "state");
  const verified = auth.readState(req, state);
  auth.appendCookie(res, auth.clearCookie(auth.STATE_COOKIE, req));
  if (error || !code || !verified) {
    return stage2.sendRedirect(res, "/?auth=error");
  }
  try {
    const token = await auth.exchangeCode(req, code);
    const profile = await auth.fetchDiscordUser(token);
    if (db.isDbConfigured()) {
      await data.upsertUser(profile);
    }
    auth.appendCookie(res, auth.createSessionCookie(profile.discordId, req));
    return stage2.sendRedirect(res, verified.next || "/");
  } catch (err) {
    return stage2.sendRedirect(res, "/?auth=error");
  }
}

function handleLogout(req, res) {
  auth.appendCookie(res, auth.clearCookie(auth.SESSION_COOKIE, req));
  return stage2.send(res, 200, { ok: true, configured: isStage2Configured() });
}

async function handler(req, res) {
  stage2.applyCors(req, res);
  const method = String(req.method || "GET").toUpperCase();
  if (method === "OPTIONS") {
    res.setHeader("Cache-Control", "no-store");
    res.status(204);
    if (typeof res.end === "function") res.end();
    return;
  }

  const action = actionFrom(req);

  if (action === "me") {
    if (method !== "GET") {
      res.setHeader("Allow", "GET, OPTIONS");
      return stage2.send(res, 405, { ok: false, error: "method_not_allowed" });
    }
    return handleMe(req, res);
  }

  if (action === "login") {
    if (method !== "GET") {
      res.setHeader("Allow", "GET, OPTIONS");
      return stage2.send(res, 405, { ok: false, error: "method_not_allowed" });
    }
    return handleLogin(req, res);
  }

  if (action === "callback") {
    if (method !== "GET") {
      res.setHeader("Allow", "GET, OPTIONS");
      return stage2.send(res, 405, { ok: false, error: "method_not_allowed" });
    }
    return handleCallback(req, res);
  }

  if (action === "logout") {
    if (method !== "POST") {
      res.setHeader("Allow", "POST, OPTIONS");
      return stage2.send(res, 405, { ok: false, error: "method_not_allowed" });
    }
    return handleLogout(req, res);
  }

  return stage2.send(res, 404, { ok: false, error: "not_found" });
}

module.exports = handler;
