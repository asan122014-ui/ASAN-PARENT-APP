// Local booking screens take priority over leaving the route.
export function schoolBookingBackAction({ step, mapMode, loading }) {
  if (mapMode) return "close-map";
  if (loading) return "wait";
  if (step === 2) return "edit-details";
  return "dashboard";
}
