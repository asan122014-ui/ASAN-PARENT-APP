export const parentPermissionReviewKey = "asanrides_parent_permissions_reviewed_v15";
export function hasReviewedParentPermissions(storage) {
  try { return storage.getItem(parentPermissionReviewKey) === "true"; }
  catch { return false; }
}
export function recordParentPermissionReview(storage) {
  try { storage.setItem(parentPermissionReviewKey, "true"); return true; }
  catch { return false; }
}
