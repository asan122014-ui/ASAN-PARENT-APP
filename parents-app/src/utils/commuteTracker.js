const dayFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function groupCommuteRequests(requests) {
  const pending = [], matched = [], closed = [];
  for (const item of Array.isArray(requests) ? requests : []) {
    if (!item?.id) continue;
    if (item.status === "Pending") pending.push(item);
    else if (item.status === "Assigned") matched.push(item);
    else if (item.status === "Cancelled" || item.status === "Rejected") closed.push(item);
  }
  return { pending, matched, closed };
}

export function commuteDateRange(start, end) {
  const parse = (value) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(value + "T00:00:00Z") : null;
  const first = parse(start), last = parse(end);
  if (!first || !last || !Number.isFinite(+first) || !Number.isFinite(+last) || +last < +first) return "";
  return dayFormat.format(first) + " to " + dayFormat.format(last);
}
