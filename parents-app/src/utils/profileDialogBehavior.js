// Consume a map Back event exactly once; tab history must not run.
export function consumeProfileMapBack(event, dismiss) {
  if (event.defaultPrevented) return false;
  event.preventDefault();
  event.detail?.handle?.();
  event.stopImmediatePropagation();
  dismiss();
  return true;
}

// Guard fallback for the small interval between mounting and listener setup.
export function shouldBlockProfileTabBack(tab, profileMapOpen) {
  return tab === "profile" && profileMapOpen === true;
}

// Called only on an explicit confirmation click. Never send a delete request
// in AWS mode until the current challenge has a valid 6-digit code and expiry.
export function accountDeleteAction({ aws, challenge, code, expiresAt, now = Date.now() }) {
  if (!aws) return "legacy-delete";
  if (!challenge) return "request-code";
  if (!/^\d{6}$/.test(String(code || "")) || !Number.isFinite(expiresAt) ||
      !Number.isFinite(now) || expiresAt <= now) return "blocked";
  return "verify-delete";
}
