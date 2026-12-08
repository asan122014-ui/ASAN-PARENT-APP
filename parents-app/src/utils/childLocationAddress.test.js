import test from "node:test";
import assert from "node:assert/strict";
import { resolveConfirmedChildAddress } from "./childLocationAddress.js";

const coordinates = { lat: 17.4, lng: 78.4 };

test("a selected or saved address skips another lookup", async () => {
  const result = await resolveConfirmedChildAddress({
    coordinates, selectedAddress: " Home ",
    lookup: () => assert.fail("Saved addresses stay local"),
  });
  assert.equal(result, "Home");
});

test("confirmation resolves only the selected pin", async () => {
  const calls = [];
  const result = await resolveConfirmedChildAddress({
    coordinates, lookup: point => { calls.push(point); return "Example location"; },
  });
  assert.equal(result, "Example location");
  assert.deepEqual(calls, [coordinates]);
});

test("failed geocoding keeps the pin usable without another provider", async () => {
  const result = await resolveConfirmedChildAddress({
    coordinates, lookup: () => { throw new Error("Unavailable"); },
  });
  assert.equal(result, "17.400000, 78.400000");
});
