import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { formatPickerDate, formatPickerTime } from "./pickerDisplay.js";

test("Calendar text is always visible and dd/mm/yyyy, even for an empty selection", () => {
  for (const invalid of ["", null, "2025-02-29", "2026-13-03"]) assert.equal(formatPickerDate(invalid), "dd/mm/yyyy");
  assert.equal(formatPickerDate("2026-12-03"), "03/12/2026");
  assert.equal(formatPickerDate("2028-02-29"), "29/02/2028");
});
test("Clock display has a visible 12-hour placeholder and exact AM/PM conversion", () => {
  assert.equal(formatPickerTime(""), "HH:MM AM");
  assert.equal(formatPickerTime("", "PM"), "HH:MM PM");
  assert.equal(formatPickerTime("00:00"), "12:00 AM");
  assert.equal(formatPickerTime("12:00"), "12:00 PM");
  assert.equal(formatPickerTime("16:05"), "04:05 PM");
  assert.equal(formatPickerTime("23:59"), "11:59 PM");
});
test("The native control remains accessible and isolated from OEM focus styling", () => {
  const jsx = readFileSync(new URL("../components/NativePickerField.jsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../components/NativePickerField.css", import.meta.url), "utf8");
  assert.match(jsx, /aria-hidden="true"/);
  assert.match(jsx, /<input[\s\S]*?type=\{type\}[\s\S]*?value=\{value\}/);
  assert.match(jsx, /showPicker\(\)/);
  assert.match(css, /\.asan-native-picker__input:focus-visible[\s\S]*?box-shadow: none;[\s\S]*?outline: none;[\s\S]*?opacity: 0;/);
});
