/* Gentle scroll fade-in. No-ops when the visitor prefers reduced motion. */
(function () {
  if (!window.IntersectionObserver) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var sel = ".how-step, .card, .platoon-card, .video-card, .empty-state, .promise, .rules > li, .badge-kit, .sheet";
  document.documentElement.classList.add("js-motion");

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-in");
      io.unobserve(entry.target);
    });
  }, { rootMargin: "0px 0px -6% 0px", threshold: 0.08 });

  function arm(el) {
    if (!el || el.nodeType !== 1 || !el.matches || !el.matches(sel) || el.classList.contains("reveal")) return;
    var n = 0;
    var prev = el.previousElementSibling;
    while (prev && n < 4) {
      if (prev.matches && prev.matches(sel)) n += 1;
      prev = prev.previousElementSibling;
    }
    el.style.setProperty("--d", (n * 70) + "ms");
    el.classList.add("reveal");
    io.observe(el);
  }

  function scan(root) {
    if (!root || root.nodeType !== 1) return;
    if (root.matches && root.matches(sel)) arm(root);
    if (root.querySelectorAll) root.querySelectorAll(sel).forEach(arm);
  }

  scan(document.body);
  new MutationObserver(function (records) {
    records.forEach(function (record) {
      record.addedNodes.forEach(scan);
    });
  }).observe(document.body, { childList: true, subtree: true });
})();
