export function normalizeRiderPhone(input) {
  if (typeof input !== "string" || input.length > 32) return "";
  const compact = input.trim().replace(/[ ()\u00A0\u202F-]/g, "");
  if (/^[1-9]\d{9}$/.test(compact)) return "+91" + compact;
  if (/^91[1-9]\d{9}$/.test(compact)) return "+" + compact;
  if (/^0[1-9]\d{9}$/.test(compact)) return "+91" + compact.slice(1);
  return /^\+[1-9]\d{7,14}$/.test(compact) ? compact : "";
}

export function riderFromContact(contact) {
  const name = Array.isArray(contact?.name)
    ? (contact.name.find((value) => typeof value === "string" && value.trim()) || "").trim().slice(0, 100)
    : "";
  const phones = Array.isArray(contact?.tel)
    ? [...new Set(contact.tel.map(normalizeRiderPhone).filter(Boolean))]
    : [];
  return { name, phones };
}
