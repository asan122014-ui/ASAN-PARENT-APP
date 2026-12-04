import { Capacitor } from "@capacitor/core";
import "./appViewport.css";

const doc = document.documentElement;
const isiOS = Capacitor.getPlatform() === "ios" ||
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

if (isiOS) {
  doc.classList.add("asan-ios-frame");

  // Keep the frame within the visible area when iOS opens the keyboard.
  // Don't interfere with pinch zoom or resize merely because a browser bar moved.
  const viewport = window.visualViewport;
  const syncViewport = () => {
    const active = document.activeElement;
    const editing = active?.matches("input:not([readonly]), textarea:not([readonly]), [contenteditable=true]");
    const usableViewport = viewport && Math.abs(viewport.scale - 1) < 0.02 && editing &&
      window.innerHeight - viewport.height > 100;
    for (const [name, value] of [
      ["--asan-visible-height", usableViewport ? viewport.height : null],
      ["--asan-visible-top", usableViewport ? viewport.offsetTop : null],
    ]) {
      if (value == null) doc.style.removeProperty(name);
      else doc.style.setProperty(name, value + "px");
    }
    doc.toggleAttribute("data-asan-keyboard", Boolean(usableViewport));
  };
  viewport?.addEventListener("resize", syncViewport);
  viewport?.addEventListener("scroll", syncViewport);
  window.addEventListener("resize", syncViewport);
  document.addEventListener("focusin", syncViewport);
  document.addEventListener("focusout", () => requestAnimationFrame(syncViewport));
  syncViewport();
}

function getAppScrollHost() {
  return isiOS ? document.getElementById("asan-app-scroll") : null;
}

export function scrollAppTo(options) {
  const host = getAppScrollHost();
  if (host) host.scrollTo(options);
  else window.scrollTo(options);
}

export function lockAppScroll() {
  const host = getAppScrollHost() || document.body;
  const previous = host.style.overflow;
  host.style.overflow = "hidden";
  return () => { host.style.overflow = previous; };
}
