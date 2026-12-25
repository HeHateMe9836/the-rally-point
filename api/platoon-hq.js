/* Platoon HQ: live roster, announcements, and owner-only leader assignment.
   GET is public. Writes require a signed session and leader or owner rights. */

const auth = require("../lib/auth");
const db = require("../lib/db");
const data = require("../lib/stage2-data");
const stage2 = require("../lib/stage2");
const loadPlatoons = require("../lib/load-platoons");
const slugApi = require("../lib/platoon-slug");

function isStage2Configured() {
  return auth.isAuthConfigured() && db.isDbConfigured();
}

function staticHq(slug) {
  try {
    const entry = slugApi.findBySlug(loadPlatoons(), slug);
    if (!entry || !entry.platoon) return { roster: [], announcements: [] };
    const roster = Array.isArray(entry.platoon.roster) ? entry.platoon.roster : [];
    const announcements = Array.isArray(entry.platoon.announcements) ? entry.platoon.announcements : [];
    return {
      roster: roster.map(function (item) {
        return {
          id: null,
          source: "static",
          gamerTag: stage2.clipText(item && item.gamerTag, 40),
          role: stage2.clipText(item && item.role, 48)
        };
      }).filter(function (item) { return item.gamerTag; }),
      announcements: announcements.map(function (item) {
        return {
          id: null,
          source: "static",
          date: stage2.clipText(item && item.date, 32),
          title: stage2.clipText(item && item.title, 100),
          body: stage2.clipMultiline(item && item.body, 500)
        };
      }).filter(function (item) { return item.title || item.body; })
    };
  } catch (error) {
    return { roster: [], announcements: [] };
  }
}

function publicRosterRow(row) {
  return {
    id: row.id,
    source: "live",
    gamerTag: row.gamer_tag,
    role: row.role || "",
    sortOrder: row.sort_order
  };
}

function publicAnnouncementRow(row) {
  return {
    id: row.id,
    source: "live",
    title: row.title,
    body: row.body,
    authorDiscordId: row.author_discord_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function mergeRoster(staticRows, liveRows) {
  const seen = Object.create(null);
  const out = [];
  staticRows.forEach(function (row) {
    const key = String(row.gamerTag || "").toLowerCase();
    if (!key || seen[key]) return;
    seen[key] = true;
    out.push(row);
  });
  liveRows.forEach(function (row) {
    const mapped = publicRosterRow(row);
    const key = String(mapped.gamerTag || "").toLowerCase();
    if (key && seen[key]) {
      const index = out.findIndex(function (item) {
        return String(item.gamerTag || "").toLowerCase() === key;
      });
      if (index !== -1) out[index] = mapped;
      return;
    }
    if (key) seen[key] = true;
    out.push(mapped);
  });
  return out;
}

async function canEdit(session, slug) {
  if (!session) return false;
  if (auth.isOwner(session.discordId)) return true;
  return data.isLeader(slug, session.discordId);
}

function parseId(value) {
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1) return 0;
  return id;
}

async function handleGet(req, res) {
  const slug = stage2.clipText(stage2.queryParam(req, "slug"), 80).toLowerCase();
  if (!isStage2Configured()) {
    return stage2.send(res, 200, stage2.unconfiguredGet({
      slug: slug,
      roster: [],
      announcements: [],
      leaders: []
    }));
  }
  if (!stage2.isSlug(slug)) {
    return stage2.send(res, 400, { ok: false, configured: true, error: "invalid_slug" });
  }
  const fallback = staticHq(slug);
  const liveRoster = await data.listRoster(slug);
  const liveAnnouncements = await data.listAnnouncements(slug);
  const session = auth.readSession(req);
  const editable = await canEdit(session, slug);
  const payload = {
    ok: true,
    configured: true,
    slug: slug,
    canEdit: editable,
    roster: mergeRoster(fallback.roster, liveRoster),
    announcements: fallback.announcements.concat(liveAnnouncements.map(publicAnnouncementRow)),
    leaders: []
  };
  if (session && auth.isOwner(session.discordId)) {
    payload.leaders = (await data.listLeaders(slug)).map(function (row) {
      return { discordId: row.discord_id, role: row.role };
    });
  }
  return stage2.send(res, 200, payload);
}

async function handleWrite(req, res, method) {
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
  const slug = stage2.clipText(body.slug || stage2.queryParam(req, "slug"), 80).toLowerCase();
  if (!stage2.isSlug(slug)) {
    return stage2.send(res, 400, { ok: false, configured: true, error: "invalid_slug" });
  }
  const resource = stage2.clipText(body.resource || stage2.queryParam(req, "resource") || "roster", 32);

  if (resource === "leaders") {
    if (!auth.isOwner(session.discordId)) {
      return stage2.send(res, 403, { ok: false, configured: true, error: "owner_only" });
    }
    const discordId = stage2.clipText(body.discordId, 32);
    if (!stage2.isDiscordId(discordId)) {
      return stage2.send(res, 400, { ok: false, configured: true, error: "invalid_discord_id" });
    }
    if (method === "DELETE") {
      const removed = await data.removeLeader(slug, discordId);
      return stage2.send(res, 200, { ok: true, configured: true, removed: removed });
    }
    const leader = await data.addLeader(slug, discordId, "leader");
    return stage2.send(res, 200, { ok: true, configured: true, leader: { discordId: leader.discord_id, role: leader.role } });
  }

  if (!(await canEdit(session, slug))) {
    return stage2.send(res, 403, { ok: false, configured: true, error: "leader_only" });
  }

  if (resource === "announcements") {
    if (method === "DELETE") {
      const id = parseId(body.id);
      if (!id) return stage2.send(res, 400, { ok: false, configured: true, error: "invalid_id" });
      const removed = await data.deleteAnnouncement(id, slug);
      return stage2.send(res, 200, { ok: true, configured: true, removed: removed });
    }
    const title = stage2.clipText(body.title, 100);
    const text = stage2.clipMultiline(body.body, 500);
    if (!title || !text) {
      return stage2.send(res, 400, { ok: false, configured: true, error: "invalid_announcement" });
    }
    if (method === "PATCH") {
      const id = parseId(body.id);
      if (!id) return stage2.send(res, 400, { ok: false, configured: true, error: "invalid_id" });
      const updated = await data.updateAnnouncement(id, slug, { title: title, body: text });
      if (!updated) return stage2.send(res, 404, { ok: false, configured: true, error: "not_found" });
      return stage2.send(res, 200, { ok: true, configured: true, announcement: publicAnnouncementRow(updated) });
    }
    const created = await data.addAnnouncement({
      platoonSlug: slug,
      title: title,
      body: text,
      authorDiscordId: session.discordId
    });
    return stage2.send(res, 200, { ok: true, configured: true, announcement: publicAnnouncementRow(created) });
  }

  if (method === "DELETE") {
    const id = parseId(body.id);
    if (!id) return stage2.send(res, 400, { ok: false, configured: true, error: "invalid_id" });
    const removed = await data.deleteRoster(id, slug);
    return stage2.send(res, 200, { ok: true, configured: true, removed: removed });
  }

  const gamerTag = stage2.clipText(body.gamerTag, 40);
  const role = stage2.clipText(body.role, 48);
  const memberDiscord = body.discordId ? stage2.clipText(body.discordId, 32) : "";
  if (memberDiscord && !stage2.isDiscordId(memberDiscord)) {
    return stage2.send(res, 400, { ok: false, configured: true, error: "invalid_discord_id" });
  }
  if (!gamerTag) {
    return stage2.send(res, 400, { ok: false, configured: true, error: "invalid_gamer_tag" });
  }
  const sortOrder = Number.isFinite(Number(body.sortOrder)) ? Math.max(0, Math.min(9999, Math.round(Number(body.sortOrder)))) : 0;

  if (method === "PATCH") {
    const id = parseId(body.id);
    if (!id) return stage2.send(res, 400, { ok: false, configured: true, error: "invalid_id" });
    const updated = await data.updateRoster(id, slug, {
      gamerTag: gamerTag,
      role: role,
      discordId: memberDiscord,
      sortOrder: sortOrder
    });
    if (!updated) return stage2.send(res, 404, { ok: false, configured: true, error: "not_found" });
    return stage2.send(res, 200, { ok: true, configured: true, member: publicRosterRow(updated) });
  }

  const created = await data.addRoster({
    platoonSlug: slug,
    gamerTag: gamerTag,
    role: role,
    discordId: memberDiscord || null,
    sortOrder: sortOrder,
    createdBy: session.discordId
  });
  return stage2.send(res, 200, { ok: true, configured: true, member: publicRosterRow(created) });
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
  try {
    if (method === "GET") return await handleGet(req, res);
    if (method === "POST" || method === "PATCH" || method === "DELETE") {
      return await handleWrite(req, res, method);
    }
    res.setHeader("Allow", "GET, POST, PATCH, DELETE, OPTIONS");
    return stage2.send(res, 405, { ok: false, error: "method_not_allowed" });
  } catch (error) {
    return stage2.send(res, 500, { ok: false, configured: isStage2Configured(), error: "server_error" });
  }
}

module.exports = handler;
