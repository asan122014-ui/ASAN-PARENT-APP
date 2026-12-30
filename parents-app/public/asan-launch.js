(function () {
  var launch = document.getElementById("asan-launch");
  var hint = document.getElementById("asan-launch-hint");
  var retry = document.getElementById("asan-launch-retry");
  var video = document.getElementById("asan-launch-video");
  if (!launch || !hint || !retry) return;

  var initialBoot = true;
  var bootReady = false;
  var recovering = false;
  var mediaStarted = false;
  var mediaRequested = false;
  var native = !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === "function" && window.Capacitor.isNativePlatform());
  var reducedMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var animationDone = !video || reducedMotion;
  var readyGrace, mediaDeadline;
  var watchdog = window.setTimeout(function () {
    if (initialBoot) {
      showRecovery("The app is taking longer than expected. Check your connection or try again.", "slow");
    }
  }, 12000);

  function hideWhenReady() {
    if (!bootReady || !animationDone) return;
    window.clearTimeout(readyGrace);
    window.clearTimeout(mediaDeadline);
    launch.dataset.state = "ready";
    launch.hidden = true;
  }

  function settleMedia(useFinalFrame) {
    if (animationDone) return;
    animationDone = true;
    window.clearTimeout(readyGrace);
    window.clearTimeout(mediaDeadline);
    if (video) {
      video.pause();
      launch.dataset.media = useFinalFrame ? "finished" : "fallback";
    }
    hideWhenReady();
  }

  function startMedia() {
    if (animationDone || recovering || launch.hidden || mediaRequested) return;
    mediaRequested = true;
    video.muted = true;
    // An animation is decorative: denied autoplay or decoder errors never block sign-in.
    try {
      var playback = video.play();
      if (playback && typeof playback.catch === "function") playback.catch(function () { settleMedia(false); });
    } catch (_) { settleMedia(false); }
  }

  if (video && !reducedMotion) {
    video.addEventListener("playing", function () {
      if (animationDone || recovering || launch.hidden) { video.pause(); return; }
      if (mediaStarted) return;
      mediaStarted = true;
      window.clearTimeout(readyGrace);
      launch.dataset.media = "playing";
      // Hard ceiling: a stalled decoder must not keep the app behind its splash.
      mediaDeadline = window.setTimeout(function () { settleMedia(false); }, 3200);
    });
    video.addEventListener("ended", function () { settleMedia(true); });
    video.addEventListener("error", function () { settleMedia(false); });
    if (native) {
      // The Android system splash is static. Start after its native exit, not behind it.
      window.addEventListener("asan:native-splash-ready", startMedia, { once: true });
      if (window.__asanNativeSplashReleased) startMedia();
    } else {
      startMedia();
    }
  }

  function showRecovery(message, state) {
    recovering = true;
    animationDone = true;
    window.clearTimeout(readyGrace);
    window.clearTimeout(mediaDeadline);
    if (video) video.pause();
    launch.dataset.media = "fallback";
    launch.dataset.state = state;
    launch.hidden = false;
    hint.textContent = message;
    retry.hidden = false;
  }

  retry.addEventListener("click", function () { window.location.reload(); });
  window.addEventListener("asan:boot-ready", function () {
    initialBoot = false;
    bootReady = true;
    window.clearTimeout(watchdog);
    if (animationDone) { hideWhenReady(); return; }
    // Give local playback a small head start, but never wait indefinitely for a media file.
    if (!mediaStarted) readyGrace = window.setTimeout(function () { settleMedia(false); }, native ? 1000 : 500);
  });
  window.addEventListener("asan:boot-error", function () {
    window.clearTimeout(watchdog);
    showRecovery("ASAN Rides couldn’t open. Try again.", "error");
  });

  // A failed JS entry file never gets a chance to dispatch its own event.
  // Do not treat analytics, images or video as application launch failures.
  window.addEventListener("error", function (event) {
    var element = event.target;
    if (initialBoot && element && element.tagName === "SCRIPT" && element.type === "module") {
      window.clearTimeout(watchdog);
      showRecovery("ASAN Rides couldn’t load. Try again.", "error");
    }
  }, true);
}());
