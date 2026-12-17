/* Shared Discord invite parsing for the browser and /api/discord-stats.
   Codes stay case-sensitive. No bot token is involved. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.RALLY_DISCORD = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var PREFIXES = ["discord.gg/", "discord.com/invite/", "discordapp.com/invite/"];
  var CODE = /^[A-Za-z0-9-]{2,32}$/;
  var MAX_CODES = 30;
  var MAX_PARTS = 40;

  function extractCode(input) {
    var raw = String(input == null ? "" : input).replace(/[\u0000-\u001F\u007F]/g, "").trim();
    if (!raw) return "";
    raw = raw.replace(/^https?:\/\//i, "").replace(/^www\./i, "");
    var lower = raw.toLowerCase();
    for (var i = 0; i < PREFIXES.length; i += 1) {
      if (lower.indexOf(PREFIXES[i]) === 0) {
        raw = raw.slice(PREFIXES[i].length);
        break;
      }
    }
    raw = raw.split(/[?#]/)[0].replace(/\/+$/, "");
    if (raw.indexOf("/") !== -1) return "";
    if (!CODE.test(raw)) return "";
    return raw;
  }

  function inviteUrl(input) {
    var code = extractCode(input);
    return code ? "https://discord.gg/" + code : "";
  }

  function parseCodeList(input) {
    var raw = String(input == null ? "" : input);
    var truncated = false;
    if (raw.length > 4000) {
      raw = raw.slice(0, 4000);
      truncated = true;
    }
    var parts = raw.split(",");
    var seen = Object.create(null);
    var entries = [];
    var validCount = 0;
    var inspected = 0;

    for (var i = 0; i < parts.length; i += 1) {
      var trimmed = parts[i].trim();
      if (!trimmed) continue;
      if (inspected >= MAX_PARTS || validCount >= MAX_CODES) {
        truncated = true;
        break;
      }
      inspected += 1;
      if (trimmed.length > 120) trimmed = trimmed.slice(0, 120);
      var code = extractCode(trimmed);
      if (!code) {
        entries.push({
          fetch: false,
          code: trimmed.replace(/[\u0000-\u001F\u007F]/g, "").slice(0, 80)
        });
        continue;
      }
      if (seen[code]) continue;
      seen[code] = true;
      validCount += 1;
      entries.push({ fetch: true, code: code });
    }

    return { entries: entries, truncated: truncated };
  }

  return {
    MAX_CODES: MAX_CODES,
    extractCode: extractCode,
    inviteUrl: inviteUrl,
    parseCodeList: parseCodeList
  };
});
