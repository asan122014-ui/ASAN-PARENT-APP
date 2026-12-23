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
export const servicePeriodLabel = (start, end) => `${serviceDateLabel(start)} - ${serviceDateLabel(end)}`;
