import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { monthlyRideChargeRows, sumMonthlyRideCharges } from "./monthlyRideChargeRows.js";

test("displayed monthly ride subtotal includes the platform fee exactly", () => {
 const quote = { distanceCharge: 2570.48, platformFee: 128.52, platformFeeRate: 0.05, rideSubtotal: 2570.48, totalMonthly: 2699 };
 const rows = monthlyRideChargeRows(quote);
 assert.deepEqual(rows.map(row => row.label), ["Transport charge", "Platform fee (5%)"]);
 assert.equal(sumMonthlyRideCharges(rows), 2699);
});

test("additional child charges, taxes and discounts are included with the correct signs", () => {
 const rows = monthlyRideChargeRows({ distanceCharge: "100.01", additionalChildCharge: 500, platformFee: 30.01, platformFeeRate: .05, tax: 15.32, discount: 20.11 });
 assert.deepEqual(rows.map(row => row.key), ["distanceCharge", "additionalChildCharge", "platformFee", "tax", "discount"]);
 assert.equal(sumMonthlyRideCharges(rows), 625.23);
});

test("zero optional charges are omitted and future displayed charge rows are included", () => {
 const rows = monthlyRideChargeRows({ distanceCharge: 100, platformFee: 0, tax: 0, discount: 0 });
 assert.equal(rows.length, 1);
 assert.equal(sumMonthlyRideCharges([...rows, { key: "futureFee", label: "Future fee", paise: 1250 }]), 112.5);
});

test("monthly ride subtotal follows the divider and coupon receipt omits the duplicate amount", () => {
 const source = readFileSync(new URL("../pages/main/BookingPayment.jsx", import.meta.url), "utf8");
 const start = source.indexOf("{chargeRows.map(");
 const end = source.indexOf("details.locationPayments?.length > 0", start);
 assert.ok(start >= 0 && end > start);
 const section = source.slice(start, end);
 const divider = section.indexOf('border-t border-[#E9DFCE]');
 const subtotal = section.indexOf("Ride subtotal");
 assert.ok(divider > 0 && subtotal > divider);
 assert.ok(section.indexOf("Paid this month") > subtotal);
 assert.ok(!section.includes("Covered by coupon"));
 assert.match(section, /\{waived \? <p[^>]*>Amount collected: ₹0\.00<\/p> : <div/);
 assert.ok(section.includes("money(sumMonthlyRideCharges(chargeRows))"));
 assert.ok(section.includes("money(monthlyRide?.amountPaid || payment?.amount)"));
});
