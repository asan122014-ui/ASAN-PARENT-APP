import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  placeLocationSearchCaretAtEnd, handleLocationSearchTap,
} from "./locationSearchCaret.js";

function mockInput(value, start, end = start) {
  return {
    value, selectionStart: start, selectionEnd: end,
    setSelectionRange(start, end) {
      this.selectionStart = start;
      this.selectionEnd = end;
    },
  };
}

test("focus and single tap place the caret after an address without changing it", () => {
  const address = "249, Hyderabad, Telangana 501504, India";
  const input = mockInput(address, 0);
  placeLocationSearchCaretAtEnd({ currentTarget: input });
  assert.equal(input.selectionStart, address.length);
  assert.equal(input.selectionEnd, address.length);
  input.setSelectionRange(3, 3);
  handleLocationSearchTap({ currentTarget: input, detail: 1 });
  assert.equal(input.selectionStart, address.length);
  assert.equal(input.selectionEnd, address.length);
  assert.equal(input.value, address);
});

test("selection, double click, keyboard activation and empty searches remain usable", () => {
  const input = mockInput("Hyderabad", 1, 3);
  handleLocationSearchTap({ currentTarget: input, detail: 1 });
  assert.deepEqual([input.selectionStart, input.selectionEnd], [1, 3]);
  input.setSelectionRange(2, 2);
  for (const detail of [0, 2, 3]) {
    handleLocationSearchTap({ currentTarget: input, detail });
    assert.deepEqual([input.selectionStart, input.selectionEnd], [2, 2]);
  }
  const empty = mockInput("", 0);
  placeLocationSearchCaretAtEnd({ currentTarget: empty });
  handleLocationSearchTap({ currentTarget: empty, detail: 1 });
  assert.deepEqual([empty.selectionStart, empty.selectionEnd], [0, 0]);
});

const source = path => readFileSync(new URL(path, import.meta.url), "utf8");

test("school pickup and drop, home, profile, office and tuition use the same MapPicker", () => {
  for (const page of ["BookRide", "Home", "Profile", "CommuteBooking"]) {
    const body = source("../pages/main/" + page + ".jsx");
    assert.match(body, /import MapPicker from ["']\.\.\/\.\.\/components\/MapPicker["']/);
    assert.match(body, /<MapPicker\b/);
  }
  const commute = source("../pages/main/CommuteBooking.jsx");
  assert.match(commute, /mapTarget === "pickup" \? pickup : destination/);
  assert.match(commute, /office \? "Office ride" : "Tuition ride"/);
});

test("both map address searches use the same caret and outer focus styling", () => {
  for (const path of ["../components/MapPicker.jsx", "../pages/auth/onboarding/ParentRegistrationStep.jsx"]) {
    const body = source(path);
    assert.match(body, /onFocus=\{placeLocationSearchCaretAtEnd\}/);
    assert.match(body, /onClick=\{handleLocationSearchTap\}/);
    assert.match(body, /map-location-search__input/);
    assert.match(body, /map-location-search\b/);
  }
  const css = source("../index.css");
  assert.match(css, /\.map-location-search \.map-location-search__input:focus-visible\s*\{\s*outline:\s*none/);
  assert.match(css, /\.map-location-search:focus-within\s*\{\s*outline:\s*2px solid #946900/);
});
