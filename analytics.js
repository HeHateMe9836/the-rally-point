/* Clicks worth telling Vercel Web Analytics about.
   The queue stub in each page creates window.va before this file runs.
   Form successes and video plays call window.va from their own scripts. */
(function () {
  window.va = window.va || function () {
    (window.vaq = window.vaq || []).push(arguments);
  };

  function track(name, data) {
    if (data) window.va("event", { name: name, data: data });
    else window.va("event", { name: name });
  }

  document.addEventListener("click", function (event) {
    var node = event.target;
    if (!node || !node.closest) return;
    var link = node.closest("a");
    if (!link) return;

    var discordJoin = link.classList.contains("discord-btn") || link.id === "rally-discord-join" || link.hasAttribute("data-discord-join");
    if (discordJoin) {
      var place = link.getAttribute("data-discord-join") || (link.id === "rally-discord-join" ? "community" : "platoon");
      track("Discord Join clicked", { place: place });
      return;
    }

    if (link.hasAttribute("data-partner-link") || link.closest("#partner-wall")) {
      var host = "";
      try {
        host = new URL(link.href, window.location.href).hostname;
      } catch (error) {
        host = "";
      }
      track("sponsor/partner link clicked", host ? { host: host } : null);
    }
  });
})();
