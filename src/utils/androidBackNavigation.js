const pathOf = raw => String(raw || "/").split(/[?#]/,1)[0].replace(/\/+$/g,"").toLowerCase() || "/";
export function androidBackDestination({ pathname, signedIn, activeTab, onboarding = false }) {
  const path=pathOf(pathname);
  if (onboarding) return {kind:"exit-confirm"};
  if (!signedIn) return path === "/" || path === "/login" ? {kind:"exit-confirm"} : {kind:"route",to:"/"};
  // A persisted Home tab does not make a separate booking/payment route Home.
  if (path==="/app" && (!activeTab || activeTab==="home")) return {kind:"exit-confirm"};
  if (/^\/invoice\/[^/]+$/.test(path)) return {kind:"route",to:"/app?tab=billing",tab:"billing"};
  if (path==="/tracking") return {kind:"route",to:"/app?tab=trips",tab:"trips"};
  if (path==="/book-office") return {kind:"route",to:"/app?tab=home&ride=office",tab:"home"};
  if (path==="/book-tuition") return {kind:"route",to:"/app?tab=home&ride=tuition",tab:"home"};
  return {kind:"route",to:"/app?tab=home",tab:"home"};
}
export const EXIT_CONFIRM_MS = 3000;
export const BACK_DEBOUNCE_MS = 120;
export function shouldExitOnBack(last,now) {
  return Number.isFinite(last) && last > 0 && Number.isFinite(now) && now-last>=BACK_DEBOUNCE_MS && now-last<EXIT_CONFIRM_MS;
}
