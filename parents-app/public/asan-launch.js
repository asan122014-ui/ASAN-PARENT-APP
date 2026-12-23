(function () {
  var launch = document.getElementById("asan-launch");
  var hint = document.getElementById("asan-launch-hint");
  var retry = document.getElementById("asan-launch-retry");
  if (!launch || !hint || !retry) return;

  var initialBoot = true;
  var watchdog = window.setTimeout(function () {
    if (initialBoot) {
      showRecovery("The app is taking longer than expected. Check your connection or try again.", "slow");
    }
  }, 12000);

  function showRecovery(message, state) {
    launch.dataset.state = state;
    launch.hidden = false;
    hint.textContent = message;
    retry.hidden = false;
  }

  retry.addEventListener("click", function () { window.location.reload(); });
  window.addEventListener("asan:boot-ready", function () {
    initialBoot = false;
    window.clearTimeout(watchdog);
    launch.dataset.state = "ready";
    launch.hidden = true;
  });
  window.addEventListener("asan:boot-error", function () {
    window.clearTimeout(watchdog);
    showRecovery("ASAN Rides couldn’t open. Try again.", "error");
  });

  // A failed JS entry file never gets a chance to dispatch its own event.
  // Do not treat analytics or images as application launch failures.
  window.addEventListener("error", function (event) {
    var element = event.target;
    if (initialBoot && element && element.tagName === "SCRIPT" && element.type === "module") {
      window.clearTimeout(watchdog);
      showRecovery("ASAN Rides couldn’t load. Try again.", "error");
    }
  }, true);
}());