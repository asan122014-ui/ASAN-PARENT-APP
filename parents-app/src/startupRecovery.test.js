import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

const bootCode = readFileSync(new URL("../public/asan-launch.js", import.meta.url), "utf8");
function launchHarness() {
  const nodes = {
    "asan-launch": { hidden: false, dataset: { state: "loading" } },
    "asan-launch-hint": { textContent: "Opening the app…" },
    "asan-launch-retry": { hidden: true, addEventListener(_, callback) { this.click = callback; } }
  };
  const handlers = new Map();
  let timer, reloadCount = 0;
  const window = {
    setTimeout(fn, duration) { assert.equal(duration, 12000); timer = fn; return 1; },
    clearTimeout() { timer = undefined; },
    location: { reload() { reloadCount++; } },
    addEventListener(name, fn) { handlers.set(name, fn); }
  };
  runInNewContext(bootCode, { window, document: { getElementById: id => nodes[id] } });
  return {
    launch: nodes["asan-launch"], hint: nodes["asan-launch-hint"], retry: nodes["asan-launch-retry"],
    passTime() { timer?.(); },
    notify(name, detail={}) { handlers.get(name)?.(detail); },
    reloadCount: () => reloadCount
  };
}
test("slow startup stays visible, offers retry and still lets the real app finish", () => {
  const app = launchHarness();
  assert.equal(app.launch.hidden, false);
  assert.equal(app.retry.hidden, true);
  assert.equal(app.launch.dataset.state, "loading");
  app.passTime();
  assert.equal(app.launch.dataset.state, "slow");
  assert.equal(app.retry.hidden, false);
  assert.match(app.hint.textContent, /taking longer/);
  app.retry.click();
  assert.equal(app.reloadCount(), 1);
  app.notify("asan:boot-ready");
  assert.equal(app.launch.hidden, true);
});

test("module load failure shows recovery even before React starts", () => {
  const app = launchHarness();
  app.notify("error", { target: { tagName: "SCRIPT", type: "module" } });
  assert.match(app.hint.textContent, /couldn’t load/);
  assert.equal(app.retry.hidden, false);
});

test("analytics and image errors cannot interfere with the app launch", () => {
  const app = launchHarness();
  app.notify("error", { target: { tagName: "IMG" } });
  app.notify("error", { target: { tagName: "SCRIPT", type: "" } });
  assert.equal(app.retry.hidden, true);
  app.notify("asan:boot-ready");
  app.passTime();
  assert.equal(app.launch.hidden, true);
});

test("an app render failure shows the fallback instead of a white page", () => {
  const app = launchHarness();
  app.notify("asan:boot-ready");
  app.notify("asan:boot-error");
  assert.equal(app.launch.hidden, false);
  assert.equal(app.retry.hidden, false);
  assert.match(app.hint.textContent, /couldn’t open/);
});
test("launch uses the exact existing Android splash artwork and accessible recovery", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const css = readFileSync(new URL("../public/asan-launch.css", import.meta.url), "utf8");
  assert.ok(html.includes('id="asan-launch" data-state="loading"'));
  assert.ok(html.includes('class="asan-launch-splash" src="/asan-native-splash.png"'));
  assert.ok(!html.includes('asan-launch-spinner'));
  assert.ok(!html.includes('asan-launch-logo'));
  assert.ok(html.includes('id="asan-launch-hint" role="status"'));
  assert.ok(!html.includes('id="asan-launch-title"'));
  const splash = readFileSync(new URL("../public/asan-native-splash.png", import.meta.url));
  const native = readFileSync(new URL("../android/app/src/main/res/drawable-nodpi/splash_system_logo.png", import.meta.url));
  assert.deepEqual(splash, native);
  const icon = readFileSync(new URL("../android/app/src/main/res/drawable/splash_launch_icon.xml", import.meta.url), "utf8");
  assert.ok(icon.includes('@drawable/splash_system_logo'));
  assert.ok(css.includes('#asan-launch[data-state="loading"] #asan-launch-hint'));
  assert.ok(!css.includes('asan-launch-spinner'));
  assert.ok(css.includes('object-fit: contain'));
  const app = launchHarness();
  app.notify("asan:boot-error");
  assert.equal(app.launch.dataset.state, "error");
  assert.equal(app.retry.hidden, false);
});

test("startup remains session-gated and recovery never clears saved credentials", () => {
  const source = readFileSync(new URL("./main.jsx", import.meta.url), "utf8");
  assert.match(source, /await initializeSession\(\);\s*prepareNativeDashboardLaunch\([\s\S]*?\);\s*ReactDOM\.createRoot/);
  assert.doesNotMatch(bootCode, /localStorage|sessionStorage|removeItem/);
});

function mediaLaunchHarness({ native = false, reduced = false, rejectPlay = false } = {}) {
  const events = new Map(), videoEvents = new Map(), timers = new Map();
  let nextTimer = 0, played = 0, paused = 0;
  const video = {
    muted: false,
    play() { played++; return rejectPlay ? { catch(fn) { fn(); } } : Promise.resolve(); },
    pause() { paused++; },
    addEventListener(name, fn) { videoEvents.set(name, fn); }
  };
  const nodes = {
    "asan-launch": { hidden: false, dataset: { state: "loading" } },
    "asan-launch-hint": { textContent: "Opening the app." },
    "asan-launch-retry": { hidden: true, addEventListener() {} },
    "asan-launch-video": video
  };
  const window = {
    Capacitor: { isNativePlatform: () => native },
    matchMedia: () => ({ matches: reduced }),
    setTimeout(fn, ms) { const id = ++nextTimer; timers.set(id, { fn, ms }); return id; },
    clearTimeout(id) { timers.delete(id); },
    location: { reload() {} },
    addEventListener(name, fn) { events.set(name, fn); }
  };
  runInNewContext(bootCode, { window, document: { getElementById: id => nodes[id] } });
  return {
    launch: nodes["asan-launch"], retry: nodes["asan-launch-retry"],
    played: () => played, paused: () => paused,
    notify(name) { events.get(name)?.({}); },
    media(name) { videoEvents.get(name)?.({}); },
    timeout(ms) { for (const [id, t] of timers) if (t.ms === ms) { timers.delete(id); t.fn(); } }
  };
}
test("browser startup plays the muted clip once and hides after ready and ended", () => {
  const app = mediaLaunchHarness();
  assert.equal(app.played(), 1);
  app.media("playing");
  app.notify("asan:boot-ready");
  assert.equal(app.launch.hidden, false);
  app.media("ended");
  assert.equal(app.launch.hidden, true);
  assert.equal(app.launch.dataset.media, "finished");
});
test("native clip starts only after the system splash exits", () => {
  const app = mediaLaunchHarness({ native: true });
  assert.equal(app.played(), 0);
  app.notify("asan:boot-ready");
  app.notify("asan:native-splash-ready");
  app.notify("asan:native-splash-ready");
  assert.equal(app.played(), 1);
  app.media("playing");
  app.media("ended");
  assert.equal(app.launch.hidden, true);
});
test("reduced motion, blocked autoplay, and missing playback fall back safely", () => {
  const reduced = mediaLaunchHarness({ reduced: true });
  assert.equal(reduced.played(), 0);
  reduced.notify("asan:boot-ready");
  assert.equal(reduced.launch.hidden, true);
  const rejected = mediaLaunchHarness({ rejectPlay: true });
  rejected.notify("asan:boot-ready");
  assert.equal(rejected.launch.hidden, true);
  const stalled = mediaLaunchHarness();
  stalled.notify("asan:boot-ready");
  stalled.timeout(500);
  assert.equal(stalled.launch.hidden, true);
  const oldNative = mediaLaunchHarness({ native: true });
  oldNative.notify("asan:boot-ready");
  oldNative.timeout(1000);
  assert.equal(oldNative.launch.hidden, true);
});
test("decoder stall cannot delay the successful app beyond its bounded deadline", () => {
  const app = mediaLaunchHarness();
  app.media("playing");
  app.notify("asan:boot-ready");
  app.timeout(3200);
  assert.equal(app.launch.hidden, true);
  assert.equal(app.launch.dataset.media, "fallback");
});
test("completed video waits for real boot; real recovery interrupts video", () => {
  const app = mediaLaunchHarness();
  app.media("playing");
  app.media("ended");
  assert.equal(app.launch.hidden, false);
  app.notify("asan:boot-ready");
  assert.equal(app.launch.hidden, true);
  const failing = mediaLaunchHarness();
  failing.media("playing");
  failing.notify("asan:boot-error");
  assert.equal(failing.launch.hidden, false);
  assert.equal(failing.launch.dataset.state, "error");
  assert.equal(failing.retry.hidden, false);
  assert.ok(failing.paused() > 0);
});
test("approved MP4 is bundled locally and the launch is accessible", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const css = readFileSync(new URL("../public/asan-launch.css", import.meta.url), "utf8");
  const mp4 = readFileSync(new URL("../public/asan-parent-launch.mp4", import.meta.url));
  assert.equal(mp4.length, 57369);
  assert.equal(mp4.subarray(4, 8).toString(), "ftyp");
  assert.match(html, /id="asan-launch-video"/);
  assert.match(html, /src="\/asan-parent-launch\.mp4" muted playsinline preload="auto" aria-hidden="true"/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /object-fit: contain/);
});
