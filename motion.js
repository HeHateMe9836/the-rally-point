/* Gentle reveal for sections and cards. No-ops when motion is reduced. */
(function () {
  if (!("IntersectionObserver" in window)) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var nodes = document.querySelectorAll([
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
    ".gameplay-intro"
  ].join(","));
  if (!nodes.length) return;

  document.documentElement.classList.add("js-motion");
  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-in");
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.16, rootMargin: "0px 0px -8% 0px" });

  nodes.forEach(function (node) {
    node.classList.add("reveal");
    observer.observe(node);
  });

  window.setTimeout(function () {
    document.querySelectorAll(".reveal:not(.is-in)").forEach(function (node) {
      node.classList.add("is-in");
    });
  }, 1600);
})();
