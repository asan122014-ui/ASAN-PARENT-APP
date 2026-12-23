import {cancelSchoolBooking} from "./requestCancellation.js";
import {previousBookingDetails} from "./previousBooking.js";
import {isValidPreferredStartDate} from "./preferredStartDate.js";
import {schoolServicePeriod} from "./schoolServicePeriod.js";

export function canReplaceDriverRequest(booking) {
  return Boolean(booking?._id && ["awaiting_driver","driver_searching"].includes(booking.status) &&
    !booking.paidAt && !booking.couponAppliedAt && !booking.paymentId &&
    booking.driverRequestId?.status !== "Cancelled");
}

export function replacementDetails(booking, now = Date.now()) {
  if (booking?.status !== "cancelled" || !booking._id) return null;
  const details = previousBookingDetails([booking]);
  if (!details) return null;
  const previousDriverId = details.driverId;
  const date = typeof booking.startDate === "string" ? booking.startDate.slice(0, 10) : "";
  const startDate = isValidPreferredStartDate(date) && +schoolServicePeriod(date).endsAt > now ? date : "";
  return {...details, driverChoice:"", driverId:"", previousDriverId, startDate};
}

export function isReplacementDriverAllowed(driverId, previousDriverId) {
  const normalize = value => String(value || "").trim().toUpperCase();
  return !normalize(previousDriverId) || normalize(driverId) !== normalize(previousDriverId);
}

export async function withdrawForDriverReplacement(api, bookingId) {
  const booking = await cancelSchoolBooking(api, bookingId);
  return booking;
}
