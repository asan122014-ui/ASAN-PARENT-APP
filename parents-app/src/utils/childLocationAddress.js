// Call only from the explicit child-pin confirmation, never on picker load or map movement.
export async function resolveConfirmedChildAddress({ coordinates, selectedAddress, lookup }) {
  const existing = typeof selectedAddress === "string" ? selectedAddress.trim() : "";
  if (existing) return existing;
  try {
    const address = await lookup(coordinates);
    if (typeof address === "string" && address.trim()) return address.trim();
  } catch {
    // A failed lookup must not block saving the selected pin or send it elsewhere.
  }
  return coordinates.lat.toFixed(6) + ", " + coordinates.lng.toFixed(6);
}
