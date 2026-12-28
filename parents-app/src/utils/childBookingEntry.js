import { readBookingHistoryForWarning } from "./duplicateRideWarning.js";

const text = value => typeof value === "string" ? value.trim() : "";
const normalized = value => text(value).normalize("NFKC").replace(/\s+/gu, " ").toLocaleLowerCase("en-IN");
const id = value => typeof value === "string" ? value : text(value?._id);
const safeId = value => typeof value === "string" && /^[a-f0-9]{24}$/.test(value);
const terminal = new Set(["cancelled", "expired"]);
const cancellable = new Set(["awaiting_driver", "driver_searching", "awaiting_payment"]);
const hasAssignedRide = child => child.status === "onboard" || Boolean(child.driverId || child.activeBookingId);
function belongsToChild(child, booking) {
  const ids = [booking.childId, ...(Array.isArray(booking.childIds) ? booking.childIds : [])].map(id).filter(Boolean);
  if (ids.includes(child._id)) return true;
  // Legacy entries can omit child IDs; an editable name match warns but cannot authorize cancellation.
  if (ids.length) return false;
  const snapshots = booking.children?.length ? booking.children : [booking.child];
  return snapshots.some(row => normalized(child.name) && normalized(child.school) &&
    normalized(row?.name) === normalized(child.name) && normalized(row?.school) === normalized(child.school));
}

export function childBookingAction(child, bookings, now = Date.now()) {
  if (!safeId(child?._id || "") || !Array.isArray(bookings)) throw Error("Unable to verify this child's ride status.");
  if (bookings.some(row => !row || typeof row.status !== "string")) throw Error("Unable to verify this child's ride status.");
  const matches = bookings.filter(row => belongsToChild(child, row));
  const open = matches.filter(row => !terminal.has(row.status) &&
    !(row.status === "active" && row.serviceEndsAt && Number.isFinite(Date.parse(row.serviceEndsAt)) && Date.parse(row.serviceEndsAt) <= now));
  if (hasAssignedRide(child) || open.some(row => row.status === "active")) return { kind: "active" };
  if (child.accountSource === "institute" || child.instituteId) return { kind: "blocked" };
  if (!open.length) return { kind: "book" };
  if (open.length !== 1) return { kind: "blocked" };
  const booking = open[0];
  const ids = [booking.childId, ...(Array.isArray(booking.childIds) ? booking.childIds : [])].map(id);
  const requestStatus = booking.status === "awaiting_payment" ? "Assigned" : "Pending";
  if (!ids.includes(child._id) || !safeId(booking._id || "") || !cancellable.has(booking.status) ||
    booking.driverRequestId?.status !== requestStatus || booking.paidAt || booking.couponAppliedAt || booking.paymentId) return { kind: "blocked" };
  return { kind: "pending", bookingId: booking._id, shared: new Set(ids.filter(Boolean)).size > 1 || (booking.children?.length || 0) > 1 };
}

// The cached parent id only selects the family URL; the server verifies ownership
// against the authenticated parent session. Never trust cached child details.
export function readCurrentParentId(storage) {
  try {
    const parentId = JSON.parse(storage.getItem("parent") || "{}")?._id;
    if (safeId(parentId || "")) return parentId;
  } catch { /* Fail closed if the current family identity is unavailable. */ }
  throw Error("Unable to verify your parent account.");
}

export async function readSelectedChild(api, childId, {parentId, ...options} = {}) {
  if (!safeId(childId || "") || !safeId(parentId || "")) throw Error("Invalid child or parent.");
  // Reuse the authenticated family route that renders the Children list and
  // verifies each member's ownership, rather than the separate single-child route.
  const { data } = await api.get(`/children/parent/${encodeURIComponent(parentId)}`, { timeout: 10000, ...options });
  if (data?.success !== true || !Array.isArray(data.data)) throw Error("Unable to load this child.");
  if (data.data.some(row => !row || row.parentId !== parentId || !safeId(row._id || ""))) throw Error("Unable to verify family ownership.");
  const matches = data.data.filter(row => row._id === childId);
  if (matches.length !== 1) throw Error("Unable to load this child.");
  return matches[0];
}

export async function inspectSelectedChildBooking(api, childId, options = {}) {
  const child = await readSelectedChild(api, childId, options);
  // The fresh family record already proves an active/assigned ride. Do not
  // reject this known state just because the unrelated booking history failed.
  if (hasAssignedRide(child)) return { child, action: { kind: "active" } };
  if (child.accountSource === "institute" || child.instituteId) return { child, action: { kind: "blocked" } };
  const rows = await readBookingHistoryForWarning(api, {signal:options.signal});
  return { child, action: childBookingAction(child, rows) };
}

export async function checkSelectedChildBooking(api, childId, options = {}) {
  return (await inspectSelectedChildBooking(api, childId, options)).action;
}

export async function cancelKeepingSavedChildren(api, bookingId, expectedClosedOffer) {
  if (!safeId(bookingId || "")) throw Error("Invalid booking.");
  // The deployed canonical cancellation contract explicitly retains saved child profiles.
  const path = `/bookings/mine/${encodeURIComponent(bookingId)}/cancel`;
  const { data } = expectedClosedOffer ? await api.put(path, {expectedClosedOffer}) : await api.put(path);
  if (data?.success !== true || data.data?._id !== bookingId || data.data?.status !== "cancelled" ||
      !Array.isArray(data.removedChildIds) || data.removedChildIds.length !== 0) throw Error("Cancellation was not confirmed. Refresh your bookings.");
  return data.data;
}

const point = value => {
  if (!value || value.lat == null || value.lat === "" || value.lng == null || value.lng === "") return null;
  const lat = Number(value.lat), lng = Number(value.lng);
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? {lat, lng} : null;
};
function time(value) {
  const source = text(value);
  if (/^([01]\d|2[0-3]):[0-5]\d$/.test(source)) return source;
  const match = /^(0?[1-9]|1[0-2]):([0-5]\d)\s*(AM|PM)$/i.exec(source);
  return match ? String(Number(match[1]) % 12 + (match[3].toUpperCase() === "PM" ? 12 : 0)).padStart(2, "0") + ":" + match[2] : "";
}
export function selectedChildBookingDetails(child) {
  if (!safeId(child?._id || "")) throw Error("Unable to load this child.");
  return {
    children: [{name: text(child.name), age: child.age ?? "", school: text(child.school), grade: text(child.grade), gender: text(child.gender), section: text(child.section)}],
    school: text(child.school),
    route: {pickup:text(child.pickupLocation),dropoff:text(child.dropoffLocation),pickupCoordinates:point(child.location),dropoffCoordinates:point(child.dropLocationCoords),pickupTime:time(child.pickupTime),schoolPickupTime:time(child.eveningPickup),distanceMeters:null,distanceKm:"",durationMinutes:""},
    vehicleType: "AUTO", driverChoice: "", driverId: "",
  };
}
