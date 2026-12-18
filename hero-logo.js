/* Hero tank badge: play the intro once, muted. Reduced motion keeps the poster. */
(function () {
  var video = document.getElementById("hero-logo");
  var button = document.getElementById("hero-logo-sound");
  if (!video || !button) return;

  var label = button.querySelector(".hero-badge-sound-label");
  var still = document.getElementById("hero-logo-still");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var heard = false;

  function showIcon(name) {
    var icons = button.querySelectorAll(".hero-badge-icon");
    for (var i = 0; i < icons.length; i++) {
      icons[i].hidden = icons[i].getAttribute("data-icon") !== name;
    }
  }

  function setState(state) {
    if (state === "pause") {
      label.textContent = "Pause";
      button.setAttribute("aria-label", "Pause the tank logo");
      showIcon("pause");
      return;
    }
    if (state === "replay") {
      label.textContent = "Replay with sound";
      button.setAttribute("aria-label", "Replay the Rally Point tank logo with sound");
      showIcon("replay");
      return;
    }
    label.textContent = "Play with sound";
    button.setAttribute("aria-label", "Play the Rally Point tank logo with sound");
    showIcon("play");
  }

  function holdPoster() {
    video.autoplay = false;
    video.removeAttribute("autoplay");
    video.preload = "none";
    video.pause();
    try { video.currentTime = 0; } catch (error) { /* metadata may not be ready */ }
    var source = video.querySelector("source");
    if (source && source.getAttribute("src")) {
      source.dataset.src = source.getAttribute("src");
      source.removeAttribute("src");
      video.load();
    }
    if (still) still.hidden = false;
  }

  if (reduce) holdPoster();

  function ensureSource() {
    var source = video.querySelector("source");
    if (source && !source.getAttribute("src") && source.dataset.src) {
      source.setAttribute("src", source.dataset.src);
      video.load();
    }
  }

  function playingWithSound() {
    return !video.paused && !video.ended && !video.muted;
  }

  button.addEventListener("click", function () {
    if (playingWithSound()) {
      video.pause();
      video.muted = true;
      setState("replay");
      return;
    }
    if (still) still.hidden = true;
    heard = true;
    ensureSource();
    video.muted = false;
    try { video.currentTime = 0; } catch (error) { /* play() starts at the beginning */ }
    var pending = video.play();
    setState("pause");
    if (pending && typeof pending.catch === "function") {
      pending.catch(function () {
        video.muted = true;
        setState("replay");
      });
    }
  });

  video.addEventListener("ended", function () {
    video.muted = true;
    if (heard) setState("replay");
  });
})();
