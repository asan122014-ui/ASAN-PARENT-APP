// Never display success unless the server confirms this exact booking was cancelled.
export async function cancelSchoolBooking(api, bookingId) {
  if (typeof bookingId !== "string" || !bookingId) throw new Error("Invalid booking ID");
  const { data } = await api.put(`/bookings/mine/${encodeURIComponent(bookingId)}/cancel`);
  if (data?.success !== true || data.data?._id !== bookingId || data.data?.status !== "cancelled") {
    throw new Error("Cancellation was not confirmed. Refresh and try again.");
  }
  return data.data;
}
