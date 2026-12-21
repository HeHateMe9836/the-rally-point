/* Gentle reveal for sections and cards. No-ops when motion is reduced. */
(function () {
  if (!("IntersectionObserver" in window)) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var sel = [
    ".page-hero",
    ".how-steps > li",
    ".features > .card",
    ".support-options > .card",
    ".offer-card",
    ".platoon-card",
    ".video-card",
    ".promise",
    ".empty-state",
    ".badge-kit",
    ".rules",
    "main > section > h2",
    ".gameplay-intro",
    ".frontline-card",
    ".contest-callout > .card",
    ".update-banner",
    ".guide-grid > .card",
    ".guide-join",
    ".clip-contest",
    ".contest-categories > li"
  ].join(",");

  document.documentElement.classList.add("js-motion");
  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-in");
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.16, rootMargin: "0px 0px -8% 0px" });

  function arm(node) {
    if (!node || node.nodeType !== 1 || !node.matches || !node.matches(sel)) return;
    if (node.classList.contains("reveal")) return;
    node.classList.add("reveal");
    observer.observe(node);
  }

  document.querySelectorAll(sel).forEach(arm);

  if (window.MutationObserver) {
    new MutationObserver(function (records) {
      records.forEach(function (record) {
        record.addedNodes.forEach(function (node) {
          if (!node || node.nodeType !== 1) return;
          arm(node);
          if (node.querySelectorAll) node.querySelectorAll(sel).forEach(arm);
        });
      });
    }).observe(document.body, { childList: true, subtree: true });
  }

  window.setTimeout(function () {
    document.querySelectorAll(".reveal:not(.is-in)").forEach(function (node) {
      node.classList.add("is-in");
    });
  }, 1600);
})();
