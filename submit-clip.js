/* Submit a Clip form. Posts to /api/submit-clip. */
(function () {
  var fields = window.RALLY_CLIP_FIELDS;
  var form = document.getElementById("clip-form");
  if (!form || !fields) return;

  var category = form.querySelector("[name=category]");
  var notes = form.querySelector("[name=notes]");
  var counter = document.getElementById("clip-notes-count");
  var banner = document.getElementById("clip-banner");
  var submit = form.querySelector("[type=submit]");

  fields.CATEGORIES.forEach(function (label) {
    var option = document.createElement("option");
    option.value = label;
    option.textContent = label;
    category.append(option);
  });
  if (category.options.length) category.options[0].selected = true;

  function updateCount() {
    if (!counter || !notes) return;
    counter.textContent = String(notes.value.length) + " / " + fields.LIMITS.notes;
  }
  if (notes) notes.addEventListener("input", updateCount);
  updateCount();

  function showBanner(message, isSuccess) {
    banner.hidden = false;
    banner.textContent = message;
    banner.classList.toggle("is-success", !!isSuccess);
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
    Object.keys(errors || {}).forEach(function (key) {
      var slot = form.querySelector('[data-error="' + key + '"]');
      if (slot) slot.textContent = errors[key];
      var field = form.querySelector("[name='" + key + "']");
      if (field) field.setAttribute("aria-invalid", "true");
    });
  }

  function payload() {
    var data = new FormData(form);
    return {
      gamerTag: data.get("gamerTag"),
      youtubeUrl: data.get("youtubeUrl"),
      title: data.get("title"),
      platoon: data.get("platoon"),
      category: data.get("category"),
      notes: data.get("notes"),
      company: data.get("company")
    };
  }

  function markSuccess(message) {
    form.reset();
    if (category.options.length) category.options[0].selected = true;
    updateCount();
    clearErrors();
    showBanner(message || "Thanks. HeHateMe will review this clip.", true);
    banner.focus();
  }

  if (window.RALLY_STATUS) {
    window.RALLY_STATUS("/api/submit-clip").then(function (result) {
      if (result.status === 503) {
        showBanner(result.data.message || "Sign-ups open soon, check back.", false);
        submit.disabled = true;
      }
    }).catch(function () {});
  }

  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    clearErrors();
    banner.hidden = true;
    banner.classList.remove("is-success");
    var body = payload();
    var local = fields.validateClip(body);
    if (local.honeypot) {
      markSuccess("Thanks. HeHateMe will review this clip. Once it's approved, it shows on your player profile, your platoon's HQ, and the Videos page.");
      return;
    }
    if (!local.ok) {
      applyErrors(local.errors);
      showBanner("Check the highlighted fields.", false);
      return;
    }
    if (!window.RALLY_POST) {
      showBanner("Couldn't reach the clip desk. Check your connection and try again.", false);
      return;
    }
    submit.disabled = true;
    var previous = submit.textContent;
    submit.textContent = "Sending…";
    try {
      var result = await window.RALLY_POST("/api/submit-clip", body);
      if (result.status === 200 && result.data.ok) {
        if (typeof window.va === "function") {
          window.va("event", { name: "clip submitted" });
        }
        markSuccess(result.data.message);
        submit.disabled = false;
        submit.textContent = previous;
        return;
      }
      if (result.data.fields) applyErrors(result.data.fields);
      showBanner(result.data.message || "Check the highlighted fields.", false);
    } catch (error) {
      showBanner("Couldn't reach the clip desk. Check your connection and try again.", false);
    }
    submit.disabled = false;
    submit.textContent = previous;
  });
})();
