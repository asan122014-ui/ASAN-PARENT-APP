import { CalendarDays, Clock3 } from "lucide-react";
import { formatPickerDate, formatPickerTime } from "../utils/pickerDisplay.js";
import "./NativePickerField.css";

// Keep the real date/time input and system picker, but do not rely on the
// WebView's locale-dependent rendering of native input segments.
export default function NativePickerField({ type, value, fallbackPeriod = "AM", className = "", ...inputProps }) {
  const text = type === "date" ? formatPickerDate(value) : formatPickerTime(value, fallbackPeriod);
  const Icon = type === "date" ? CalendarDays : Clock3;
  const openPicker = (event) => {
    if (typeof event.currentTarget.showPicker !== "function") return false;
    try { event.currentTarget.showPicker(); return true; }
    catch { return false; /* Older WebViews use the normal native input click instead. */ }
  };
  return (
    <span className={`asan-native-picker ${className}`} data-empty={!value}>
      <span className="asan-native-picker__display" aria-hidden="true">
        <span>{text}</span><Icon size={15} />
      </span>
      <input
        {...inputProps}
        className="asan-native-picker__input"
        type={type}
        value={value}
        lang={type === "time" ? "en-US" : "en-GB"}
        step={type === "time" ? 60 : undefined}
        onClick={openPicker}
        onKeyDown={(event) => {
          if ((event.key === "Enter" || event.key === " ") && openPicker(event)) event.preventDefault();
        }}
      />
    </span>
  );
}
