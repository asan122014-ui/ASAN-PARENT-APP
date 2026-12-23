export const SCHOOL_QUOTE_SECONDS = 15 * 60;

// Use the server-supplied expiry, never restart a timer from page visibility.
export function schoolQuoteRemainingSeconds(expiresAt, now = Date.now()) {
  const expires = typeof expiresAt === "string" ? Date.parse(expiresAt) : NaN;
  if (!Number.isFinite(expires) || !Number.isFinite(now)) return 0;
  return Math.min(SCHOOL_QUOTE_SECONDS, Math.max(0, Math.ceil((expires - now) / 1000)));
}

export function formatSchoolQuoteCountdown(seconds) {
  const value = Number.isFinite(seconds) ? Math.max(0, Math.min(SCHOOL_QUOTE_SECONDS, Math.floor(seconds))) : 0;
  return String(Math.floor(value / 60)).padStart(2,"0") + ":" + String(value % 60).padStart(2,"0");
}
