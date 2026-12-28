import {cancelKeepingSavedChildren} from "./childBookingEntry.js";
import {previousBookingDetails} from "./previousBooking.js";
import {isValidPreferredStartDate} from "./preferredStartDate.js";
import {schoolServicePeriod} from "./schoolServicePeriod.js";

export function canReplaceDriverRequest(booking) {
  return Boolean(booking?._id && ["awaiting_driver","driver_searching"].includes(booking.status) &&
    !booking.paidAt && !booking.couponAppliedAt && !booking.paymentId &&
    booking.driverRequestId?.status !== "Cancelled");
}

export function replacementDetails(booking, now = Date.now(), { keepCurrent = false } = {}) {
  if (keepCurrent ? !canReplaceDriverRequest(booking) : (booking?.status !== "cancelled" || !booking._id)) return null;
  const details = previousBookingDetails([booking]);
  if (!details) return null;
  const previousDriverId = details.driverId || String(booking.driverRequestId?.closedOffer?.driverRef || booking.driverRequestId?.assignedDriverId || "").trim().toUpperCase();
  const date = typeof booking.startDate === "string" ? booking.startDate.slice(0, 10) : "";
  const startDate = isValidPreferredStartDate(date) && +schoolServicePeriod(date).endsAt > now ? date : "";
  return {...details, driverChoice:"", driverId:"", previousDriverId, startDate};
}

export function isReplacementDriverAllowed(driverId, previousDriverId) {
  const normalize = value => String(value || "").trim().toUpperCase();
  return !normalize(previousDriverId) || normalize(driverId) !== normalize(previousDriverId);
}

export async function withdrawForDriverReplacement(api, bookingId, expectedClosedOffer) {
  const booking = await cancelKeepingSavedChildren(api, bookingId, expectedClosedOffer);
  return booking;
}

export function requestDriverIdentity(booking, verifiedDrivers = [], targetDriverId = "") {
  const driverId = String(booking?.assignedDriverId || booking?.driverRequestId?.assignedDriverId || booking?.requestedDriverId || booking?.driverRequestId?.closedOffer?.driverRef || targetDriverId || "").trim().toUpperCase();
  if (!driverId) return { driverId: "", name: "", label: "" };
  const row = verifiedDrivers.find(row => String(row?.driverId || "").trim().toUpperCase() === driverId);
  const name = typeof row?.name === "string" ? row.name.trim() : "";
  return { driverId, name, label: name ? driverId + " (" + name + ")" : driverId };
}

// Quote the exact saved route with the server's current map estimate and pricing.
// No cached payment, signature, request ID, or quote is reused.
export async function quoteReplacement(api, details, signal) {
  if (!details?.route?.pickupCoordinates || !details?.route?.dropoffCoordinates || !details.route.pickupTime || !details.route.schoolPickupTime) throw new Error("Review your saved route details before continuing.");
  const children = details.children.map(child => ({ ...child, school: details.school.trim() }));
  const { data } = await api.post("/bookings/quote", { children, child: children[0], vehicleType: details.vehicleType, workingDays: 26, route: details.route }, { signal, timeout: 20000 });
  if (data?.success !== true || !data.data?.quote || !data.data?.route) throw new Error("Unable to calculate a fresh monthly price.");
  return data.data;
}