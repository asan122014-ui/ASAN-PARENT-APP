import { useEffect, useState } from "react";
import { CircleUserRound, Clock, House, ReceiptText, UsersRound } from "lucide-react";
import { isKeyboardVisible } from "./keyboardVisibility.mjs";
import "./BottomNav.css";

const ITEMS = [
  { key: "home", icon: House, label: "Home" },
  { key: "trips", icon: Clock, label: "Trips" },
  { key: "children", icon: UsersRound, label: "Children" },
  { key: "billing", icon: ReceiptText, label: "Billing" },
  { key: "profile", icon: CircleUserRound, label: "Profile" },
];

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

  if (keyboardOpen) return null;

  return (
    <nav className="parent-bottom-nav" aria-label="Parent navigation">
      {ITEMS.map(({ key, icon: Icon, label }) => (
        <button
          key={key}
          type="button"
          className="parent-bottom-nav__item"
          aria-current={active === key ? "page" : undefined}
          onClick={() => setActive?.(key)}
        >
          <span className="parent-bottom-nav__icon" aria-hidden="true"><Icon size={20} strokeWidth={active === key ? 2.3 : 1.85} /></span>
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}
