/* Rally Bot: a small rule-based helper. No AI API. */
(function () {
  var platoonFields = window.RALLY_FIELDS;
  var partnerFields = window.RALLY_PARTNER_FIELDS;
  if (!platoonFields || !partnerFields || document.getElementById("rally-bot")) return;
  if (sessionStorage.getItem("rally-bot-hidden") === "1") return;

  var script = document.currentScript;
  var topic = script && script.getAttribute("data-rally-topic") === "partner" ? "partner" : "platoon";
  var launcherLabel = topic === "partner" ? "Need help with a partnership?" : "Need help listing your platoon?";

  var root = document.createElement("div");
  root.id = "rally-bot";
  root.className = "rally-bot";
  root.innerHTML = ''
    + '<button type="button" class="rally-launcher" aria-expanded="false" aria-controls="rally-panel" aria-label="' + launcherLabel + '" title="' + launcherLabel + '">'
    + '<svg class="rally-launcher-icon" viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" focusable="false">'
    + '<path d="M12 3.15v3.15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>'
    + '<circle cx="12" cy="2.45" r="1.05" fill="currentColor"/>'
    + '<rect x="3.15" y="6.5" width="17.7" height="12.3" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.7"/>'
    + '<path d="M8 12.65h.01M12 12.65h.01M16 12.65h.01" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>'
    + '</svg>'
    + '<span class="rally-launcher-text">' + launcherLabel + '</span>'
    + '</button>'
    + '<section id="rally-panel" class="rally-panel" role="dialog" aria-modal="false" aria-labelledby="rally-title" hidden>'
    + '  <div class="rally-head"><h2 id="rally-title">Rally Bot</h2><button type="button" class="rally-close">Close</button></div>'
    + '  <div class="rally-log" aria-live="polite"></div>'
    + '  <form class="rally-composer">'
    + '    <div class="hp" aria-hidden="true"><label>Company<input name="company" tabindex="-1" autocomplete="off"></label><label>Phone<input name="phone" tabindex="-1" autocomplete="off"></label></div>'
    + '    <div class="rally-replies"></div>'
    + '    <div class="rally-input" hidden><label class="sr-only" for="rally-answer">Your answer</label><input id="rally-answer" name="answer" maxlength="1000" autocomplete="off"><button type="submit">Next</button></div>'
    + '  </form>'
    + '  <button type="button" class="rally-dismiss">Hide helper</button>'
    + '</section>';
  document.body.append(root);

  var launcher = root.querySelector(".rally-launcher");
  var panel = root.querySelector(".rally-panel");
  var log = root.querySelector(".rally-log");
  var replies = root.querySelector(".rally-replies");
  var composer = root.querySelector(".rally-composer");
  var inputWrap = root.querySelector(".rally-input");
  var answer = root.querySelector("#rally-answer");
  var closeBtn = root.querySelector(".rally-close");
  var started = false;
  var flow = null;
  var stepIndex = 0;
  var draft = {};

  var faqs = {
    free: "Yes, always. Browsing platoons, listing yours, and earning badges are all free. The Rally Point does not charge players or platoons.",
    timing: "The Rally Point team reviews each listing before it goes up. You get a confirmation when the request is sent, and clean platoons usually go live right after review.",
    need: "You need a platoon name, a Discord invite, region, platform, at least one playstyle, an approximate member count, a short pitch (280 characters), and your Discord username. A logo URL is optional, and you agree to the rules.",
    invite: "In Discord, open your server and choose Invite People. Edit the invite and set Expire after to Never, and Max number of uses to No limit. Copy the link. It should look like https://discord.gg/yourcode. An invite that expires will break the Join button.",
    badge: "Once you are listed, add the Listed on The Rally Point badge to your Discord or site. Copy the markdown or HTML on the About page. It links back to https://www.hllrallypoint.com. The same snippets appear after you submit a listing.",
    advertise: "Send a partnership note from the Partners page, or I can walk you through it here. HeHateMe reviews every inquiry and follows up with rates. There is no checkout on the site.",
    offer: "Founding Partner is the starter package for small gaming brands, server hosts, merch makers, and community supporters. It includes a Partner Wall badge and logo, a Featured Platoon presented-by line while that sponsorship is active, a Videos page shout-out, one Discord announcement, and direct onboarding with HeHateMe. Other labeled placements include a homepage banner. Contact us for rates. Players and platoons are never charged.",
    audience: "Hell Let Loose players looking for a platoon, platoon leaders recruiting on Discord, and a growing free community hub.",
    intrusive: "Placements stay out of the way. They are labeled as partners, the site does not use pop-ups, and players are never paywalled. The platoon directory stays free."
  };

  var platoonSteps = [
    { id: "name", ask: "What is the platoon name?", type: "text" },
    { id: "discord", ask: "Paste a Discord invite. discord.gg or discord.com/invite.", type: "text" },
    { id: "logo", ask: "Logo image URL? It needs to start with https.", type: "text", skip: "Skip logo" },
    { id: "region", ask: "Which region do you play in?", type: "choice", choices: function () {
      return platoonFields.REGIONS.map(function (region) { return { value: region.id, label: region.flag + " " + region.label }; });
    } },
    { id: "platform", ask: "Which platform?", type: "choice", choices: function () {
      return platoonFields.PLATFORMS.map(function (platform) { return { value: platform, label: platform }; });
    } },
    { id: "playstyles", ask: "Pick every playstyle that fits, then tap Done.", type: "multi", choices: function () {
      return platoonFields.PLAYSTYLES.map(function (style) { return { value: style, label: style }; });
    } },
    { id: "members", ask: "About how many members?", type: "text" },
    { id: "pitch", ask: "Short pitch, up to 280 characters.", type: "text" },
    { id: "contact", ask: "Your Discord username, so HeHateMe can reach you.", type: "text" },
    { id: "rules", ask: "Listings follow the community rules.", type: "rules" },
    { id: "review", ask: "Send this listing to HeHateMe?", type: "review" }
  ];

  var partnerSteps = [
    { id: "brand", ask: "What is the brand or company name?", type: "text" },
    { id: "website", ask: "What is the website?", type: "text" },
    { id: "contactName", ask: "Who should HeHateMe reply to?", type: "text" },
    { id: "contact", ask: "What is the contact email or Discord username?", type: "text" },
    { id: "options", ask: "Which placements interest you? Pick any, then tap Done.", type: "multi", choices: function () {
      return partnerFields.OPTIONS.map(function (option) { return { value: option.id, label: option.label }; });
    } },
    { id: "budget", ask: "What budget range should we plan around? This is not a price list. HeHateMe confirms rates.", type: "choice", choices: function () {
      return partnerFields.BUDGETS.map(function (budget) { return { value: budget, label: budget }; });
    } },
    { id: "message", ask: "Anything else HeHateMe should know?", type: "text" },
    { id: "review", ask: "Send this partnership note?", type: "review" }
  ];

  function say(text, who) {
    var line = document.createElement("p");
    line.className = "rally-msg " + (who || "bot");
    line.textContent = text;
    log.append(line);
    while (log.children.length > 40) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
  }

  function clearReplies() {
    replies.replaceChildren();
    inputWrap.hidden = true;
    answer.value = "";
  }

  function addButton(label, onClick, pressed) {
    var button = document.createElement("button");
    button.type = "button";
    button.className = "rally-chip";
    button.textContent = label;
    if (pressed != null) button.setAttribute("aria-pressed", pressed ? "true" : "false");
    button.addEventListener("click", onClick);
    replies.append(button);
    return button;
  }

  function addLabel(text) {
    var note = document.createElement("p");
    note.className = "rally-group";
    note.textContent = text;
    replies.append(note);
  }

  function menu() {
    flow = null;
    draft = {};
    clearReplies();
    var groups = [
      { title: "Platoons", items: [
        ["Is it free?", "free"],
        ["How long until it shows?", "timing"],
        ["What do I need?", "need"],
        ["Invite link that doesn't expire", "invite"],
        ["How do I get the badge?", "badge"],
        ["List my platoon", "list"]
      ] },
      { title: "Partners", items: [
        ["Become a partner", "partner"],
        ["How do I advertise?", "advertise"],
        ["What do you offer?", "offer"],
        ["Who is your audience?", "audience"],
        ["Is it intrusive?", "intrusive"]
      ] }
    ];
    if (topic === "partner") groups.reverse();
    groups.forEach(function (group) {
      addLabel(group.title);
      group.items.forEach(function (item) {
        addButton(item[0], function () { choose(item[1]); });
      });
    });
  }

  function choose(id) {
    if (id === "list") return startFlow("platoon");
    if (id === "partner") return startFlow("partner");
    say(id === "free" || id === "timing" || id === "need" || id === "invite" || id === "badge" || id === "advertise" || id === "offer" || id === "audience" || id === "intrusive" ? repliesQuery(id) : "", "user");
    say(faqs[id], "bot");
    clearReplies();
    addButton(id === "advertise" || id === "offer" || id === "audience" || id === "intrusive" ? "Become a partner" : "List my platoon", function () {
      startFlow(id === "advertise" || id === "offer" || id === "audience" || id === "intrusive" ? "partner" : "platoon");
    });
    addButton("More questions", menu);
  }

  function repliesQuery(id) {
    var labels = {
      free: "Is it free?",
      timing: "How long until it shows?",
      need: "What do I need?",
      invite: "Invite link that doesn't expire",
      badge: "How do I get the badge?",
      advertise: "How do I advertise?",
      offer: "What do you offer?",
      audience: "Who is your audience?",
      intrusive: "Is it intrusive?"
    };
    return labels[id] || "";
  }

  function stepsFor(name) {
    return name === "partner" ? partnerSteps : platoonSteps;
  }

  function startFlow(name) {
    flow = name;
    stepIndex = 0;
    draft = {};
    say(name === "partner" ? "Let's put a partnership note together." : "Let's list your platoon.", "bot");
    showStep();
  }

  function showStep() {
    var step = stepsFor(flow)[stepIndex];
    clearReplies();
    say(step.ask, "bot");
    if (step.type === "text") showText(step);
    else if (step.type === "choice") showChoice(step);
    else if (step.type === "multi") showMulti(step);
    else if (step.type === "rules") showRules();
    else showReview();
    addButton("Back", back);
    if (flow === "platoon") addButton("Open the form", openPlatoonForm);
    if (flow === "partner") addButton("Open the form", openPartnerForm);
  }

  function showText(step) {
    inputWrap.hidden = false;
    answer.maxLength = step.id === "pitch" ? 280 : step.id === "message" ? 1000 : 300;
    answer.value = draft[step.id] ? String(draft[step.id]) : "";
    if (step.skip) addButton(step.skip, function () { commit(step, ""); });
    answer.focus();
  }

  function showChoice(step) {
    step.choices().forEach(function (choice) {
      addButton(choice.label, function () { commit(step, choice.value); });
    });
  }

  function showMulti(step) {
    var selected = Array.isArray(draft[step.id]) ? draft[step.id].slice() : [];
    step.choices().forEach(function (choice) {
      var button = addButton(choice.label, function () {
        var index = selected.indexOf(choice.value);
        if (index === -1) selected.push(choice.value);
        else selected.splice(index, 1);
        button.setAttribute("aria-pressed", selected.indexOf(choice.value) !== -1 ? "true" : "false");
      }, selected.indexOf(choice.value) !== -1);
    });
    addButton("Done", function () { commit(step, selected.slice()); });
  }

  function showRules() {
    var link = document.createElement("a");
    link.href = "rules.html";
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "Read the rules";
    link.className = "rally-chip";
    replies.append(link);
    addButton("I agree", function () { commit(stepsFor(flow)[stepIndex], true); });
  }

  function showReview() {
    say(summary(), "bot");
    addButton(flow === "partner" ? "Send partnership note" : "Send listing", submitFlow);
  }

  function summary() {
    if (flow === "partner") {
      return [
        draft.brand,
        draft.website,
        draft.contactName + " · " + draft.contact,
        partnerFields.optionLabels(draft.options || []).join(", "),
        draft.budget,
        draft.message
      ].join("\n");
    }
    var region = platoonFields.regionById(draft.region);
    return [
      draft.name,
      draft.discord,
      draft.logo ? "Logo: " + draft.logo : "No logo",
      (region ? region.label : draft.region) + " · " + draft.platform + " · " + draft.members + " members",
      (draft.playstyles || []).join(", "),
      draft.pitch,
      "Discord: " + draft.contact
    ].join("\n");
  }

  function commit(step, value) {
    var error = flow === "partner" ? partnerFields.fieldError(step.id, value) : platoonFields.fieldError(step.id, value);
    if (step.skip && value === "") error = "";
    if (error) {
      say(error, "bot");
      return;
    }
    draft[step.id] = value;
    if (step.type !== "review") {
      var echoed = Array.isArray(value) ? value.join(", ") : value === true ? "I agree" : value === "" ? "Skipped" : String(value);
      if (step.id === "region") {
        var region = platoonFields.regionById(value);
        echoed = region ? region.label : value;
      }
      if (step.id === "options") echoed = partnerFields.optionLabels(value).join(", ");
      say(echoed, "user");
    }
    stepIndex += 1;
    showStep();
  }

  function back() {
    if (stepIndex === 0 || !flow) {
      say("Back to the questions.", "bot");
      menu();
      return;
    }
    stepIndex -= 1;
    showStep();
  }

  composer.addEventListener("submit", function (event) {
    event.preventDefault();
    if (!flow) return;
    var step = stepsFor(flow)[stepIndex];
    if (!step || step.type !== "text") return;
    commit(step, answer.value.trim());
  });

  async function submitFlow() {
    var honeypotCompany = composer.elements.company.value;
    var honeypotPhone = composer.elements.phone.value;
    var url = flow === "partner" ? "/api/submit-partner" : "/api/submit-platoon";
    var body = Object.assign({}, draft);
    if (flow === "partner") body.phone = honeypotPhone;
    else {
      body.company = honeypotCompany;
      body.rules = true;
    }
    clearReplies();
    say("Sending…", "bot");
    try {
      var result = await window.RALLY_POST(url, body);
      if (result.status === 200 && result.data.ok) {
        say(result.data.message || "Sent.", "bot");
        flow = null;
        clearReplies();
        addButton("Done", menu);
        return;
      }
      say(result.data.message || "That didn't send.", "bot");
      if (result.data.fields) {
        var first = Object.keys(result.data.fields)[0];
        var index = stepsFor(flow).findIndex(function (step) { return step.id === first; });
        if (index >= 0) {
          stepIndex = index;
          showStep();
          say(result.data.fields[first], "bot");
          return;
        }
      }
      showReview();
    } catch (error) {
      say("Couldn't reach the desk. Check your connection and try again.", "bot");
      showReview();
    }
  }

  function openPlatoonForm() {
    sessionStorage.setItem("rally-platoon-draft", JSON.stringify(draft));
    var form = document.getElementById("platoon-form");
    if (!form) {
      window.location.href = "signup.html#platoon-form";
      return;
    }
    fillForm(form, draft, ["name", "discord", "logo", "region", "platform", "members", "pitch", "contact"]);
    setChecks(form, "playstyles", draft.playstyles || []);
    if (draft.rules && form.elements.rules) form.elements.rules.checked = true;
    pitchSync();
    closePanel();
    form.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function openPartnerForm() {
    sessionStorage.setItem("rally-partner-draft", JSON.stringify(draft));
    var form = document.getElementById("partner-form");
    if (!form) {
      window.location.href = "partners.html#become-a-partner";
      return;
    }
    fillForm(form, draft, ["brand", "website", "contactName", "contact", "budget", "message"]);
    setChecks(form, "options", draft.options || []);
    var counter = document.getElementById("message-count");
    if (counter && form.elements.message) counter.textContent = String(form.elements.message.value.length) + " / 1000";
    closePanel();
    form.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function fillForm(form, data, keys) {
    keys.forEach(function (key) {
      if (data[key] != null && form.elements[key]) form.elements[key].value = data[key];
    });
  }

  function setChecks(form, name, values) {
    var list = Array.isArray(values) ? values : [];
    form.querySelectorAll("[name='" + name + "']").forEach(function (box) {
      if (box.tagName === "SELECT") {
        var preferred = list.indexOf("founding") !== -1 ? "founding" : (list[0] || "");
        if (preferred) box.value = preferred;
        return;
      }
      box.checked = list.indexOf(box.value) !== -1;
    });
  }

  function pitchSync() {
    var pitch = document.querySelector("#platoon-form [name=pitch]");
    var counter = document.getElementById("pitch-count");
    if (pitch && counter) counter.textContent = String(pitch.value.length) + " / 280";
  }

  function openPanel() {
    panel.hidden = false;
    launcher.setAttribute("aria-expanded", "true");
    if (!started) {
      say(topic === "partner"
        ? "Rally Bot here. I can walk through a partnership or a free platoon listing. HeHateMe reviews both."
        : "Rally Bot here. Listing a platoon is free, and HeHateMe checks each one before it goes up.", "bot");
      menu();
      started = true;
    }
    closeBtn.focus();
  }

  function closePanel() {
    panel.hidden = true;
    launcher.setAttribute("aria-expanded", "false");
    launcher.focus();
  }

  launcher.addEventListener("click", function () {
    if (panel.hidden) openPanel();
    else closePanel();
  });
  closeBtn.addEventListener("click", closePanel);
  root.querySelector(".rally-dismiss").addEventListener("click", function () {
    sessionStorage.setItem("rally-bot-hidden", "1");
    root.remove();
  });
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && !panel.hidden) closePanel();
  });
})();
