import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const read = p => readFile(new URL(p, import.meta.url), "utf8");
test("Android Parent shell disables WebView page zoom without forcing text size", async () => {
  const config = JSON.parse(await read("../../capacitor.config.json"));
  assert.equal(config.appId, "com.asan.parent");
  assert.equal(config.android.zoomEnabled, false);
  const activity = await read("../../android/app/src/main/java/com/asan/parent/MainActivity.java");
  for (const flag of ["setSupportZoom", "setBuiltInZoomControls", "setDisplayZoomControls"]) {
    assert.match(activity, new RegExp(flag + "\\(false\\)"));
  }
  assert.doesNotMatch(activity, /setTextZoom\(/);
  assert.doesNotMatch(activity, /setOnTouchListener\(/);
});
test("Web viewport stays zoom-accessible and map controls retain greedy gestures", async () => {
  const html = await read("../../index.html");
  const viewport = html.match(/<meta name="viewport"[^>]*>/)?.[0];
  assert.ok(viewport);
  assert.doesNotMatch(viewport, /user-scalable=no|maximum-scale=1(?:[.0]*)(?:[,"\s]|$)/i);
  const map = await read("../components/MapPicker.jsx");
  assert.match(map, /zoomControl:\s*true/);
  assert.match(map, /gestureHandling:\s*"greedy"/);
});
