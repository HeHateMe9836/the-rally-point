/* Comments and reactions router.
   Public URLs (via vercel.json rewrites):
     /api/comments
     /api/reactions
   GET is public. POST/DELETE require a signed session. */

const auth = require("../lib/auth");
const db = require("../lib/db");
const data = require("../lib/stage2-data");
const stage2 = require("../lib/stage2");

function isStage2Configured() {
  return auth.isAuthConfigured() && db.isDbConfigured();
}

function resourceFrom(req) {
  const queryResource = stage2.queryParam(req, "resource").toLowerCase();
  if (queryResource) return queryResource;
  const path = stage2.pathName(req);
  if (path.indexOf("/api/reactions") === 0) return "reactions";
  if (path.indexOf("/api/comments") === 0) return "comments";
  return "";
}

function publicComment(row) {
  return {
    id: row.id,
    targetType: row.target_type,
    targetId: row.target_id,
    body: row.body,
    createdAt: row.created_at,
    author: {
      discordId: row.author_discord_id,
      username: row.username || "",
      globalName: row.global_name || "",
      avatar: row.avatar || ""
    }
  };
}

function aggregateReactions(rows, discordId) {
  const counts = { salute: 0, gg: 0, fire: 0, tank: 0 };
  const mine = [];
  rows.forEach(function (row) {
    if (counts[row.reaction] != null) counts[row.reaction] += 1;
    if (discordId && row.discord_id === discordId && mine.indexOf(row.reaction) === -1) {
      mine.push(row.reaction);
    }
  });
  return { counts: counts, mine: mine };
}

function targetFrom(req, body) {
  const targetType = stage2.clipText((body && body.targetType) || stage2.queryParam(req, "target_type") || stage2.queryParam(req, "targetType"), 16);
  const targetId = stage2.clipText((body && body.targetId) || stage2.queryParam(req, "target_id") || stage2.queryParam(req, "targetId"), 80);
  return { targetType: targetType, targetId: targetType === "platoon" ? targetId.toLowerCase() : targetId };
}

async function handleComments(req, res, method) {
  if (method === "GET") {
    if (!isStage2Configured()) {
      return stage2.send(res, 200, stage2.unconfiguredGet({ comments: [] }));
    }
    const target = targetFrom(req, null);
    if (!stage2.isTargetType(target.targetType) || !stage2.validTargetId(target.targetType, target.targetId)) {
      return stage2.send(res, 400, { ok: false, configured: true, error: "invalid_target" });
    }
    const rows = await data.listComments(target.targetType, target.targetId);
    return stage2.send(res, 200, {
      ok: true,
      configured: true,
      comments: rows.map(publicComment)
    });
  }

  if (!isStage2Configured()) {
    return stage2.send(res, 503, stage2.unconfiguredWrite());
  }
  const session = auth.readSession(req);
  if (!session) {
    return stage2.send(res, 401, { ok: false, configured: true, error: "sign_in_required" });
  }
  const body = stage2.readJson(req);
  if (!body || typeof body !== "object" || Array.isArray(body) || body.invalidJson) {
    return stage2.send(res, 400, { ok: false, configured: true, error: "invalid_json" });
  }

  if (method === "DELETE") {
    const id = Number(body.id || stage2.queryParam(req, "id"));
    if (!Number.isInteger(id) || id < 1) {
      return stage2.send(res, 400, { ok: false, configured: true, error: "invalid_id" });
    }
    const existing = await data.getComment(id);
    if (!existing) return stage2.send(res, 404, { ok: false, configured: true, error: "not_found" });
    if (existing.author_discord_id !== session.discordId && !auth.isOwner(session.discordId)) {
      return stage2.send(res, 403, { ok: false, configured: true, error: "forbidden" });
    }
    await data.deleteComment(id);
    return stage2.send(res, 200, { ok: true, configured: true, removed: true });
  }

  if (method !== "POST") {
    res.setHeader("Allow", "GET, POST, DELETE, OPTIONS");
    return stage2.send(res, 405, { ok: false, error: "method_not_allowed" });
  }

  const target = targetFrom(req, body);
  if (!stage2.isTargetType(target.targetType) || !stage2.validTargetId(target.targetType, target.targetId)) {
    return stage2.send(res, 400, { ok: false, configured: true, error: "invalid_target" });
  }
  const text = stage2.clipMultiline(body.body, stage2.COMMENT_MAX);
  if (!text) {
    return stage2.send(res, 400, { ok: false, configured: true, error: "invalid_comment" });
  }
  if (String(body.body || "").trim().length > stage2.COMMENT_MAX) {
    return stage2.send(res, 400, { ok: false, configured: true, error: "comment_too_long" });
  }
  const now = Date.now();
  if (!stage2.allow("comment", session.discordId, now, 8, 10 * 60 * 1000)) {
    return stage2.send(res, 429, { ok: false, configured: true, error: "rate_limited" });
  }
  const created = await data.addComment({
    targetType: target.targetType,
    targetId: target.targetId,
    authorDiscordId: session.discordId,
    body: text
  });
  const user = await data.getUser(session.discordId);
  return stage2.send(res, 200, {
    ok: true,
    configured: true,
    comment: publicComment(Object.assign({}, created, user || {}))
  });
}

async function handleReactions(req, res, method) {
  if (method === "GET") {
    if (!isStage2Configured()) {
      return stage2.send(res, 200, stage2.unconfiguredGet({
        counts: { salute: 0, gg: 0, fire: 0, tank: 0 },
        mine: []
      }));
    }
    const target = targetFrom(req, null);
    if (!stage2.isTargetType(target.targetType) || !stage2.validTargetId(target.targetType, target.targetId)) {
      return stage2.send(res, 400, { ok: false, configured: true, error: "invalid_target" });
    }
    const session = auth.readSession(req);
    const rows = await data.listReactions(target.targetType, target.targetId);
    const summary = aggregateReactions(rows, session && session.discordId);
    return stage2.send(res, 200, {
      ok: true,
      configured: true,
      counts: summary.counts,
      mine: summary.mine
    });
  }

  if (method !== "POST") {
    res.setHeader("Allow", "GET, POST, OPTIONS");
    return stage2.send(res, 405, { ok: false, error: "method_not_allowed" });
  }

  if (!isStage2Configured()) {
    return stage2.send(res, 503, stage2.unconfiguredWrite());
  }
  const session = auth.readSession(req);
  if (!session) {
    return stage2.send(res, 401, { ok: false, configured: true, error: "sign_in_required" });
  }
  const body = stage2.readJson(req);
  if (!body || typeof body !== "object" || Array.isArray(body) || body.invalidJson) {
    return stage2.send(res, 400, { ok: false, configured: true, error: "invalid_json" });
  }
  const target = targetFrom(req, body);
  const reaction = stage2.clipText(body.reaction, 16);
  if (!stage2.isTargetType(target.targetType) || !stage2.validTargetId(target.targetType, target.targetId)) {
    return stage2.send(res, 400, { ok: false, configured: true, error: "invalid_target" });
  }
  if (!stage2.isReaction(reaction)) {
    return stage2.send(res, 400, { ok: false, configured: true, error: "invalid_reaction" });
  }
  const now = Date.now();
  if (!stage2.allow("reaction", session.discordId, now, 30, 10 * 60 * 1000)) {
    return stage2.send(res, 429, { ok: false, configured: true, error: "rate_limited" });
  }
  const existing = await data.findReaction(target.targetType, target.targetId, session.discordId, reaction);
  if (existing) {
    await data.deleteReaction(target.targetType, target.targetId, session.discordId, reaction);
  } else {
    await data.addReaction({
      targetType: target.targetType,
      targetId: target.targetId,
      discordId: session.discordId,
      reaction: reaction
    });
  }
  const rows = await data.listReactions(target.targetType, target.targetId);
  const summary = aggregateReactions(rows, session.discordId);
  return stage2.send(res, 200, {
    ok: true,
    configured: true,
    counts: summary.counts,
    mine: summary.mine
  });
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
  const resource = resourceFrom(req);
  try {
    if (resource === "comments") return await handleComments(req, res, method);
    if (resource === "reactions") return await handleReactions(req, res, method);
    return stage2.send(res, 404, { ok: false, error: "not_found" });
  } catch (error) {
    return stage2.send(res, 500, { ok: false, configured: isStage2Configured(), error: "server_error" });
  }
}

module.exports = handler;
