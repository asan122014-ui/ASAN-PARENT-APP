import { isCurrentBooking } from "./bookingVisibility.js";

const key = value => String(value ?? "").normalize("NFKC").trim().replace(/\s+/gu, " ").toLocaleLowerCase("en-IN");
const id = value => {
  const normalized = String(value?._id ?? value ?? "");
  return /^[a-f0-9]{24}$/i.test(normalized) ? normalized : "";
};
const paymentConfirmed = booking => Boolean(booking.paidAt || booking.couponAppliedAt ||
  ["PAID", "WAIVED"].includes(booking.paymentId?.status));
const time = value => value ? new Date(value).getTime() : NaN;

function childrenFor(booking) {
  return booking.children?.length ? booking.children : booking.child ? [booking.child] : [];
}

function childKeys(booking) {
  const keys = new Set();
  for (const value of [booking.childId, ...(Array.isArray(booking.childIds) ? booking.childIds : [])]) {
    const childId = id(value);
    if (childId) keys.add(`id:${childId.toLowerCase()}`);
  }
  for (const child of childrenFor(booking)) {
    const name = key(child?.name), school = key(child?.school);
    if (name && school) keys.add(`snapshot:${JSON.stringify([name, school])}`);
  }
  return keys;
}

function endedOn(booking, now) {
  return booking.status === "expired" || (booking.status === "active" && time(booking.serviceEndsAt) <= now);
}

function latestDate(booking) {
  return [booking.serviceEndsAt, booking.serviceStartsAt, booking.createdAt]
    .map(time)
    .find(Number.isFinite) ?? -Infinity;
}

// Finished rides are never put back in Home's live/current booking list.
export function selectHomeRenewals(bookings, now = Date.now()) {
  const rows = Array.isArray(bookings) ? bookings.filter(Boolean) : [];
  const renewedSources = new Set(rows.map(booking => id(booking.renewedFromBookingId)).filter(Boolean).map(x => x.toLowerCase()));
  const covered = new Set(rows.filter(booking => isCurrentBooking(booking, now)).flatMap(booking => [...childKeys(booking)]));
  const candidates = rows.filter(booking => id(booking._id) && endedOn(booking, now) &&
    (booking.paidAt || booking.couponAppliedAt)).sort((a, b) => latestDate(b) - latestDate(a));
  const due = [];
  for (const booking of candidates) {
    const children = childKeys(booking);
    if (!children.size) continue;
    const superseded = [...children].some(child => covered.has(child));
    for (const child of children) covered.add(child);
    if (superseded || renewedSources.has(id(booking._id).toLowerCase()) ||
        booking.renewalDecision === "end" || !String(booking.assignedDriverId ?? "").trim()) continue;
    due.push(booking);
  }
  return due;
}

export function getHomePaymentAction(booking) {
  const bookingId = id(booking?._id);
  if (!bookingId) return null;
  const to = `/booking-payment/${bookingId}`;
  if (booking.status === "awaiting_payment") {
    const isRenewal = Boolean(id(booking.renewedFromBookingId));
    if (isRenewal && paymentConfirmed(booking)) return { to, label: "View payment and service dates" };
    return { to, label: isRenewal ? "Pay renewal" : "Pay monthly price" };
  }
  if (["active", "expired"].includes(booking.status) || booking.paidAt || booking.couponAppliedAt) {
    return { to, label: "View payment and service dates" };
  }
  return null;
}
