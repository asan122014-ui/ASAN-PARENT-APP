const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata",
});

function firstValidDate(...values) {
  for (const value of values) {
    if (typeof value !== "string" || !value.trim()) continue;
    const timestamp = Date.parse(value);
    if (Number.isFinite(timestamp)) return { timestamp, date: new Date(timestamp).toISOString() };
  }
  return { timestamp: -Infinity, date: "" };
}

export function formatBillingHistoryDate(date) {
  const parsed = firstValidDate(date);
  return parsed.date ? dateFormatter.format(parsed.timestamp) : "Date unavailable";
}

export function billingHistory(invoices, paidBookings, paidLocationChanges, filter = "All") {
  const selected = invoices
    .filter(invoice => filter === "All" || invoice.status === filter)
    .map(record => ({
      type: "invoice", record,
      ...firstValidDate(record.status === "Paid" ? record.paidAt : null, record.createdAt),
    }));

  if (filter === "All" || filter === "Paid") {
    for (const record of paidBookings) {
      const paymentDate = record.couponAppliedAt
        ? firstValidDate(record.couponAppliedAt, record.paymentId?.paidAt, record.paidAt)
        : firstValidDate(record.paymentId?.paidAt, record.paidAt);
      selected.push({ type: "ride", record, ...paymentDate });
    }
    for (const record of paidLocationChanges) {
      selected.push({ type: "location", record, ...firstValidDate(record.paidAt) });
    }
  }

  // Stable ties preserve source order, and unknown dates stay below dated records.
  return selected.sort((a, b) => a.timestamp === b.timestamp ? 0 : b.timestamp - a.timestamp);
}
