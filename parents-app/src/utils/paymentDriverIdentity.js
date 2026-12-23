export function paymentDriverIdentity(booking, driver) {
  const driverId = typeof booking?.assignedDriverId === "string" ? booking.assignedDriverId.trim() : "";
  const verifiedName = driverId && driver?.driverId === driverId && typeof driver.name === "string" ? driver.name.trim() : "";
  return { driverId: driverId || "Waiting for acceptance", name: verifiedName || (driverId ? "Name unavailable" : "Not assigned") };
}
