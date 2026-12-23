import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {schoolBookingBackAction} from "./schoolBookingBack.js";

test("price and driver selection returns to child and route details", () => {
  assert.equal(schoolBookingBackAction({step:2, mapMode:null, loading:false}),"edit-details");
});
test("back from details and submitted status returns to dashboard", () => {
  for (const step of [1,3]) assert.equal(schoolBookingBackAction({step, loading:false}),"dashboard");
});
test("map back closes map and an in-flight quote or request blocks back", () => {
  assert.equal(schoolBookingBackAction({step:1,mapMode:"pickup",loading:false}),"close-map");
  for(const step of [1,2]) assert.equal(schoolBookingBackAction({step,loading:true}),"wait");
});
test("header and Android back share one handler and keep the booking inputs", () => {
  const source=readFileSync(new URL("../pages/main/BookRide.jsx",import.meta.url),"utf8");
  assert.match(source,/if \(!handleBookingBack\(\)\) navigate\("\/app"\)/);
  assert.match(source,/if \(handleBookingBack\(\)\) event.preventDefault\(\)/);
  assert.match(source,/addEventListener\("asan:android-back", onAndroidBack\)/);
  assert.match(source,/removeEventListener\("asan:android-back", onAndroidBack\)/);
  const edit=source.match(/else if \(action === "edit-details"\) \{([\s\S]*?)\n    \}/)?.[1];
  assert.ok(edit);
  assert.match(edit,/setQuote\(null\)/);
  assert.match(edit,/setStep\(1\)/);
  assert.doesNotMatch(edit,/setChildren|setSchool|setRoute|setVehicleType|setDriverId|setDriverChoice|setStartDate|navigate\(/);
});
