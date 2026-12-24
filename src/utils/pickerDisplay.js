import { isValidPreferredStartDate } from "./preferredStartDate.js";
import { timePartsFrom24 } from "./commuteTime.js";

export function formatPickerDate(value) {
  if (!isValidPreferredStartDate(value)) return "dd/mm/yyyy";
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}

export function formatPickerTime(value, fallbackPeriod = "AM") {
  const { hour, minute, period } = timePartsFrom24(value, fallbackPeriod);
  return hour ? `${hour.padStart(2, "0")}:${minute} ${period}` : `HH:MM ${period}`;
}
