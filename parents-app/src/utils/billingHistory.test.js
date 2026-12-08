import test from "node:test";
import assert from "node:assert/strict";
import { billingHistory, formatBillingHistoryDate } from "./billingHistory.js";

test("sorts invoice, ride and location receipts in one newest-first list", () => {
  const invoices = [{ _id: "old-invoice", status: "Paid", createdAt: "2026-09-01", paidAt: "2026-10-07" }];
  const rides = [
    { _id: "coupon", createdAt: "2026-10-01", couponAppliedAt: "2026-11-10" },
    { _id: "ride", paymentId: { paidAt: "2026-10-06" } },
  ];
  const adjustments = [{ _id: "location", paidAt: "2026-10-09" }];
  assert.deepEqual(billingHistory(invoices, rides, adjustments).map(entry => entry.record._id), [
    "coupon", "location", "old-invoice", "ride",
  ]);
});

test("uses coupon date before payment date and sends missing dates to the end", () => {
  const rides = [
    { _id: "unknown", paidAt: "incorrect" },
    { _id: "coupon", couponAppliedAt: "2026-11-09", paymentId: { paidAt: "2026-11-12" } },
  ];
  const entries = billingHistory([], rides, [{ _id: "location", paidAt: "2026-11-10" }], "Paid");
  assert.deepEqual(entries.map(entry => entry.record._id), ["location", "coupon", "unknown"]);
  assert.equal(entries[1].date, "2026-11-09T00:00:00.000Z");
  assert.equal(entries[2].date, "");
});

test("retains pending and overdue filters separately from paid receipts", () => {
  const invoices = [
    { _id: "pending", status: "Pending", createdAt: "2026-10-06", paidAt: "2026-12-01" },
    { _id: "overdue", status: "Overdue", createdAt: "2026-10-04" },
    { _id: "paid", status: "Paid", createdAt: "2026-10-01" },
  ];
  const receipt = { _id: "ride", paidAt: "2026-10-03" };
  assert.deepEqual(billingHistory(invoices, [receipt], [], "Pending").map(entry => entry.date), ["2026-10-06T00:00:00.000Z"]);
  assert.deepEqual(billingHistory(invoices, [receipt], [], "Overdue").map(entry => entry.record._id), ["overdue"]);
  assert.deepEqual(billingHistory(invoices, [receipt], [], "Paid").map(entry => entry.record._id), ["ride", "paid"]);
});

test("formats valid dates in India and has a readable unknown-date fallback", () => {
  assert.match(formatBillingHistoryDate("2026-10-08T22:00:00Z"), /9 Oct 2026/);
  assert.equal(formatBillingHistoryDate("invalid"), "Date unavailable");
});
