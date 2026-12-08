function coordinates(latitude, longitude) {
  if (latitude == null || longitude == null || latitude === "" || longitude === "") return null;
  const lat = Number(latitude);
  const lng = Number(longitude);
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
    ? { lat, lng }
    : null;
}

export function parentHomePoint(parent) {
  const stored = parent?.homeLocation?.coordinates;
  const [lng, lat] = Array.isArray(stored) ? stored : [];
  return coordinates(lat, lng) || coordinates(parent?.latitude, parent?.longitude);
}

export function mapLocation(place) {
  const point = coordinates(place?.latitude, place?.longitude);
  const address = typeof place?.address === "string" ? place.address.trim() : "";
  return point && address ? { address, point } : null;
}

export function homeLocationPayload(pin) {
  if (!pin?.address || !coordinates(pin.point?.lat, pin.point?.lng)) throw new Error("Choose a valid location on the map.");
  return { address: pin.address, latitude: pin.point.lat, longitude: pin.point.lng };
}

export function commuteDistance(distanceMeters, direction) {
  const value = Number(distanceMeters);
  if (!Number.isFinite(value) || value <= 0) return null;
  return { oneWayMeters: value, dailyMeters: direction === "return" ? value * 2 : value };
}

const kmFormat = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 3 });
export const formatRouteKm = (meters) => kmFormat.format(meters / 1000) + " km";
