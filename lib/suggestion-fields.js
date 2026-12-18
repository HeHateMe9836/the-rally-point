/* Shared suggestion rules for the browser and /api/submit-suggestion. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.RALLY_SUGGESTION_FIELDS = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var CATEGORIES = [
    "Feature idea",
    "Platoon directory improvement",
    "New HLL guide request",
    "Bug report",
    "Other"
  ];

  var LIMITS = {
    suggestion: 1500,
    area: 80,
    discord: 40
  };

  var MIN_SUGGESTION = 10;

  function clean(value) {
    return String(value == null ? "" : value).replace(/[\u0000-\u001F]/g, " ").replace(/\s+/g, " ").trim();
  }

  function sample(overrides) {
    return Object.assign({
      category: "Feature idea",
      suggestion: "Add a filter for tank crews on the platoon directory.",
      area: "Platoon directory",
      discord: "",
      company: ""
    }, overrides || {});
  }

  function validateSuggestion(input) {
    var source = input && typeof input === "object" ? input : {};
    var errors = {};
    var category = clean(source.category);
    var suggestion = clean(source.suggestion);
    var area = clean(source.area);
    var discord = clean(source.discord);
    var company = clean(source.company);

    if (CATEGORIES.indexOf(category) === -1) errors.category = "Choose a category.";
    if (suggestion.length < MIN_SUGGESTION || suggestion.length > LIMITS.suggestion) {
      errors.suggestion = "Write a suggestion, 10–1500 characters.";
    }
    if (area.length > LIMITS.area) errors.area = "Keep the page or area under 80 characters.";
    if (discord && (discord.length < 2 || discord.length > LIMITS.discord)) {
      errors.discord = "Enter a Discord username (2–40 characters), or leave it blank.";
    }

    return {
      ok: Object.keys(errors).length === 0,
      honeypot: company.length > 0,
      errors: errors,
      value: {
        category: category,
        suggestion: suggestion,
        area: area,
        discord: discord
      }
    };
  }

  return {
    CATEGORIES: CATEGORIES,
    LIMITS: LIMITS,
    MIN_SUGGESTION: MIN_SUGGESTION,
    validateSuggestion: validateSuggestion,
    sample: sample
  };
});
