import { bookingStatus } from "./bookingStatus.js";

function formatPickupTime(value) {
  const match = typeof value === "string" && /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  if (!match) return "";
  const hour = Number(match[1]);
  return (hour % 12 || 12) + ":" + match[2] + (hour < 12 ? " AM" : " PM");
}

export function schoolRideStatus(bookings, { loading, hasAssignedDriver } = {}) {
  const active = bookings?.find((booking) => booking.status === "active");
  if (active) {
    const { title, detail } = bookingStatus(active);
    const assigned = hasAssignedDriver || active.assignedDriverId || active.driverRequestId?.assignedDriverId;
    const pickupTime = formatPickupTime(active.route?.pickupTime);
    const school = active.children?.[0]?.school || active.child?.school;
    return {
      badge: assigned ? "Active" : "Waiting",
      caption: assigned ? "No trip in progress" : "Waiting for assignment",
      tone: assigned ? "green" : "amber",
      title,
      detail,
      schedule: pickupTime ? [`Scheduled pickup: ${pickupTime}`, typeof school === "string" && school].filter(Boolean).join(" · ") : "",
    };
  }

  const pending = bookings?.[0];
  if (pending) {
    const { title, detail } = bookingStatus(pending);
    const paymentDue = pending.status === "driver_accepted" || pending.status === "awaiting_payment";
    const needsAttention = pending.driverRequestId?.matchingStatus === "Exhausted" && !paymentDue;
    return {
      badge: paymentDue ? "Payment due" : needsAttention ? "Needs attention" : "Waiting",
      caption: paymentDue ? "Driver accepted" : needsAttention ? "No driver matched" : "Booking in progress",
      tone: "amber",
      title,
      detail,
    };
  }

  if (loading) return {
    badge: "Checking", caption: "Updating trip information", tone: "neutral",
    title: "Checking ride status", detail: "Your current school ride will appear here.",
  };
  if (hasAssignedDriver) return {
    badge: "Ready", caption: "Driver assigned", tone: "green",
    title: "No live ride right now", detail: "You'll see journey progress here when the driver starts your school ride.",
  };
  return {
    badge: "Not started", caption: "No trip in progress", tone: "neutral",
    title: "No live ride right now", detail: "Your school trip will appear here when it starts.",
  };
}
