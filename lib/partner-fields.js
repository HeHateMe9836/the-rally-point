/* Shared partner inquiry rules for the browser and /api/submit-partner. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.RALLY_PARTNER_FIELDS = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var OPTIONS = [
    { id: "founding", label: "Founding Partner" },
    { id: "banner", label: "Homepage banner" },
    { id: "featured", label: "Featured Platoon of the Week, presented by your brand" },
    { id: "videos", label: "Sponsor shout-out on the Videos page" },
    { id: "wall", label: "Partner logo wall" },
    { id: "meatshield", label: "Meat Shield leaderboard, presented by your brand (coming soon)" },
    { id: "discord", label: "Discord announcement shout-out" }
  ];

  var BUDGETS = [
    "Under $50/mo",
    "$50–150/mo",
    "$150–500/mo",
    "$500+/mo",
    "Not sure"
  ];

  function clean(value) {
    return String(value == null ? "" : value).replace(/[\u0000-\u001F]/g, "").trim();
  }

  function optionById(id) {
    for (var i = 0; i < OPTIONS.length; i++) {
      if (OPTIONS[i].id === id) return OPTIONS[i];
    }
    return null;
  }

  function normalizeWebsite(input) {
    var raw = clean(input);
    if (!raw) return "";
    if (!/^https?:\/\//i.test(raw)) raw = "https://" + raw;
    var url;
    try {
      url = new URL(raw);
    } catch (error) {
      return "";
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") return "";
    if (url.username || url.password) return "";
    if (!url.hostname || url.hostname.indexOf(".") === -1) return "";
    if (url.href.length > 300) return "";
    return url.href;
  }

  function isEmail(value) {
    return /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(value) && value.length <= 120;
  }

  function isDiscordContact(value) {
    if (/^[A-Za-z0-9._]{2,32}(#\d{4})?$/.test(value)) return true;
    var raw = value;
    if (!/^https?:\/\//i.test(raw) && /^(www\.)?(discord\.(gg|com)|discordapp\.com)\//i.test(raw)) {
      raw = "https://" + raw.replace(/^(www\.)/i, "");
    }
    try {
      var url = new URL(raw);
      var host = url.hostname.toLowerCase().replace(/^www\./, "");
      var parts = url.pathname.split("/").filter(Boolean);
      if (host === "discord.gg" && /^[A-Za-z0-9-]{2,32}$/.test(parts[0] || "")) return true;
      if ((host === "discord.com" || host === "discordapp.com") && parts[0] === "invite" && /^[A-Za-z0-9-]{2,32}$/.test(parts[1] || "")) return true;
    } catch (error) {
      return false;
    }
    return false;
  }

  function normalizeOptions(input) {
    var list = Array.isArray(input) ? input : input ? [input] : [];
    var picked = [];
    list.forEach(function (item) {
      var id = clean(item);
      if (optionById(id) && picked.indexOf(id) === -1) picked.push(id);
    });
    return picked;
  }

  function sample(overrides) {
    return Object.assign({
      brand: "Example Outfitters",
      website: "https://example.com",
      contactName: "Alex Stone",
      contact: "alex@example.com",
      options: ["wall"],
      budget: "Not sure",
      message: "We would like a quiet placement on the hub.",
      phone: ""
    }, overrides || {});
  }

  function validatePartner(input) {
    var source = input && typeof input === "object" ? input : {};
    var errors = {};
    var brand = clean(source.brand);
    var websiteRaw = clean(source.website);
    var website = normalizeWebsite(source.website);
    var contactName = clean(source.contactName);
    var contact = clean(source.contact);
    var options = normalizeOptions(source.options);
    var budget = clean(source.budget);
    var message = clean(source.message).replace(/\s+/g, " ");
    var phone = clean(source.phone);

    if (brand.length < 2 || brand.length > 80) errors.brand = "Enter the brand or company name.";
    if (!websiteRaw || !website) errors.website = "Enter a website, like https://example.com.";
    if (contactName.length < 2 || contactName.length > 80) errors.contactName = "Enter a contact name.";
    if (!isEmail(contact) && !isDiscordContact(contact)) {
      errors.contact = "Enter an email address or Discord username.";
    }
    if (!options.length) errors.options = "Pick at least one sponsorship option.";
    if (BUDGETS.indexOf(budget) === -1) errors.budget = "Choose a budget range.";
    if (!message || message.length > 1000) errors.message = "Add a message, up to 1000 characters.";

    return {
      ok: Object.keys(errors).length === 0,
      honeypot: phone.length > 0,
      errors: errors,
      value: {
        brand: brand,
        website: website,
        contactName: contactName,
        contact: contact,
        options: options,
        budget: budget,
        message: message
      }
    };
  }

  function fieldError(id, value) {
    var draft = {};
    draft[id] = value;
    return validatePartner(sample(draft)).errors[id] || "";
  }

  function optionLabels(ids) {
    return ids.map(function (id) {
      var option = optionById(id);
      return option ? option.label : id;
    });
  }

  return {
    OPTIONS: OPTIONS,
    BUDGETS: BUDGETS,
    optionById: optionById,
    optionLabels: optionLabels,
    validatePartner: validatePartner,
    fieldError: fieldError
  };
});
