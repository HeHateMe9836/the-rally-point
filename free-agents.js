/* Free Agent form. Posts to /api/submit-free-agent. */
(function () {
  var fields = window.RALLY_FREE_AGENT_FIELDS;
  var form = document.getElementById("free-agent-form");
  if (!form || !fields) return;

  var note = form.querySelector("[name=note]");
  var counter = document.getElementById("note-count");
  var banner = document.getElementById("free-agent-banner");
  var submit = form.querySelector("[type=submit]");
  var successText = "Thanks. Recruiters in The Rally Point Discord can see this post.";

  function updateCount() {
    if (!counter || !note) return;
    counter.textContent = String(note.value.length) + " / " + fields.LIMITS.note;
  }
  if (note) note.addEventListener("input", updateCount);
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

  function revealProblem() {
    var first = form.querySelector("[aria-invalid='true']");
    banner.focus();
    if (banner.scrollIntoView) banner.scrollIntoView({ block: "center" });
    else if (first && first.scrollIntoView) first.scrollIntoView({ block: "center" });
  }

  function payload() {
    var data = new FormData(form);
    return {
      tag: data.get("tag"),
      discord: data.get("discord"),
      region: data.get("region"),
      platform: data.get("platform"),
      playstyles: data.getAll("playstyles"),
      roles: data.getAll("roles"),
      mic: data.get("mic"),
      note: data.get("note"),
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
    window.RALLY_STATUS("/api/submit-free-agent").then(function (result) {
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
    var local = fields.validateFreeAgent(body);
    if (local.honeypot) {
      markSuccess(successText);
      return;
    }
    if (!local.ok) {
      applyErrors(local.errors);
      showBanner("Check the highlighted fields.", false);
      revealProblem();
      return;
    }
    if (!window.RALLY_POST) {
      showBanner("Couldn't reach the Free Agent desk. Check your connection and try again.", false);
      revealProblem();
      return;
    }
    submit.disabled = true;
    var previous = submit.textContent;
    submit.textContent = "Sending…";
    try {
      var result = await window.RALLY_POST("/api/submit-free-agent", body);
      if (result.status === 200 && result.data.ok) {
        if (typeof window.va === "function") {
          window.va("event", { name: "free agent submitted" });
        }
        markSuccess(result.data.message);
        submit.disabled = false;
        submit.textContent = previous;
        return;
      }
      if (result.data.fields) applyErrors(result.data.fields);
      showBanner(result.data.message || "Check the highlighted fields.", false);
      revealProblem();
    } catch (error) {
      showBanner("Couldn't reach the Free Agent desk. Check your connection and try again.", false);
      revealProblem();
    }
    submit.disabled = false;
    submit.textContent = previous;
  });
})();
