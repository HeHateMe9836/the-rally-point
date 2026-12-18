/* Suggestions form. Posts to /api/submit-suggestion. */
(function () {
  var fields = window.RALLY_SUGGESTION_FIELDS;
  var form = document.getElementById("suggestion-form");
  if (!form || !fields) return;

  var suggestion = form.querySelector("[name=suggestion]");
  var counter = document.getElementById("suggestion-count");
  var banner = document.getElementById("suggestion-banner");
  var submit = form.querySelector("[type=submit]");
  var successText = "Thanks. HeHateMe will read this suggestion.";

  function updateCount() {
    if (!counter || !suggestion) return;
    counter.textContent = String(suggestion.value.length) + " / " + fields.LIMITS.suggestion;
  }
  if (suggestion) suggestion.addEventListener("input", updateCount);
  updateCount();

  function showBanner(message, isSuccess) {
    banner.hidden = false;
    banner.textContent = message;
    banner.classList.toggle("is-success", !!isSuccess);
    banner.classList.toggle("is-error", !isSuccess);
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
      category: data.get("category"),
      suggestion: data.get("suggestion"),
      area: data.get("area"),
      discord: data.get("discord"),
      company: data.get("company")
    };
  }

  function markSuccess(message) {
    form.reset();
    updateCount();
    clearErrors();
    showBanner(message || successText, true);
    banner.focus();
  }

  if (window.RALLY_STATUS) {
    window.RALLY_STATUS("/api/submit-suggestion").then(function (result) {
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
    banner.classList.remove("is-success", "is-error");
    var body = payload();
    var local = fields.validateSuggestion(body);
    if (local.honeypot) {
      markSuccess(successText);
      return;
    }
    if (!local.ok) {
      applyErrors(local.errors);
      showBanner("Check the highlighted fields.", false);
      return;
    }
    if (!window.RALLY_POST) {
      showBanner("Couldn't reach the suggestion desk. Check your connection and try again.", false);
      return;
    }
    submit.disabled = true;
    var previous = submit.textContent;
    submit.textContent = "Sending…";
    try {
      var result = await window.RALLY_POST("/api/submit-suggestion", body);
      if (result.status === 200 && result.data.ok) {
        if (typeof window.va === "function") {
          window.va("event", { name: "suggestion submitted" });
        }
        markSuccess(result.data.message);
        submit.disabled = false;
        submit.textContent = previous;
        return;
      }
      if (result.data.fields) applyErrors(result.data.fields);
      showBanner(result.data.message || "Check the highlighted fields.", false);
    } catch (error) {
      showBanner("Couldn't reach the suggestion desk. Check your connection and try again.", false);
    }
    submit.disabled = false;
    submit.textContent = previous;
  });
})();
