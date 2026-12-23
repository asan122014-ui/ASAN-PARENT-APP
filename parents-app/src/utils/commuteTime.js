// Keep the existing AM/PM state model and the backend HH:mm contract.
export function time24({ hour, minute, period }) {
  if (!/^(?:[1-9]|1[0-2])$/.test(String(hour)) || !/^[0-5][0-9]$/.test(String(minute)) || !["AM", "PM"].includes(period)) return "";
  return String(Number(hour) % 12 + (period === "PM" ? 12 : 0)).padStart(2, "0") + ":" + minute;
}
export function timePartsFrom24(value, fallbackPeriod = "AM") {
  if (!/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(value)) return {hour:"", minute:"", period:fallbackPeriod === "PM" ? "PM" : "AM"};
  const [hour, minute] = value.split(":");
  const h = Number(hour);
  return {hour:String(h % 12 || 12), minute, period:h >= 12 ? "PM" : "AM"};
}
