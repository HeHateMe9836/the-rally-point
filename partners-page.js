/* Partner logo wall and the Become a Partner form. */
(function () {
  var fields = window.RALLY_PARTNER_FIELDS;

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function safeHttps(value) {
    try {
      var url = new URL(value);
      if (url.protocol !== "https:") return "";
      return url.href;
    } catch (error) {
      return "";
    }
  }

  function renderWall() {
    var root = document.getElementById("partner-wall");
    if (!root) return;
    var partners = Array.isArray(window.RALLY_PARTNERS) ? window.RALLY_PARTNERS : [];
    root.replaceChildren();
    var usable = partners.filter(function (partner) {
      return partner && String(partner.name || "").trim();
    });
    if (!usable.length) {
      var empty = el("div", "empty-state");
      var link = el("a", "btn", "Become a Partner");
      link.href = "#become-a-partner";
      empty.append(
        el("h3", null, "The wall is open"),
        el("p", null, "Partner logos show up here after a placement is confirmed. The first spot is waiting."),
        link
      );
      root.append(empty);
      return;
    }
    var wall = el("ul", "logo-wall");
    usable.forEach(function (partner) {
      var item = el("li");
      var logo = safeHttps(partner.logo);
      var site = safeHttps(partner.url) || (function () {
        try {
          var url = new URL(partner.url);
          if (url.protocol === "http:" || url.protocol === "https:") return url.href;
        } catch (error) {
          return "";
        }
        return "";
      })();
      var frame = el("div", "logo-frame");
      if (logo) {
        var img = document.createElement("img");
        img.src = logo;
        img.alt = String(partner.name);
        img.loading = "lazy";
        img.addEventListener("error", function () {
          img.replaceWith(el("span", "logo-fallback", String(partner.name)));
        });
        frame.append(img);
      } else {
        frame.append(el("span", "logo-fallback", String(partner.name)));
      }
      if (site) {
        var link = document.createElement("a");
        link.href = site;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.setAttribute("data-partner-link", "");
        link.append(frame);
        item.append(link);
      } else {
        item.append(frame);
      }
      if (partner.founding === true) item.append(el("p", "founding-badge", "Founding Partner"));
      item.append(el("p", null, String(partner.name)));
      wall.append(item);
    });
    root.append(wall);
  }

  function initForm() {
    var form = document.getElementById("partner-form");
    if (!form || !fields) return;
    var optionsBox = document.getElementById("partner-options");
    var budget = form.querySelector("[name=budget]");
    var message = form.querySelector("[name=message]");
    var counter = document.getElementById("message-count");
    var banner = document.getElementById("partner-banner");
    var success = document.getElementById("partner-success");
    var submit = form.querySelector("[type=submit]");

    if (optionsBox && optionsBox.tagName === "SELECT") {
      if (optionsBox.options.length <= 1) {
        var blank = document.createElement("option");
        blank.value = "";
        blank.textContent = "Choose a placement";
        optionsBox.append(blank);
        fields.OPTIONS.forEach(function (option) {
          var node = document.createElement("option");
          node.value = option.id;
          node.textContent = option.label;
          if (option.id === "founding") node.selected = true;
          optionsBox.append(node);
        });
      }
    } else if (optionsBox && !optionsBox.querySelector("input")) {
      fields.OPTIONS.forEach(function (option) {
        var label = document.createElement("label");
        var input = document.createElement("input");
        input.type = "checkbox";
        input.name = "options";
        input.value = option.id;
        if (option.id === "founding") input.checked = true;
        label.append(input, document.createTextNode(" " + option.label));
        optionsBox.append(label);
      });
    }
    fields.BUDGETS.forEach(function (range) {
      var option = document.createElement("option");
      option.value = range;
      option.textContent = range;
      budget.append(option);
    });

    function updateCount() {
      counter.textContent = String(message.value.length) + " / 1000";
    }
    message.addEventListener("input", updateCount);
    updateCount();

    function showBanner(text) {
      banner.hidden = false;
      banner.textContent = text;
    }

    function payload() {
      var data = new FormData(form);
      return {
        brand: data.get("brand"),
        website: data.get("website"),
        contactName: data.get("contactName"),
        contact: data.get("contact"),
        options: data.getAll("options"),
        budget: data.get("budget"),
        message: data.get("message"),
        phone: data.get("phone")
      };
    }

    try {
      var raw = sessionStorage.getItem("rally-partner-draft");
      if (raw) {
        var draft = JSON.parse(raw);
        ["brand", "website", "contactName", "contact", "budget", "message"].forEach(function (key) {
          if (draft[key] != null && form.elements[key]) form.elements[key].value = draft[key];
        });
        var selected = Array.isArray(draft.options) ? draft.options : [];
        if (optionsBox && optionsBox.tagName === "SELECT") {
          var preferred = selected.indexOf("founding") !== -1 ? "founding" : (selected[0] || "");
          if (preferred) optionsBox.value = preferred;
        } else {
          form.querySelectorAll("[name=options]").forEach(function (box) {
            box.checked = selected.indexOf(box.value) !== -1;
          });
        }
        updateCount();
      }
    } catch (error) {}

    if (location.hash === "#founding-partner" && optionsBox) {
      if (optionsBox.tagName === "SELECT") optionsBox.value = "founding";
      else {
        var foundingBox = form.querySelector("[name=options][value=founding]");
        if (foundingBox) foundingBox.checked = true;
      }
    }

    window.RALLY_STATUS("/api/submit-partner").then(function (result) {
      if (result.status === 503) {
        showBanner(result.data.message || "Sign-ups open soon, check back.");
        submit.disabled = true;
      }
    }).catch(function () {});

    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      banner.hidden = true;
      form.querySelectorAll(".field-error").forEach(function (node) { node.textContent = ""; });
      var body = payload();
      var local = fields.validatePartner(body);
      if (local.honeypot) {
        form.hidden = true;
        success.hidden = false;
        success.focus();
        return;
      }
      if (!local.ok) {
        Object.keys(local.errors).forEach(function (key) {
          var slot = form.querySelector('[data-error="' + key + '"]');
          if (slot) slot.textContent = local.errors[key];
        });
        showBanner("Check the highlighted fields.");
        return;
      }
      submit.disabled = true;
      submit.textContent = "Sending…";
      try {
        var result = await window.RALLY_POST("/api/submit-partner", body);
        if (result.status === 200 && result.data.ok) {
          sessionStorage.removeItem("rally-partner-draft");
          var copy = success.querySelector("[data-success-copy]");
          if (copy && result.data.message) copy.textContent = result.data.message;
          if (typeof window.va === "function") {
            window.va("event", { name: "partner inquiry submitted" });
          }
          form.hidden = true;
          success.hidden = false;
          success.focus();
          return;
        }
        if (result.data.fields) {
          Object.keys(result.data.fields).forEach(function (key) {
            var slot = form.querySelector('[data-error="' + key + '"]');
            if (slot) slot.textContent = result.data.fields[key];
          });
        }
        showBanner(result.data.message || "Check the highlighted fields.");
      } catch (error) {
        showBanner("Couldn't reach the partnership desk. Check your connection and try again.");
      }
      submit.disabled = false;
      submit.textContent = "Send partnership note";
    });
  }

  function init() {
    renderWall();
    initForm();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
