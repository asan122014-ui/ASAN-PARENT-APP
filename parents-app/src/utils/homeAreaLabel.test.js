import test from "node:test";
import assert from "node:assert/strict";
import { homeAreaLabel } from "./homeAreaLabel.js";

test("profile shows the neighbourhood instead of the full address", () => {
  assert.equal(homeAreaLabel("Flat 4, Lake Road, Ashoka Colony, Hyderabad, Telangana 500001, India"), "Ashoka Colony");
});
test("profile can use a locality name without a neighbourhood suffix", () => {
  assert.equal(homeAreaLabel("8-12, Kondapur, Hyderabad, Telangana, 500084, India"), "Kondapur");
});
test("profile avoids exposing a street-only or numeric address", () => {
  assert.equal(homeAreaLabel("12 Lake Road"), "Saved pickup address");
  assert.equal(homeAreaLabel("17.3850, 78.4867"), "Saved pickup address");
  assert.equal(homeAreaLabel("Flat 4, Telangana 500001, India"), "Saved pickup address");
  assert.equal(homeAreaLabel(""), "Choose your pickup address");
});
