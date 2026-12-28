import { closedCaptainRequest } from "./closedCaptainRequest.js";
import { serviceDateLabel } from "./schoolServicePeriod.js";
export function bookingStatus(booking, now = Date.now()) {
  const status = booking.status;
  if (status === "active" && booking.serviceStartsAt && +new Date(booking.serviceStartsAt) > now) return { title: "Service scheduled", detail: `Your monthly ride begins on ${serviceDateLabel(booking.serviceStartsAt)}.`, tone: "green" };
  if (["active", "expired", "cancelled"].includes(status)) {
    return status === "active" ? { title: "Service active", detail: "Your monthly ride service is ready. Upcoming journeys appear on Home.", tone: "green" }
      : { title: status === "cancelled" ? "Booking cancelled" : "Service ended", detail: "You can book another ride from Home.", tone: "amber" };
  }
  if (status === "driver_accepted" || status === "awaiting_payment") return { title: "Ready for payment", detail: `Driver ${booking.assignedDriverId || booking.driverRequestId?.assignedDriverId || "assigned"} accepted. Complete payment or apply an eligible coupon to activate your ride.`, tone: "green" };
  const closed = closedCaptainRequest(booking);
  if (closed) return { title: closed.title, detail: closed.detail, tone: "amber" };
  if (status === "driver_searching" && booking.driverRequestId?.dispatchMode === "nearby") {
    if (booking.driverRequestId.matchingStatus === "Exhausted") return { title: "No Captain accepted", detail: "You can cancel and retry with nearby Captains or choose a specific Captain.", tone: "amber" };
    if (booking.driverRequestId.matchingStatus === "Offered") return { title: "Waiting for a nearby Captain", detail: "Your request has been sent to nearby available Captains. The first Captain to accept will be assigned.", tone: "amber" };
  }
  if (booking.driverRequestId?.matchingStatus === "Exhausted") return { title: "Driver search needs attention", detail: booking.driverRequestId?.rejectionReason || "Review your request or choose another Captain.", tone: "amber" };
  if (status === "awaiting_driver") return { title: "Waiting for driver", detail: "Your selected driver has your request. We’ll notify you when they respond.", tone: "amber" };
  if (status === "driver_searching" && booking.driverRequestId?.matchingStatus === "Offered") return { title: "Waiting for driver", detail: "The ASAN Rides team selected a driver. Your request is awaiting their response.", tone: "amber" };
  if (status === "driver_searching") return { title: "Waiting for admin", detail: "The ASAN Rides team will select a driver. No payment is needed yet.", tone: "amber" };
  return { title: "Request received", detail: "Your booking is being processed. No payment is needed yet.", tone: "amber" };
}
