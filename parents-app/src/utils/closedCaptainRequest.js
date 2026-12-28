// Only a server-confirmed unpaid, non-assigned request can expose these actions.
// The backend derives closedOffer from the latest issued offer's immutable receipt.
const pending = new Set(['awaiting_driver', 'driver_searching']);
const known = new Set(['declined', 'expired']);
const validReference = value => typeof value === 'string' && /^[A-Z0-9][A-Z0-9-]{2,49}$/.test(value);
const validId = value => typeof value === 'string' && /^[a-f0-9]{24}$/.test(value);
export function closedCaptainRequest(booking) {
  const request = booking?.driverRequestId;
  if (!validId(booking?._id) || !pending.has(booking.status) || request?.status !== 'Pending' ||
    request.matchingStatus !== 'Exhausted' || booking.assignedDriverId || request.assignedDriverId ||
    booking.paidAt || booking.couponAppliedAt || booking.paymentId) return null;
  const offer = request.closedOffer;
  const verified = offer && known.has(offer.disposition) && Number.isSafeInteger(offer.generation) &&
    offer.generation > 0 && validReference(offer.driverRef);
  const kind = verified ? offer.disposition : 'closed';
  return {
    kind,
    title: kind === 'declined' ? 'Captain cancelled your request' : kind === 'expired' ? 'Captain request expired' : 'Captain request closed',
    detail: kind === 'declined' ? 'The Captain declined your ride request. You can cancel it or choose another Captain.' :
      kind === 'expired' ? 'The Captain did not respond in time. You can cancel this request or choose another Captain.' :
      'This request is no longer waiting for a Captain. You can cancel it or choose another Captain.',
    driverRef: verified ? offer.driverRef : '',
    expected: verified ? {generation: offer.generation, disposition: offer.disposition} : null,
  };
}
