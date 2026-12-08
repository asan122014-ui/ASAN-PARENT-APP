import test from "node:test";
import assert from "node:assert/strict";
import { completedRideHistory, filterRideHistory } from "./rideHistory.js";

test("existing completed school trips keep School labels for both times of day", () => {
  const history = completedRideHistory([
    { status: "completed", tripType: "morning", startTime: "2026-12-07T02:00:00Z" },
    { status: "Completed", tripType: "afternoon", startTime: "2026-12-08T10:00:00Z" },
  ]);
  assert.deepEqual(history.map(({ category, trip }) => [category, trip.tripType]), [
    ["school", "afternoon"], ["school", "morning"],
  ]);
  assert.equal(filterRideHistory(history, "office").length, 0);
  assert.equal(filterRideHistory(history, "tuition").length, 0);
});

test("only explicit completed trips are classified as Office or Tuition", () => {
  const history = completedRideHistory([
    { _id: "office-completed", rideCategory: "Office", status: "completed" },
    { _id: "tuition-completed", rideCategory: "tuition", status: "completed" },
    { _id: "office-match", commute: { mode: "office" }, status: "Assigned" },
    { _id: "tuition-request", commute: { mode: "tuition" }, status: "Pending" },
    { _id: "school-in-progress", rideCategory: "school", status: "in_transit" },
  ]);
  assert.equal(filterRideHistory(history, "all").length, 2);
  assert.deepEqual(filterRideHistory(history, "office").map(({ trip }) => trip._id), ["office-completed"]);
  assert.deepEqual(filterRideHistory(history, "tuition").map(({ trip }) => trip._id), ["tuition-completed"]);
});

test("unknown explicit categories are not mislabeled as school", () => {
  const history = completedRideHistory([null, { rideCategory: "other", status: "completed" }]);
  assert.equal(history[0].category, "unclassified");
  assert.equal(filterRideHistory(history, "school").length, 0);
});
