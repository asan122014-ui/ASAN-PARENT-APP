// Display-only breakdown. Add any future charge to this row list so the
// rendered amount and subtotal always come from the same components.
const toPaise = value => {
  const paise = Math.round(Number(value ?? 0) * 100);
  return Number.isSafeInteger(paise) && paise >= 0 ? paise : 0;
};

export function monthlyRideChargeRows(quote = {}) {
  const q = quote ?? {};
  const rows = [{ key: "distanceCharge", label: "Transport charge", paise: toPaise(q.distanceCharge) }];
  const add = (key, label, value, sign = 1) => {
    const paise = toPaise(value);
    if (paise > 0) rows.push({ key, label, paise: sign * paise });
  };
  add("additionalChildCharge", "Additional child charge", q.additionalChildCharge);
  add("platformFee", `Platform fee (${Math.round(Number(q.platformFeeRate || 0) * 100)}%)`, q.platformFee);
  add("tax", "Tax", q.tax);
  add("discount", "Discount", q.discount, -1);
  return rows;
}

export const sumMonthlyRideCharges = rows => rows.reduce((sum, row) => sum + row.paise, 0) / 100;
