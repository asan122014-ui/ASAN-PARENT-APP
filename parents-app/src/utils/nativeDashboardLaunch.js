// Only called at JavaScript startup, after session restoration has settled.
export function prepareNativeDashboardLaunch({ isNative, storage, history }) {
  if (!isNative) return false;
  if (storage.getItem("asanrides_onboarding_completed") !== "true") return false;
  if (!storage.getItem("accessToken") || !storage.getItem("parent")) return false;

  // Preserve authentication and every saved profile/payment setting. Only
  // reset the two navigation preferences and the restored native URL.
  storage.setItem("activeTab", "home");
  storage.setItem("previousTab", "home");
  history.replaceState(null, "", "/app");
  return true;
}
