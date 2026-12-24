// School tariff mirror for read-only estimates when the backend fare endpoint is not deployed.
// Copied from backend bookingPricing.js and commuteQuote.js at commit 0e3f1837; never use this for payments.
const round = (value) => Math.round(Number(value) * 100) / 100;
const CURRENT_PRICING_VERSION = '2026-11-v2';

function roundMonthlyTotal(value) {
  const paise = Math.round(Number(value) * 100);
  if (!Number.isSafeInteger(paise) || paise <= 0) throw new Error('Invalid monthly total');
  if (paise % 1000 === 0 || paise % 10000 === 9900) return paise / 100;
  // Prices ending in zero stay unchanged; otherwise use the next xx99 price.
  return (Math.ceil((paise + 100) / 10000) * 10000 - 100) / 100;
}

function quoteForDistance(distanceKm, vehicleType = "AUTO", childCount = 1, workingDays = 26, pricingVersion = CURRENT_PRICING_VERSION) {
  return calculateFare(distanceKm, vehicleType, childCount, workingDays, pricingVersion, 2);
}

function quoteSingleRiderForDistance(distanceKm, vehicleType, workingDays, legs) {
  if (legs !== 1 && legs !== 2) throw new Error("Invalid trip direction");
  return calculateFare(distanceKm, vehicleType, 1, workingDays, CURRENT_PRICING_VERSION, legs);
}

function calculateFare(distanceKm, vehicleType, childCount, workingDays, pricingVersion, legs) {
  const distance = Number(distanceKm);
  const days = Number(workingDays);
  const children = Number(childCount);
  if (!Number.isFinite(distance) || distance <= 0 || !Number.isInteger(children) || children < 1 || !Number.isInteger(days) || days < 1) throw new Error("Invalid pricing inputs");
  const normalizedVehicle = String(vehicleType).toUpperCase();
  if (![CURRENT_PRICING_VERSION, 'legacy'].includes(pricingVersion)) throw new Error('Unknown pricing version');
  const current = pricingVersion === CURRENT_PRICING_VERSION;
  const ratePerKm = normalizedVehicle === "VAN" ? (current ? 18 : 16) : normalizedVehicle === "AUTO" ? (current ? 16 : 14) : null;
  if (!ratePerKm) throw new Error("Vehicle type must be AUTO or VAN");
  const baseDistanceCharge = distance * legs * ratePerKm * days;
  const additionalChildCharge = Math.max(children - 1, 0) * 500;
  const platformFeeRate = current ? 0.05 : 0.02;
  const baseSubtotal = baseDistanceCharge + additionalChildCharge;
  const tax = 0;
  const discount = 0;
  const totalMonthly = current ? roundMonthlyTotal(baseSubtotal * (1 + platformFeeRate)) : round(baseSubtotal * (1 + platformFeeRate));
  const rideSubtotal = current ? round(totalMonthly / (1 + platformFeeRate)) : round(baseSubtotal);
  // Allocate the final paise to the fee so the displayed components always sum exactly.
  const platformFee = current ? round(totalMonthly - rideSubtotal) : round(baseSubtotal * platformFeeRate);
  const distanceCharge = round(rideSubtotal - additionalChildCharge);
  return { ...(current ? { pricingVersion } : {}), currency: "INR", vehicleType: normalizedVehicle, workingDays: days, childCount: children, ratePerKm, dailyDistanceCharge: round(distanceCharge / days), distanceCharge, additionalChildCharge, rideSubtotal, platformFeeRate, platformFee, tax, discount, totalMonthly };
}


const DAY_MS = 86400000;
const weekdayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export class CommuteQuoteInputError extends Error {}

function invalid(message) { throw new CommuteQuoteInputError(message); }

function dateOnlyInIndia(now) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const part = (type) => Number(parts.find((entry) => entry.type === type).value);
  return Date.UTC(part("year"), part("month") - 1, part("day"));
}

function point(value) {
  if (!Number.isFinite(value?.lat) || !Number.isFinite(value?.lng) || Math.abs(value.lat) > 90 || Math.abs(value.lng) > 180) {
    invalid("Confirm your pickup and destination on the map.");
  }
  return { lat: value.lat, lng: value.lng };
}

export function commuteServiceDays(startDate, period, days, now = new Date()) {
  if (typeof startDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) invalid("Choose a valid start date.");
  const parsed = new Date(startDate + "T00:00:00Z");
  const start = parsed.getTime();
  const today = dateOnlyInIndia(now);
  if (!Number.isFinite(start) || parsed.toISOString().slice(0, 10) !== startDate || start < today || start > today + 366 * DAY_MS) {
    invalid("Choose a start date from today through the next year.");
  }
  if (period !== "weekly" && period !== "monthly") invalid("Choose a valid booking period.");
  if (!Array.isArray(days) || days.length < 1 || days.length > 7 || days.some((d) => !weekdayNames.includes(d)) || new Set(days).size !== days.length) {
    invalid("Choose at least one valid ride day.");
  }
  const y = parsed.getUTCFullYear();
  const m = parsed.getUTCMonth();
  const d = parsed.getUTCDate();
  const end = period === "weekly" ? start + 7 * DAY_MS : Date.UTC(y, m + 1, Math.min(d, new Date(Date.UTC(y, m + 2, 0)).getUTCDate()));
  const selected = new Set(days);
  let workingDays = 0;
  for (let day = start; day < end; day += DAY_MS) {
    if (selected.has(weekdayNames[new Date(day).getUTCDay()])) workingDays += 1;
  }
  return { workingDays, startDate, lastDate: new Date(end - DAY_MS).toISOString().slice(0, 10) };
}

export async function calculateCommuteQuote(input, getRoute, now = new Date()) {
  const { mode, period, direction, vehicleType, startDate, days } = input || {};
  if (!["office", "tuition"].includes(mode)) invalid("Select Office or Tuition.");
  if (mode === "tuition" && period !== "monthly") invalid("Tuition is monthly only.");
  if (!["one-way", "return"].includes(direction)) invalid("Choose Only pickup or Pickup and drop.");
  if (!["AUTO", "VAN"].includes(vehicleType)) invalid("Choose Auto or Van.");
  const schedule = commuteServiceDays(startDate, period, days, now);
  const pickup = point(input.pickupCoordinates);
  const dropoff = point(input.dropoffCoordinates);
  const route = await getRoute(pickup, dropoff);
  const legs = direction === "return" ? 2 : 1;
  const pricing = quoteSingleRiderForDistance(route.distanceMeters / 1000, vehicleType, schedule.workingDays, legs);
  const { totalMonthly, childCount: _childCount, additionalChildCharge: _additionalChildCharge, ...quote } = pricing;
  return {
    mode, period, direction, ...schedule,
    route: { distanceMeters: route.distanceMeters, dailyDistanceMeters: route.distanceMeters * legs },
    quote: { ...quote, total: totalMonthly },
  };
}
