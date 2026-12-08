import test from "node:test";
import assert from "node:assert/strict";
import { schoolRideStatus } from "./schoolRideStatus.js";

test("an active school service without a driver shows the reference state", () => {
  const status = schoolRideStatus([{ status: "active" }]);
  assert.equal(status.badge, "Waiting");
  assert.equal(status.caption, "Waiting for assignment");
  assert.equal(status.title, "Service active");
  assert.match(status.detail, /monthly ride service is ready/);
});

test("an active service with a driver shows the pickup time but is not live", () => {
  const status = schoolRideStatus([{ status: "active", assignedDriverId: "D1", route: { pickupTime: "07:50" } }]);
  assert.equal(status.badge, "Active");
  assert.equal(status.caption, "No trip in progress");
  assert.equal(status.schedule, "Scheduled pickup: 7:50 AM");
});

test("an active service takes priority over another pending request", () => {
  const status = schoolRideStatus([{ status: "driver_searching" }, { status: "active", route: { pickupTime: "invalid" } }], { hasAssignedDriver: true });
  assert.equal(status.title, "Service active");
  assert.equal(status.schedule, "");
  assert.equal(status.badge, "Active");
});

test("pending school booking status retains payment and search guidance", () => {
  assert.equal(schoolRideStatus([{ status: "awaiting_payment" }]).badge, "Payment due");
  assert.equal(schoolRideStatus([{ status: "driver_searching", driverRequestId: { matchingStatus: "Exhausted" } }]).badge, "Needs attention");
  assert.equal(schoolRideStatus([{ status: "awaiting_driver" }]).title, "Waiting for driver");
});

test("loading or empty accounts never show service active or live", () => {
  assert.equal(schoolRideStatus(null, { loading: true }).badge, "Checking");
  assert.equal(schoolRideStatus([], { hasAssignedDriver: true }).badge, "Ready");
  assert.equal(schoolRideStatus([]).badge, "Not started");
});
