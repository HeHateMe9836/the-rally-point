/* Diff platoons.js against the previous production deploy and post one
   Discord embed per new platoon. Never throws. The webhook URL is not logged. */

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { execFile } = require("node:child_process");
const fields = require("./platoon-fields");
const intake = require("./intake");

const MAX_ANNOUNCEMENTS = 5;
const MAX_SOURCE = 512 * 1024;
const FETCH_TIMEOUT_MS = 8000;
const PLATOON_PAGE = "https://www.hllrallypoint.com/platoons.html";
const DEFAULT_REPO = "HeHateMe9836/the-rally-point";
const SHA_RE = /^[0-9a-f]{7,40}$/i;
const ANNOUNCE_ENV = "DISCORD_ANNOUNCE_WEBHOOK_URL";

function asText(source) {
  if (typeof Buffer !== "undefined" && Buffer.isBuffer(source)) return source.toString("utf8");
  if (typeof source === "string") return source;
  return "";
}

function logLine(message) {
  const line = String(message == null ? "" : message)
    .replace(/https?:\/\/\S+/gi, "[url]")
    .replace(/[\r\n]/g, " ")
    .slice(0, 240);
  console.log("[announce-platoons] " + line);
}

function safeSegment(value) {
  const text = String(value || "");
  if (!/^[A-Za-z0-9_.-]{1,100}$/.test(text)) return "";
  return text;
}

function repoPath(env) {
  const owner = safeSegment(env && env.VERCEL_GIT_REPO_OWNER);
  const slug = safeSegment(env && env.VERCEL_GIT_REPO_SLUG);
  if (owner && slug) return owner + "/" + slug;
  return DEFAULT_REPO;
}

function githubRawUrl(sha, env) {
  const commit = String(sha || "").trim();
  if (!SHA_RE.test(commit)) return "";
  return "https://raw.githubusercontent.com/" + repoPath(env) + "/" + commit + "/platoons.js";
}

function isPlatoonSource(source) {
  const text = asText(source).replace(/^\uFEFF/, "");
  return Boolean(text && text.length <= MAX_SOURCE && text.includes("window.RALLY_PLATOONS"));
}

function plainData(value, depth) {
  if (value == null || depth > 8) return undefined;
  const type = typeof value;
  if (type === "string") return value.length > 2000 ? value.slice(0, 2000) : value;
  if (type === "boolean") return value;
  if (type === "number") return Number.isFinite(value) ? value : undefined;
  if (type !== "object") return undefined;
  if (Array.isArray(value)) {
    const copy = [];
    const limit = Math.min(value.length, 100);
    for (let i = 0; i < limit; i += 1) {
      const item = plainData(value[i], depth + 1);
      if (item !== undefined) copy.push(item);
    }
    return copy;
  }
  const copy = {};
  const keys = Object.keys(value).slice(0, 40);
  for (let i = 0; i < keys.length; i += 1) {
    const key = keys[i];
    if (key === "__proto__" || key === "constructor" || key === "prototype") continue;
    const item = plainData(value[key], depth + 1);
    if (item !== undefined) copy[key] = item;
  }
  return copy;
}

function parsePlatoonSource(source) {
  const text = asText(source).replace(/^\uFEFF/, "");
  if (!isPlatoonSource(text)) return { ok: false, platoons: [] };
  try {
    const sandbox = { window: {} };
    vm.runInNewContext(text, sandbox, { timeout: 1000, displayErrors: false });
    const list = sandbox.window && sandbox.window.RALLY_PLATOONS;
    if (!Array.isArray(list)) return { ok: false, platoons: [] };
    const platoons = [];
    const limit = Math.min(list.length, 500);
    for (let i = 0; i < limit; i += 1) {
      const platoon = list[i];
      if (!platoon || typeof platoon !== "object" || Array.isArray(platoon)) continue;
      const copy = plainData(platoon, 0);
      if (copy && typeof copy === "object" && !Array.isArray(copy)) platoons.push(copy);
    }
    return { ok: true, platoons: platoons };
  } catch (error) {
    return { ok: false, platoons: [] };
  }
}

function normalizeKey(value) {
  return String(value == null ? "" : value)
    .replace(/[\u0000-\u001F]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function identityOf(platoon) {
  if (!platoon || typeof platoon !== "object") return "";
  const id = normalizeKey(platoon.id);
  if (id) return "id:" + id;
  const slug = normalizeKey(platoon.slug);
  if (slug) return "slug:" + slug;
  const name = normalizeKey(platoon.name);
  if (name) return "name:" + name;
  return "";
}

function findNewPlatoons(previousList, currentList) {
  const previous = new Set();
  (Array.isArray(previousList) ? previousList : []).forEach(function (platoon) {
    const key = identityOf(platoon);
    if (key) previous.add(key);
  });
  const seen = new Set();
  const added = [];
  (Array.isArray(currentList) ? currentList : []).forEach(function (platoon) {
    const key = identityOf(platoon);
    if (!key || previous.has(key) || seen.has(key)) return;
    seen.add(key);
    added.push(platoon);
  });
  return added;
}

function displayName(platoon) {
  const name = intake.discordSafe(platoon && platoon.name, 80);
  if (name) return name;
  const fallback = intake.discordSafe(platoon && (platoon.slug || platoon.id), 80);
  return fallback || "Platoon";
}

function regionValue(platoon) {
  const region = fields.regionById(platoon && platoon.region);
  if (region) return intake.discordSafe(region.flag + " " + region.label, 80);
  return intake.discordSafe(platoon && platoon.region, 80);
}

function playstyleValue(platoon) {
  const list = platoon && Array.isArray(platoon.playstyles) ? platoon.playstyles : [];
  return intake.discordSafe(list.join(", "), 200);
}

function memberValue(platoon) {
  const members = Number(platoon && platoon.members);
  if (!Number.isFinite(members) || members <= 0) return "";
  return String(Math.round(members));
}

function logoUrl(value) {
  const raw = String(value || "").trim();
  if (!raw || raw.length > 400) return "";
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.username || url.password) return "";
    return url.href;
  } catch (error) {
    return "";
  }
}

function buildAnnouncement(platoon) {
  const entry = platoon && typeof platoon === "object" ? platoon : {};
  const pitch = intake.discordSafe(entry.pitch, 280);
  const lines = [];
  if (pitch) lines.push(pitch);
  lines.push("Join the Rally Point");
  lines.push(PLATOON_PAGE);
  const embed = {
    title: intake.discordSafe("New platoon: " + displayName(entry), 240),
    url: PLATOON_PAGE,
    color: 0x4a5d23,
    description: lines.join("\n\n"),
    fields: [],
    footer: { text: "The Rally Point" }
  };
  const region = regionValue(entry);
  const platform = intake.discordSafe(entry.platform, 40);
  const playstyle = playstyleValue(entry);
  const members = memberValue(entry);
  const discord = fields.normalizeDiscordInvite(entry.discord);
  if (region) embed.fields.push({ name: "Region", value: region, inline: true });
  if (platform) embed.fields.push({ name: "Platform", value: platform, inline: true });
  if (members) embed.fields.push({ name: "Members", value: members, inline: true });
  if (playstyle) embed.fields.push({ name: "Playstyle", value: playstyle });
  if (discord) embed.fields.push({ name: "Platoon Discord", value: intake.discordSafe(discord, 120) });
  const logo = logoUrl(entry.logo);
  if (logo) embed.thumbnail = { url: logo };
  return {
    username: "Rally Point",
    allowed_mentions: { parse: [] },
    embeds: [embed]
  };
}

function gitShow(sha) {
  return new Promise(function (resolve) {
    execFile(
      "git",
      ["show", sha + ":platoons.js"],
      { timeout: FETCH_TIMEOUT_MS, maxBuffer: MAX_SOURCE, killSignal: "SIGKILL" },
      function (error, stdout) {
        if (error) resolve(null);
        else resolve(stdout);
      }
    );
  });
}

async function fetchText(url, fetchImpl) {
  if (!url || typeof fetchImpl !== "function") return null;
  const controller = new AbortController();
  const timer = setTimeout(function () {
    controller.abort();
  }, FETCH_TIMEOUT_MS);
  try {
    const response = await fetchImpl(url, {
      method: "GET",
      redirect: "error",
      signal: controller.signal
    });
    if (!response || !response.ok || typeof response.text !== "function") return null;
    const text = await response.text();
    if (!isPlatoonSource(text)) return null;
    return text;
  } catch (error) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function postAnnouncement(webhookUrl, platoon, fetchImpl) {
  const payload = buildAnnouncement(platoon);
  const controller = new AbortController();
  const timer = setTimeout(function () {
    controller.abort();
  }, FETCH_TIMEOUT_MS);
  try {
    const response = await fetchImpl(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      redirect: "error",
      signal: controller.signal
    });
    return Boolean(response && response.ok);
  } catch (error) {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

function skip(log, reason, extra) {
  const result = { posted: 0, found: 0, skipped: reason };
  if (extra) Object.assign(result, extra);
  log(result.message || ("skip: " + reason));
  delete result.message;
  return result;
}

async function announceNewPlatoons(options) {
  const opts = options || {};
  const env = opts.env || process.env;
  const log = opts.log || logLine;
  const fetchImpl = opts.fetch || globalThis.fetch;
  try {
    if (env.VERCEL_ENV !== "production") {
      return skip(log, "not_production", { message: "skip: not a production build" });
    }
    const webhook = intake.webhookFromValue(env[ANNOUNCE_ENV]);
    if (!webhook) {
      return skip(log, "no_webhook", { message: "skip: " + ANNOUNCE_ENV + " is missing or is not a Discord webhook" });
    }
    const sha = String(env.VERCEL_GIT_PREVIOUS_SHA || "").trim();
    if (!SHA_RE.test(sha)) {
      return skip(log, "no_previous_sha", { message: "skip: no previous deployment" });
    }

    const platoonsPath = opts.platoonsPath || path.join(opts.cwd || process.cwd(), "platoons.js");
    const readFile = opts.readFile || function (file) {
      return fs.promises.readFile(file, "utf8");
    };
    let currentSource;
    try {
      currentSource = await readFile(platoonsPath);
    } catch (error) {
      return skip(log, "no_current_file", { message: "skip: current platoons.js unavailable" });
    }
    const current = parsePlatoonSource(currentSource);
    if (!current.ok) {
      return skip(log, "bad_current_file", { message: "skip: current platoons.js unreadable" });
    }

    const gitShowImpl = opts.gitShow || gitShow;
    let previousSource = null;
    try {
      previousSource = await gitShowImpl(sha);
    } catch (error) {
      previousSource = null;
    }
    if (!isPlatoonSource(previousSource)) {
      previousSource = await fetchText(githubRawUrl(sha, env), fetchImpl);
    }
    if (!isPlatoonSource(previousSource)) {
      return skip(log, "no_previous_file", { message: "skip: previous platoons.js unavailable" });
    }
    const previous = parsePlatoonSource(previousSource);
    if (!previous.ok) {
      return skip(log, "bad_previous_file", { message: "skip: previous platoons.js unreadable" });
    }

    const added = findNewPlatoons(previous.platoons, current.platoons);
    if (added.length > MAX_ANNOUNCEMENTS) {
      return skip(log, "too_many", {
        found: added.length,
        message: "skip: " + added.length + " new platoons exceeds the cap of " + MAX_ANNOUNCEMENTS
      });
    }
    let posted = 0;
    for (let i = 0; i < added.length; i += 1) {
      try {
        const ok = await postAnnouncement(webhook, added[i], fetchImpl);
        if (ok) posted += 1;
      } catch (error) {
        // One rejected post must not stop the rest or the deploy.
      }
    }
    log(added.length ? "announced " + posted + " of " + added.length : "no new platoons");
    return { posted: posted, found: added.length, skipped: null };
  } catch (error) {
    log("skip: announcement failed");
    return { posted: 0, found: 0, skipped: "error" };
  }
}

module.exports = {
  MAX_ANNOUNCEMENTS: MAX_ANNOUNCEMENTS,
  PLATOON_PAGE: PLATOON_PAGE,
  announceNewPlatoons: announceNewPlatoons,
  buildAnnouncement: buildAnnouncement,
  findNewPlatoons: findNewPlatoons,
  githubRawUrl: githubRawUrl,
  identityOf: identityOf,
  parsePlatoonSource: parsePlatoonSource
};
