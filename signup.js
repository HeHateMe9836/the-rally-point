/* Platoon sign-up form. Posts to /api/submit-platoon. */
(function () {
  var fields = window.RALLY_FIELDS;
  var form = document.getElementById("platoon-form");
  if (!form || !fields) return;

  var regionSelect = form.querySelector("[name=region]");
  var platformSelect = form.querySelector("[name=platform]");
  var styleBox = document.getElementById("playstyle-options");
  var pitch = form.querySelector("[name=pitch]");
  var counter = document.getElementById("pitch-count");
  var banner = document.getElementById("form-banner");
  var success = document.getElementById("signup-success");
  var submit = form.querySelector("[type=submit]");

  fields.REGIONS.forEach(function (region) {
    var option = document.createElement("option");
    option.value = region.id;
    option.textContent = region.flag + " " + region.label;
    regionSelect.append(option);
  });
  fields.PLATFORMS.forEach(function (platform) {
    var option = document.createElement("option");
    option.value = platform;
    option.textContent = platform;
    platformSelect.append(option);
  });
  fields.PLAYSTYLES.forEach(function (style) {
    var label = document.createElement("label");
    var input = document.createElement("input");
    input.type = "checkbox";
    input.name = "playstyles";
    input.value = style;
    label.append(input, document.createTextNode(style));
    styleBox.append(label);
  });

  function updateCount() {
    counter.textContent = String(pitch.value.length) + " / " + fields.LIMITS.pitch;
  }
  pitch.addEventListener("input", updateCount);
  updateCount();

  function showBanner(message) {
    banner.hidden = false;
    banner.textContent = message;
  }

  function clearErrors() {
    form.querySelectorAll(".field-error").forEach(function (node) {
      node.textContent = "";
    });
    form.querySelectorAll("[aria-invalid]").forEach(function (node) {
      node.removeAttribute("aria-invalid");
    });
  }

  function applyErrors(errors) {
    Object.keys(errors).forEach(function (key) {
      var slot = form.querySelector('[data-error="' + key + '"]');
      if (slot) slot.textContent = errors[key];
      var field = form.querySelector("[name='" + key + "']");
      if (field) field.setAttribute("aria-invalid", "true");
    });
  }

  function payload() {
    var data = new FormData(form);
    return {
      name: data.get("name"),
      discord: data.get("discord"),
      logo: data.get("logo"),
      region: data.get("region"),
      platform: data.get("platform"),
      playstyles: data.getAll("playstyles"),
      members: data.get("members"),
      pitch: data.get("pitch"),
      contact: data.get("contact"),
      rules: data.get("rules") === "on",
      company: data.get("company")
    };
  }

  function applyDraft() {
    var raw = sessionStorage.getItem("rally-platoon-draft");
    if (!raw) return;
    var draft;
    try {
      draft = JSON.parse(raw);
    } catch (error) {
      return;
    }
    ["name", "discord", "logo", "region", "platform", "members", "pitch", "contact"].forEach(function (key) {
      if (draft[key] != null && form.elements[key]) form.elements[key].value = draft[key];
    });
    var selected = Array.isArray(draft.playstyles) ? draft.playstyles : [];
    form.querySelectorAll("[name=playstyles]").forEach(function (box) {
      box.checked = selected.indexOf(box.value) !== -1;
    });
    if (draft.rules) form.elements.rules.checked = true;
    updateCount();
  }

  applyDraft();
  var rulesLink = form.querySelector(".check-line a");
  if (rulesLink) rulesLink.addEventListener("click", function (event) { event.stopPropagation(); });

  window.RALLY_STATUS("/api/submit-platoon").then(function (result) {
    if (result.status === 503) {
      showBanner(result.data.message || "Sign-ups open soon, check back.");
      submit.disabled = true;
    }
  }).catch(function () {});

  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    clearErrors();
    banner.hidden = true;
    var body = payload();
    var local = fields.validatePlatoon(body);
    if (local.honeypot) {
      form.hidden = true;
      success.hidden = false;
      success.focus();
      return;
    }
    if (!local.ok) {
      applyErrors(local.errors);
      showBanner("Check the highlighted fields.");
      return;
    }
    submit.disabled = true;
    submit.textContent = "Sending…";
    try {
      var result = await window.RALLY_POST("/api/submit-platoon", body);
      if (result.status === 200 && result.data.ok) {
        sessionStorage.removeItem("rally-platoon-draft");
        var message = success.querySelector("[data-success-copy]");
        if (message && result.data.message) message.textContent = result.data.message;
        if (typeof window.va === "function") {
          window.va("event", { name: "platoon signup submitted" });
        }
        form.hidden = true;
        success.hidden = false;
        success.focus();
        return;
      }
      if (result.data.fields) applyErrors(result.data.fields);
      showBanner(result.data.message || "Check the highlighted fields.");
    } catch (error) {
      showBanner("Couldn't reach the sign-up desk. Check your connection and try again.");
    }
    submit.disabled = false;
    submit.textContent = "Submit listing";
  });
})();
