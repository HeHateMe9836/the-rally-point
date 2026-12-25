/* Shared platoon listing rules for the browser and /api/submit-platoon. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.RALLY_FIELDS = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var REGIONS = [
    { id: "NA", label: "North America", flag: "🇺🇸" },
    { id: "EU", label: "Europe", flag: "🇪🇺" },
    { id: "UK", label: "United Kingdom", flag: "🇬🇧" },
    { id: "OCE", label: "Oceania", flag: "🇦🇺" },
    { id: "ASIA", label: "Asia", flag: "🌏" },
    { id: "SA", label: "South America", flag: "🇧🇷" },
    { id: "GLOBAL", label: "Global", flag: "🌐" }
  ];

  var PLATFORMS = ["PC", "Xbox", "PlayStation", "Crossplay"];

  var PLAYSTYLES = [
    "Competitive",
    "Casual",
    "Milsim",
    "Training/New Player Friendly"
  ];

  var LIMITS = {
    name: 48,
    pitch: 280,
    contact: 37,
    logo: 400,
    members: 10000
  };

  function regionById(id) {
    for (var i = 0; i < REGIONS.length; i++) {
      if (REGIONS[i].id === id) return REGIONS[i];
    }
    return null;
  }

  function clean(value) {
    return String(value == null ? "" : value).replace(/[\u0000-\u001F]/g, "").trim();
  }

  function normalizeDiscordInvite(input) {
    var raw = clean(input);
    if (!raw) return "";
    if (!/^https?:\/\//i.test(raw)) {
      if (/^(www\.)?(discord\.(gg|com)|discordapp\.com)\//i.test(raw)) {
        raw = "https://" + raw.replace(/^(www\.)/i, "");
      }
    }
    var url;
    try {
      url = new URL(raw);
    } catch (error) {
      return "";
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") return "";
    var host = url.hostname.toLowerCase().replace(/^www\./, "");
    var parts = url.pathname.split("/").filter(Boolean);
    var code = "";
    if (host === "discord.gg") {
      code = parts[0] || "";
      if (!/^[A-Za-z0-9-]{2,32}$/.test(code)) return "";
      return "https://discord.gg/" + code;
    }
    if ((host === "discord.com" || host === "discordapp.com") && parts[0] === "invite") {
      code = parts[1] || "";
      if (!/^[A-Za-z0-9-]{2,32}$/.test(code)) return "";
      return "https://discord.com/invite/" + code;
    }
    return "";
  }

  function normalizeLogo(input) {
    var raw = clean(input);
    if (!raw) return "";
    var url;
    try {
      url = new URL(raw);
    } catch (error) {
      return "";
    }
    if (url.protocol !== "https:") return "";
    if (url.username || url.password) return "";
    if (!url.hostname || url.hostname.indexOf(".") === -1) return "";
    if (url.href.length > LIMITS.logo) return "";
    return url.href;
  }

  function displayLogo(input) {
    var raw = String(input == null ? "" : input).trim();
    if (!raw || raw.length > LIMITS.logo) return "";
    if (raw.charAt(0) === "/") {
      if (raw.indexOf("..") !== -1 || raw.indexOf("\\") !== -1 || raw.indexOf("//") !== -1) return "";
      if (!/^\/(?:[A-Za-z0-9._-]+\/)*[A-Za-z0-9._-]+\.(?:png|jpe?g|webp|gif|svg)$/i.test(raw)) return "";
      return raw;
    }
    try {
      var url = new URL(raw);
      if (url.protocol !== "https:") return "";
      if (url.username || url.password) return "";
      return url.href;
    } catch (error) {
      return "";
    }
  }

  function normalizePlaystyles(input) {
    var list = Array.isArray(input) ? input : input ? [input] : [];
    var picked = [];
    list.forEach(function (item) {
      var label = clean(item);
      if (PLAYSTYLES.indexOf(label) !== -1 && picked.indexOf(label) === -1) picked.push(label);
    });
    return picked;
  }

  function sample(overrides) {
    return Object.assign({
      name: "Example Rifles",
      discord: "https://discord.gg/example",
      logo: "",
      region: "NA",
      platform: "PC",
      playstyles: ["Casual"],
      members: 10,
      pitch: "Evening ops for new players.",
      contact: "leader",
      rules: true,
      company: ""
    }, overrides || {});
  }

  function validatePlatoon(input) {
    var source = input && typeof input === "object" ? input : {};
    var errors = {};
    var name = clean(source.name);
    var discord = normalizeDiscordInvite(source.discord);
    var logoRaw = clean(source.logo);
    var logo = normalizeLogo(source.logo);
    var region = clean(source.region);
    var platform = clean(source.platform);
    var playstyles = normalizePlaystyles(source.playstyles);
    var membersRaw = clean(source.members);
    var members = Number(membersRaw);
    var pitch = clean(source.pitch).replace(/\s+/g, " ");
    var contact = clean(source.contact);
    var rules = source.rules === true || source.rules === "true" || source.rules === "on";
    var company = clean(source.company);

    if (name.length < 2 || name.length > LIMITS.name) errors.name = "Enter the platoon name (2–48 characters).";
    if (!discord) errors.discord = "Use a discord.gg or discord.com/invite link.";
    if (logoRaw && !logo) errors.logo = "Logo must be an https link, or leave it blank.";
    if (!regionById(region)) errors.region = "Choose a region.";
    if (PLATFORMS.indexOf(platform) === -1) errors.platform = "Choose a platform.";
    if (!playstyles.length) errors.playstyles = "Pick at least one playstyle.";
    if (!/^\d+$/.test(membersRaw) || !Number.isInteger(members) || members < 1 || members > LIMITS.members) {
      errors.members = "Enter an approximate member count from 1 to 10000.";
    }
    if (!pitch || pitch.length > LIMITS.pitch) errors.pitch = "Enter a short pitch, up to 280 characters.";
    if (!/^[A-Za-z0-9._]{2,32}(#\d{4})?$/.test(contact)) {
      errors.contact = "Enter your Discord username, like HeHateMe or name#0000.";
    }
    if (!rules) errors.rules = "Agree to the community rules to send a listing.";

    return {
      ok: Object.keys(errors).length === 0,
      honeypot: company.length > 0,
      errors: errors,
      value: {
        name: name,
        discord: discord,
        logo: logo,
        region: region,
        platform: platform,
        playstyles: playstyles,
        members: members,
        pitch: pitch,
        contact: contact,
        rules: rules
      }
    };
  }

  function fieldError(id, value) {
    var draft = {};
    draft[id] = value;
    return validatePlatoon(sample(draft)).errors[id] || "";
  }

  return {
    REGIONS: REGIONS,
    PLATFORMS: PLATFORMS,
    PLAYSTYLES: PLAYSTYLES,
    LIMITS: LIMITS,
    regionById: regionById,
    normalizeDiscordInvite: normalizeDiscordInvite,
    displayLogo: displayLogo,
    validatePlatoon: validatePlatoon,
    fieldError: fieldError
  };
});
