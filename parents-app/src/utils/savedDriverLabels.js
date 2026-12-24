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

// Only active, owner-scoped child profiles returned by the authenticated
// family endpoint are eligible. Never infer assignment from a saved driver.
export function assignedChildrenForDriver(rows, parentId, driverId) {
  const id = normalizeSavedDriverId(driverId);
  if (!id || typeof parentId !== "string" || !parentId) return [];
  const children = new Map();
  for (const row of Array.isArray(rows) ? rows : []) {
    if (row?.parentId !== parentId || normalizeSavedDriverId(row.driverId) !== id ||
        row.isActive === false || row.deletedAt || typeof row._id !== "string" || !row._id) continue;
    const name = typeof row.name === "string" ? row.name.trim() : "";
    if (name && !children.has(row._id)) children.set(row._id, { id: row._id, name });
  }
  return [...children.values()].sort((a, b) => a.name.localeCompare(b.name));
}
