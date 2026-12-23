export const normalizeSavedDriverId = (value) => {
  const id = typeof value === "string" ? value.trim().toUpperCase() : "";
  return /^ASAN-[A-Z0-9]{6,24}$/.test(id) ? id : "";
};

export function savedDriverLabels(cachedIds, verifiedRows) {
  const names = new Map();
  for (const row of Array.isArray(verifiedRows) ? verifiedRows : []) {
    const id = normalizeSavedDriverId(row?.driverId);
    const name = typeof row?.name === "string" ? row.name.trim() : "";
    if (id && name) names.set(id, name);
  }
  const ids = [...new Set([...cachedIds.map(normalizeSavedDriverId), ...names.keys()].filter(Boolean))];
  return ids.map(id => ({ id, name: names.get(id) || "", label: names.has(id) ? `${id} (${names.get(id)})` : id }));
}
