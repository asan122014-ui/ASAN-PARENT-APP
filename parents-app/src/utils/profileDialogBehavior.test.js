import test from "node:test";
import assert from "node:assert/strict";
import { consumeProfileMapBack, shouldBlockProfileTabBack, accountDeleteAction } from "./profileDialogBehavior.js";

test("Map Back consumes the same native event exactly once; Profile remains active", () => {
  const state = { tab: "profile", mapOpen: true, tabHistory: ["billing"], dismissed: 0, handled: 0 };
  const event = new Event("asan:android-back", { cancelable: true });
  Object.defineProperty(event, "detail", { value: { handle: () => state.handled++ } });
  const target = new EventTarget();
  const dismiss = () => { state.mapOpen = false; state.dismissed++; };
  target.addEventListener(event.type, e => consumeProfileMapBack(e, dismiss));
  target.addEventListener(event.type, e => {
    if (!e.defaultPrevented) state.tab = state.tabHistory.pop() || "home";
  });
  target.dispatchEvent(event);
  assert.equal(state.tab,"profile");
  assert.equal(state.mapOpen,false);
  assert.deepEqual(state.tabHistory,["billing"]);
  assert.equal(state.handled,1);
  assert.equal(state.dismissed,1);
  assert.equal(consumeProfileMapBack(event,dismiss),false);
  assert.equal(state.dismissed,1);
});

test("Profile map fallback blocks history only while map remains open", () => {
  for (const tab of ["home","profile","billing","privacy"]) {
    for (const open of [true,false]) assert.equal(shouldBlockProfileTabBack(tab,open),tab==="profile"&&open);
  }
});

test("Shared deletion confirmation requires AWS verification before the destructive request", () => {
  const base = { aws:true, challenge:null, code:"", expiresAt:10000, now:5000 };
  assert.equal(accountDeleteAction(base),"request-code");
  assert.equal(accountDeleteAction({...base,challenge:"x"}),"blocked");
  assert.equal(accountDeleteAction({...base,challenge:"x",code:"123456",expiresAt:5000}),"blocked");
  assert.equal(accountDeleteAction({...base,challenge:"x",code:"123456",expiresAt:NaN}),"blocked");
  assert.equal(accountDeleteAction({...base,challenge:"x",code:"123456"}),"verify-delete");
  assert.equal(accountDeleteAction({...base,aws:false}),"request-code");
  assert.equal(accountDeleteAction({...base,aws:false,challenge:"x",code:"123456"}),"verify-delete");
});
