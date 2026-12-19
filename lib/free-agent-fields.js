/* Shared free-agent rules for the browser and /api/submit-free-agent. */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  root.RALLY_FREE_AGENT_FIELDS = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  var platoon = (typeof module === "object" && module.exports)
    ? require("./platoon-fields")
    : (root && root.RALLY_FIELDS);

  var REGIONS = platoon.REGIONS;
  var PLATFORMS = platoon.PLATFORMS;
  var PLAYSTYLES = platoon.PLAYSTYLES;

  var ROLES = [
    "Infantry",
    "Squad Leader",
    "Armor",
    "Recon",
    "Commander",
    "Any"
  ];

  var MICS = ["Yes", "No"];

  var LIMITS = {
    tag: 40,
    discord: 40,
    note: 600
  };

  var MIN_NOTE = 10;
  var MIN_CONTACT = 2;

  function clean(value) {
    return String(value == null ? "" : value).replace(/[\u0000-\u001F]/g, " ").replace(/\s+/g, " ").trim();
  }

  function regionById(id) {
    return platoon.regionById(id);
  }

  function normalizeList(input, allowed) {
    var list = Array.isArray(input) ? input : input ? [input] : [];
    var picked = [];
    list.forEach(function (item) {
      var label = clean(item);
      if (allowed.indexOf(label) !== -1 && picked.indexOf(label) === -1) picked.push(label);
    });
    return picked;
  }

  function sample(overrides) {
    return Object.assign({
      tag: "HeHateMe#9836",
      discord: "",
      region: "NA",
      platform: "PC",
      playstyles: ["Casual"],
      roles: ["Infantry"],
      mic: "Yes",
      note: "Evenings Eastern, usually after 8pm.",
      company: ""
    }, overrides || {});
  }

  function validateFreeAgent(input) {
    var source = input && typeof input === "object" ? input : {};
    var errors = {};
    var tag = clean(source.tag);
    var discord = clean(source.discord);
    var region = clean(source.region);
    var platform = clean(source.platform);
    var playstyles = normalizeList(source.playstyles, PLAYSTYLES);
    var roles = normalizeList(source.roles, ROLES);
    var mic = clean(source.mic);
    var note = clean(source.note);
    var company = clean(source.company);

    if (tag && (tag.length < MIN_CONTACT || tag.length > LIMITS.tag)) {
      errors.tag = "Enter an in-game name, T17 ID, or Console Gamertag (2–40 characters), or leave it blank.";
    }
    if (discord && (discord.length < MIN_CONTACT || discord.length > LIMITS.discord)) {
      errors.discord = "Enter a Discord username (2–40 characters), or leave it blank.";
    }
    if (!tag && !discord) {
      errors.tag = "Enter an in-game name, T17 ID, or Console Gamertag, or a Discord username.";
      errors.discord = "Enter a Discord username, or an in-game name, T17 ID, or Console Gamertag.";
    }
    if (!regionById(region)) errors.region = "Choose a region.";
    if (PLATFORMS.indexOf(platform) === -1) errors.platform = "Choose a platform.";
    if (!playstyles.length) errors.playstyles = "Pick at least one playstyle.";
    if (mic && MICS.indexOf(mic) === -1) errors.mic = "Choose Yes or No for mic, or leave it blank.";
    if (note.length < MIN_NOTE || note.length > LIMITS.note) {
      errors.note = "Write a short note, 10–600 characters.";
    }

    return {
      ok: Object.keys(errors).length === 0,
      honeypot: company.length > 0,
      errors: errors,
      value: {
        tag: tag,
        discord: discord,
        region: region,
        platform: platform,
        playstyles: playstyles,
        roles: roles,
        mic: mic,
        note: note
      }
    };
  }

  return {
    REGIONS: REGIONS,
    PLATFORMS: PLATFORMS,
    PLAYSTYLES: PLAYSTYLES,
    ROLES: ROLES,
    MICS: MICS,
    LIMITS: LIMITS,
    MIN_NOTE: MIN_NOTE,
    regionById: regionById,
    validateFreeAgent: validateFreeAgent,
    sample: sample
  };
});
