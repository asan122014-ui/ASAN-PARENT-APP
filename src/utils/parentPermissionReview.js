export const parentPermissionReviewKey = "asanrides_parent_permissions_reviewed_v15";
export function hasReviewedParentPermissions(storage) {
  try { return storage.getItem(parentPermissionReviewKey) === "true"; }
  catch { return false; }
}
export function recordParentPermissionReview(storage) {
  try { storage.setItem(parentPermissionReviewKey, "true"); return true; }
  catch { return false; }
}

// Only invoked after explicit terms acceptance on Android. The OS owns each
// permission decision. Never read contacts or location data during onboarding.
export async function requestAutomaticParentPermissions({ location, push, isActive = () => true }) {
  if (!isActive()) return;
  try {
    const current = await location.checkLocation();
    if (isActive() && current.granted !== true) await location.requestLocation();
  } catch { /* Denial or unavailable location must not block onboarding. */ }
  if (!isActive()) return;
  try {
    const current = await push.checkPermissions();
    if (isActive() && ["prompt", "prompt-with-rationale"].includes(current.receive)) await push.requestPermissions();
  } catch { /* Notifications are optional; continue even if unavailable. */ }
}
