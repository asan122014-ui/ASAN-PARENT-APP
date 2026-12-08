const LARGE_AREA = /^(?:india|telangana|andhra pradesh|karnataka|maharashtra|tamil nadu|kerala|delhi|[a-z ]+\s+district)(?:\s+\d{6})?$/i;
const LOCAL_AREA = /\b(?:colony|nagar|enclave|layout|village|sector|basti|extension)\b/i;
const UNIT_OR_STREET = /\b(?:flat|plot|door|house|apartment|apartments|building|tower|block|floor|lane|street|road|rd|ward|mandal|municipal corporation)\b/i;

export function homeAreaLabel(address) {
  if (typeof address !== "string" || !address.trim()) return "Choose your pickup address";

  // Older accounts have a formatted address rather than structured neighbourhood data.
  // Only show a place-sized part here; keep house numbers and the full address in the picker.
  const parts = address.split(",").map((part) => part.trim()).filter(Boolean);
  const candidates = parts.filter((part) =>
    part.length <= 42 && /\p{L}/u.test(part) && !LARGE_AREA.test(part) &&
    !UNIT_OR_STREET.test(part) && !/\d/.test(part));
  const neighbourhood = candidates.find((part) => LOCAL_AREA.test(part));
  if (neighbourhood) return neighbourhood;
  return parts.length > 1 ? candidates[0] || "Saved pickup address" : "Saved pickup address";
}
