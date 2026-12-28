export function schoolServicePeriod(startDate) {
  if (!startDate) return null;
  const startsAt = new Date(startDate);
  if (!Number.isFinite(+startsAt)) return null;
  const endsAt = new Date(startsAt);
  const day = endsAt.getUTCDate();
  endsAt.setUTCDate(1);
  endsAt.setUTCMonth(endsAt.getUTCMonth() + 1);
  const last = new Date(endsAt);
  last.setUTCMonth(last.getUTCMonth() + 1, 0);
  endsAt.setUTCDate(Math.min(day, last.getUTCDate()));
  return { startsAt, endsAt };
}
export const serviceDateLabel = value => {
  const time = value ? new Date(value) : null;
  return time && Number.isFinite(+time) ? time.toLocaleDateString("en-IN", {timeZone:"Asia/Kolkata",day:"numeric",month:"short",year:"numeric"}) : "Not available";
};
// Monthly service end values are exclusive cutoffs. Display the preceding
// calendar day as the final service date without changing the cutoff itself.
export function serviceLastDateLabel(end) {
  if (!end) return "Not available";
  const last = new Date(end);
  if (!Number.isFinite(+last)) return "Not available";
  last.setUTCDate(last.getUTCDate() - 1);
  return serviceDateLabel(last);
}
export const servicePeriodLabel = (start, end) => `${serviceDateLabel(start)} - ${serviceLastDateLabel(end)}`;
