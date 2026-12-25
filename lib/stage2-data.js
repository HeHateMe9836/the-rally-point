/* Parameterized Stage 2 queries. Every value is bound through the Neon tagged
   template. Callers must check isDbConfigured() before using these helpers. */

const { getDb } = require("./db");

function sql() {
  const client = getDb();
  if (!client) {
    const error = new Error("db_unconfigured");
    error.code = "db_unconfigured";
    throw error;
  }
  return client;
}

async function upsertUser(user) {
  const db = sql();
  const rows = await db`
    INSERT INTO users (discord_id, username, global_name, avatar, created_at, updated_at)
    VALUES (${user.discordId}, ${user.username}, ${user.globalName || null}, ${user.avatar || null}, NOW(), NOW())
    ON CONFLICT (discord_id) DO UPDATE SET
      username = EXCLUDED.username,
      global_name = EXCLUDED.global_name,
      avatar = EXCLUDED.avatar,
      updated_at = NOW()
    RETURNING discord_id, username, global_name, avatar
  `;
  return rows[0] || null;
}

async function getUser(discordId) {
  const db = sql();
  const rows = await db`
    SELECT discord_id, username, global_name, avatar
    FROM users
    WHERE discord_id = ${discordId}
    LIMIT 1
  `;
  return rows[0] || null;
}

async function leaderSlugs(discordId) {
  const db = sql();
  const rows = await db`
    SELECT platoon_slug
    FROM platoon_leaders
    WHERE discord_id = ${discordId}
    ORDER BY platoon_slug ASC
  `;
  return rows.map(function (row) { return row.platoon_slug; });
}

async function isLeader(platoonSlug, discordId) {
  const db = sql();
  const rows = await db`
    SELECT id
    FROM platoon_leaders
    WHERE platoon_slug = ${platoonSlug} AND discord_id = ${discordId}
    LIMIT 1
  `;
  return rows.length > 0;
}

async function listLeaders(platoonSlug) {
  const db = sql();
  return db`
    SELECT id, platoon_slug, discord_id, role, created_at
    FROM platoon_leaders
    WHERE platoon_slug = ${platoonSlug}
    ORDER BY id ASC
  `;
}

async function addLeader(platoonSlug, discordId, role) {
  const db = sql();
  const rows = await db`
    INSERT INTO platoon_leaders (platoon_slug, discord_id, role)
    VALUES (${platoonSlug}, ${discordId}, ${role || "leader"})
    ON CONFLICT (platoon_slug, discord_id) DO UPDATE SET role = EXCLUDED.role
    RETURNING id, platoon_slug, discord_id, role, created_at
  `;
  return rows[0] || null;
}

async function removeLeader(platoonSlug, discordId) {
  const db = sql();
  const rows = await db`
    DELETE FROM platoon_leaders
    WHERE platoon_slug = ${platoonSlug} AND discord_id = ${discordId}
    RETURNING id
  `;
  return rows.length > 0;
}

async function listRoster(platoonSlug) {
  const db = sql();
  return db`
    SELECT id, platoon_slug, gamer_tag, role, discord_id, sort_order, created_by, created_at
    FROM platoon_roster
    WHERE platoon_slug = ${platoonSlug}
    ORDER BY sort_order ASC, id ASC
  `;
}

async function addRoster(entry) {
  const db = sql();
  const rows = await db`
    INSERT INTO platoon_roster (platoon_slug, gamer_tag, role, discord_id, sort_order, created_by)
    VALUES (${entry.platoonSlug}, ${entry.gamerTag}, ${entry.role || null}, ${entry.discordId || null}, ${entry.sortOrder || 0}, ${entry.createdBy || null})
    RETURNING id, platoon_slug, gamer_tag, role, discord_id, sort_order, created_by, created_at
  `;
  return rows[0] || null;
}

async function updateRoster(id, platoonSlug, patch) {
  const db = sql();
  const rows = await db`
    UPDATE platoon_roster
    SET
      gamer_tag = COALESCE(${patch.gamerTag || null}, gamer_tag),
      role = COALESCE(${patch.role == null ? null : patch.role}, role),
      discord_id = COALESCE(${patch.discordId || null}, discord_id),
      sort_order = COALESCE(${patch.sortOrder == null ? null : patch.sortOrder}, sort_order)
    WHERE id = ${id} AND platoon_slug = ${platoonSlug}
    RETURNING id, platoon_slug, gamer_tag, role, discord_id, sort_order, created_by, created_at
  `;
  return rows[0] || null;
}

async function deleteRoster(id, platoonSlug) {
  const db = sql();
  const rows = await db`
    DELETE FROM platoon_roster
    WHERE id = ${id} AND platoon_slug = ${platoonSlug}
    RETURNING id
  `;
  return rows.length > 0;
}

async function listAnnouncements(platoonSlug) {
  const db = sql();
  return db`
    SELECT id, platoon_slug, title, body, author_discord_id, created_at, updated_at
    FROM platoon_announcements
    WHERE platoon_slug = ${platoonSlug}
    ORDER BY created_at DESC, id DESC
  `;
}

async function addAnnouncement(entry) {
  const db = sql();
  const rows = await db`
    INSERT INTO platoon_announcements (platoon_slug, title, body, author_discord_id)
    VALUES (${entry.platoonSlug}, ${entry.title}, ${entry.body}, ${entry.authorDiscordId})
    RETURNING id, platoon_slug, title, body, author_discord_id, created_at, updated_at
  `;
  return rows[0] || null;
}

async function updateAnnouncement(id, platoonSlug, patch) {
  const db = sql();
  const rows = await db`
    UPDATE platoon_announcements
    SET
      title = COALESCE(${patch.title || null}, title),
      body = COALESCE(${patch.body || null}, body),
      updated_at = NOW()
    WHERE id = ${id} AND platoon_slug = ${platoonSlug}
    RETURNING id, platoon_slug, title, body, author_discord_id, created_at, updated_at
  `;
  return rows[0] || null;
}

async function deleteAnnouncement(id, platoonSlug) {
  const db = sql();
  const rows = await db`
    DELETE FROM platoon_announcements
    WHERE id = ${id} AND platoon_slug = ${platoonSlug}
    RETURNING id
  `;
  return rows.length > 0;
}

async function listComments(targetType, targetId) {
  const db = sql();
  return db`
    SELECT c.id, c.target_type, c.target_id, c.author_discord_id, c.body, c.created_at,
           u.username, u.global_name, u.avatar
    FROM comments c
    LEFT JOIN users u ON u.discord_id = c.author_discord_id
    WHERE c.target_type = ${targetType} AND c.target_id = ${targetId}
    ORDER BY c.created_at ASC, c.id ASC
    LIMIT 200
  `;
}

async function addComment(entry) {
  const db = sql();
  const rows = await db`
    INSERT INTO comments (target_type, target_id, author_discord_id, body)
    VALUES (${entry.targetType}, ${entry.targetId}, ${entry.authorDiscordId}, ${entry.body})
    RETURNING id, target_type, target_id, author_discord_id, body, created_at
  `;
  return rows[0] || null;
}

async function getComment(id) {
  const db = sql();
  const rows = await db`
    SELECT id, target_type, target_id, author_discord_id, body, created_at
    FROM comments
    WHERE id = ${id}
    LIMIT 1
  `;
  return rows[0] || null;
}

async function deleteComment(id) {
  const db = sql();
  const rows = await db`
    DELETE FROM comments
    WHERE id = ${id}
    RETURNING id
  `;
  return rows.length > 0;
}

async function listReactions(targetType, targetId) {
  const db = sql();
  return db`
    SELECT reaction, discord_id
    FROM reactions
    WHERE target_type = ${targetType} AND target_id = ${targetId}
  `;
}

async function findReaction(targetType, targetId, discordId, reaction) {
  const db = sql();
  const rows = await db`
    SELECT id
    FROM reactions
    WHERE target_type = ${targetType}
      AND target_id = ${targetId}
      AND discord_id = ${discordId}
      AND reaction = ${reaction}
    LIMIT 1
  `;
  return rows[0] || null;
}

async function addReaction(entry) {
  const db = sql();
  const rows = await db`
    INSERT INTO reactions (target_type, target_id, discord_id, reaction)
    VALUES (${entry.targetType}, ${entry.targetId}, ${entry.discordId}, ${entry.reaction})
    ON CONFLICT (target_type, target_id, discord_id, reaction) DO NOTHING
    RETURNING id
  `;
  return rows[0] || null;
}

async function deleteReaction(targetType, targetId, discordId, reaction) {
  const db = sql();
  const rows = await db`
    DELETE FROM reactions
    WHERE target_type = ${targetType}
      AND target_id = ${targetId}
      AND discord_id = ${discordId}
      AND reaction = ${reaction}
    RETURNING id
  `;
  return rows.length > 0;
}

module.exports = {
  addAnnouncement: addAnnouncement,
  addComment: addComment,
  addLeader: addLeader,
  addReaction: addReaction,
  addRoster: addRoster,
  deleteAnnouncement: deleteAnnouncement,
  deleteComment: deleteComment,
  deleteReaction: deleteReaction,
  deleteRoster: deleteRoster,
  findReaction: findReaction,
  getComment: getComment,
  getUser: getUser,
  isLeader: isLeader,
  leaderSlugs: leaderSlugs,
  listAnnouncements: listAnnouncements,
  listComments: listComments,
  listLeaders: listLeaders,
  listReactions: listReactions,
  listRoster: listRoster,
  removeLeader: removeLeader,
  updateAnnouncement: updateAnnouncement,
  updateRoster: updateRoster,
  upsertUser: upsertUser
};
