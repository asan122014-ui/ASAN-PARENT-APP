import test from "node:test";
import assert from "node:assert/strict";
import { groupCommuteRequests, commuteDateRange } from "./commuteTracker.js";

test("groups searching, matched and closed requests without reporting unknown statuses as rides", () => {
  const pending = { id: "1", status: "Pending" }, matched = { id: "2", status: "Assigned" }, closed = { id: "3", status: "Cancelled" };
  assert.deepEqual(groupCommuteRequests([matched, null, pending, closed, { id: "4", status: "unknown" }]), { pending: [pending], matched: [matched], closed: [closed] });
  assert.deepEqual(groupCommuteRequests(null), { pending: [], matched: [], closed: [] });
});

test("formats the booking dates and skips invalid date ranges", () => {
  assert.equal(commuteDateRange("2026-12-08", "2027-01-07"), "8 Dec 2026 to 7 Jan 2027");
  assert.equal(commuteDateRange(null, "2027-01-07"), "");
  assert.equal(commuteDateRange("2027-01-08", "2027-01-07"), "");
});
