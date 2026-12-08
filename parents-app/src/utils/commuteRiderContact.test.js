import test from "node:test";
import assert from "node:assert/strict";
import { normalizeRiderPhone, riderFromContact } from "./commuteRiderContact.js";

test("normalizes local Indian and formatted international numbers", () => {
  assert.equal(normalizeRiderPhone("98765 43210"), "+919876543210");
  assert.equal(normalizeRiderPhone("09876543210"), "+919876543210");
  assert.equal(normalizeRiderPhone("+1 (202) 555-0100"), "+12025550100");
  assert.equal(normalizeRiderPhone("please call 9876543210"), "");
  assert.equal(normalizeRiderPhone("123"), "");
});

test("imports only selected rider name and valid distinct phone choices", () => {
  assert.deepEqual(riderFromContact({ name: [" Test Rider "], tel: ["9876543210", "+91 98765 43210", "+1 (202) 555-0100", "bad"], email: ["ignored"] }),
    { name: "Test Rider", phones: ["+919876543210", "+12025550100"] });
  assert.deepEqual(riderFromContact({}), { name: "", phones: [] });
});
