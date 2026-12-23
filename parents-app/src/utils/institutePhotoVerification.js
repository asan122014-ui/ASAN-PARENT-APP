const id = value => typeof value === 'string' && /^[a-f0-9]{24}$/.test(value);
const dutyWindow = 3 * 60 * 60 * 1000;
const direction = Object.freeze({ morning: 'morning-drop', afternoon: 'afternoon-pickup' });

export function institutePhotoScope(child) {
  const parentId = child?.parentId?._id ?? child?.parentId;
  return id(parentId) && id(child?._id) && typeof child?.driverId === 'string' && child.driverId
    ? { parentId, childId: child._id, driverId: child.driverId }
    : null;
}

export function selectInstitutePhotoTrip(response, scope, now = Date.now()) {
  if (!scope || !id(scope.parentId) || !id(scope.childId) || !Number.isFinite(now) ||
      response?.success !== true || !Array.isArray(response.data) || response.data.length > 100 ||
      typeof response.pagination?.hasMore !== 'boolean') return null;
  // Page is newest-first by creation time. An incomplete page is usable only
  // if all older rows are already outside the active duty window.
  if (response.pagination.hasMore) {
    const lastAt = Date.parse(response.data.at(-1)?.createdAt);
    if (!Number.isFinite(lastAt) || lastAt > now - dutyWindow) return null;
  }
  const active = response.data.filter(trip => trip?.status === 'in_transit' &&
    trip.child?._id === scope.childId && trip.parent?._id === scope.parentId);
  if (active.length !== 1) return null;
  const trip = active[0];
  const startedAt = Date.parse(trip.startTime);
  if (!id(trip._id) || trip.id !== trip._id || !id(trip.trackingRunId) || !id(trip.instituteId) ||
      trip.driverId !== scope.driverId || trip.endTime !== null ||
      !Object.hasOwn(direction, trip.tripType) || !Number.isFinite(startedAt) ||
      startedAt > now || startedAt <= now - dutyWindow) return null;
  return { ...scope, tripId: trip._id, runId: trip.trackingRunId, instituteId: trip.instituteId,
    tripType: trip.tripType, phase: direction[trip.tripType] };
}

export function matchesVerifiedInstitutePhoto(response, ticket) {
  const trip = response?.data;
  return response?.success === true && response.message === 'Photo verified.' &&
    trip?._id === ticket.tripId && trip.tracking_run_id === ticket.runId &&
    trip.instituteId === ticket.instituteId && trip.parent === ticket.parentId &&
    trip.child === ticket.childId && trip.driverId === ticket.driverId &&
    trip.tripType === ticket.tripType && trip.status === 'in_transit';
}
