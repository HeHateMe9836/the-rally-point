/* Copy buttons for the Listed on The Rally Point badge snippets. */
(function () {
  function copyText(button) {
    var id = button.getAttribute("data-copy");
    var node = document.getElementById(id);
    if (!node) return;
    var text = node.textContent || "";
    var done = function () {
      var previous = button.textContent;
      button.textContent = "Copied";
      window.setTimeout(function () { button.textContent = previous; }, 1600);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { fallback(text, done); });
    } else {
      fallback(text, done);
    }
  }

  function fallback(text, done) {
    var area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.left = "-9999px";
    document.body.append(area);
    area.select();
    try {
      document.execCommand("copy");
      done();
    } catch (error) {}
    area.remove();
  }

  document.querySelectorAll("[data-copy]").forEach(function (button) {
    button.addEventListener("click", function () { copyText(button); });
  });
})();
