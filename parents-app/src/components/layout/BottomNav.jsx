import { useEffect, useState } from "react";
import { isKeyboardVisible } from "./keyboardVisibility.mjs";
import "./BottomNav.css";

const ITEMS = [
  { key: "home", label: "Home" },
  { key: "trips", label: "Trips" },
  { key: "billing", label: "Payments" },
  { key: "profile", label: "Profile" },
];

function NavIcon({ tab }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" focusable="false">
      {tab === "home" && (
        <>
          <path className="parent-bottom-nav__tint" d="M4.5 10.4 12 4l7.5 6.4v8.1a1.7 1.7 0 0 1-1.7 1.7H6.2a1.7 1.7 0 0 1-1.7-1.7z" />
          <path d="m2.8 11.8 8.3-7.1a1.4 1.4 0 0 1 1.8 0l8.3 7.1M9.2 20.2v-4.5a1.1 1.1 0 0 1 1.1-1.1h3.4a1.1 1.1 0 0 1 1.1 1.1v4.5" />
        </>
      )}
      {tab === "trips" && (
        <>
          <path d="M8.7 6.4h3.6a2.7 2.7 0 0 1 0 5.4H8.4a2.9 2.9 0 0 0 0 5.8h5.8" />
          <circle className="parent-bottom-nav__tint" cx="5.9" cy="6.4" r="2.7" />
          <path className="parent-bottom-nav__tint" d="M20.8 15.6c0 2.4-3.4 5.2-3.4 5.2s-3.4-2.8-3.4-5.2a3.4 3.4 0 1 1 6.8 0Z" />
          <path d="M17.4 15.6h.01" strokeWidth="2.2" />
        </>
      )}
      {tab === "billing" && (
        <>
          <path d="m4.8 7.6 11.5-3.2a1.8 1.8 0 0 1 2.2 1.3l.5 2" />
          <rect className="parent-bottom-nav__tint" x="3.1" y="7.5" width="17.8" height="12" rx="2.7" />
          <path d="M20.9 11.4h-4.4a2.1 2.1 0 1 0 0 4.2h4.4m-4.4-2.1h.01" />
        </>
      )}
      {tab === "profile" && (
        <>
          <circle className="parent-bottom-nav__tint" cx="12" cy="12" r="8.8" />
          <circle cx="12" cy="9.7" r="2.8" />
          <path d="M6.1 18.3c.9-2.1 3.1-3.5 5.9-3.5s5 1.4 5.9 3.5" />
        </>
      )}
    </svg>
  );
}

const TEXT_INPUT_TYPES = new Set(["text", "email", "password", "search", "tel", "url", "number"]);

function isEditing() {
  const field = document.activeElement;
  if (!field || field.readOnly || field.disabled || field.getAttribute("inputmode") === "none") return false;
  return field.isContentEditable || field.tagName === "TEXTAREA" ||
    (field.tagName === "INPUT" && TEXT_INPUT_TYPES.has(field.type));
}

function useKeyboardVisibility() {
  const [open, setOpen] = useState(() => window.__asanKeyboardVisible === true);

  useEffect(() => {
    const viewport = window.visualViewport;
    const keyboard = navigator.virtualKeyboard;
    let restingHeight = window.innerHeight;
    let restingWidth = window.innerWidth;
    let frame = 0;
    const update = () => {
      const editing = isEditing();
      if (!editing || Math.abs(window.innerWidth - restingWidth) > 30) {
        restingHeight = window.innerHeight;
        restingWidth = window.innerWidth;
      } else {
        restingHeight = Math.max(restingHeight, window.innerHeight);
      }
      const height = window.innerHeight;
      setOpen(isKeyboardVisible({
        nativeVisible: window.__asanKeyboardVisible,
        keyboardHeight: keyboard?.boundingRect?.height,
        editing,
        restingHeight,
        layoutHeight: height,
        visualHeight: viewport?.height ?? height,
        scale: viewport?.scale ?? 1,
      }));
    };
    const focusChanged = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    window.addEventListener("resize", update);
    window.addEventListener("asan-keyboard-visibility", update);
    viewport?.addEventListener("resize", update);
    keyboard?.addEventListener("geometrychange", update);
    document.addEventListener("focusin", focusChanged);
    document.addEventListener("focusout", focusChanged);
    update();
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", update);
      window.removeEventListener("asan-keyboard-visibility", update);
      viewport?.removeEventListener("resize", update);
      keyboard?.removeEventListener("geometrychange", update);
      document.removeEventListener("focusin", focusChanged);
      document.removeEventListener("focusout", focusChanged);
    };
  }, []);

  return open;
}

export default function BottomNav({ active, setActive }) {
  const keyboardOpen = useKeyboardVisibility();
  const activeItem = active === "children" ? "trips" : active;

  if (keyboardOpen) return null;

  return (
    <nav className="parent-bottom-nav" aria-label="Parent navigation">
      {ITEMS.map(({ key, label }) => (
        <button
          key={key}
          type="button"
          className="parent-bottom-nav__item"
          aria-current={activeItem === key ? "page" : undefined}
          onClick={() => setActive?.(key)}
        >
          <span className="parent-bottom-nav__icon" aria-hidden="true"><NavIcon tab={key} /></span>
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}
