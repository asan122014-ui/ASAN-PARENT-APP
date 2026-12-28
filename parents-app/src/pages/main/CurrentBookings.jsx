import { isCurrentBooking } from '../../utils/bookingVisibility';
import { getHomePaymentAction, selectHomeRenewals } from '../../utils/homeRenewal';
import { bookingStatus as getStatus } from "../../utils/bookingStatus";
import ServiceRenewalPanel from '../../components/ServiceRenewalPanel';
import { Link, useNavigate } from "react-router-dom";
import { closedCaptainRequest } from "../../utils/closedCaptainRequest";
import { canReplaceDriverRequest, requestDriverIdentity, withdrawForDriverReplacement } from "../../utils/driverReplacement";
import { cancelSchoolBooking } from "../../utils/requestCancellation";
import { useCallback, useEffect, useRef, useState } from "react";
import { API } from "../../api/api";
import { AlertCircle, CheckCircle2, Clock3, RefreshCw, Route, X } from "lucide-react";

const canCancelStatuses = new Set(["awaiting_driver", "driver_searching", "awaiting_payment"]);

function CurrentBookings({ onBookingsChange } = {}) {
  const navigate = useNavigate();
  const [bookings, setBookings] = useState([]);
  const [verifiedDrivers, setVerifiedDrivers] = useState([]);
  const [renewals, setRenewals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [cancelId, setCancelId] = useState("");
  const [replacementMode, setReplacementMode] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [notice, setNotice] = useState("");
  const [cancelError, setCancelError] = useState("");
  const cancellationInFlight = useRef(false);
  const cancelledIds = useRef(new Set());

  const loadBookings = useCallback(async (quiet = false) => {
    API.get("/bookings/saved-drivers", { timeout: 10000 })
      .then(({ data }) => { if (data?.success && Array.isArray(data.data)) setVerifiedDrivers(data.data); })
      .catch(() => {});
    if (quiet) setRefreshing(true);
    try {
      const response = await API.get("/bookings/mine");
      const all = Array.isArray(response.data?.data) ? response.data.data.filter(booking => booking && !cancelledIds.current.has(booking._id)) : [];
      const current = all.filter(booking => isCurrentBooking(booking));
      setBookings(current);
      setRenewals(selectHomeRenewals(all));
      onBookingsChange?.(current);
      setError("");
    } catch (requestError) {
      setError(requestError?.response?.data?.message || "Unable to load your booking status.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [onBookingsChange]);

  useEffect(() => {
    const initialLoad = window.setTimeout(() => loadBookings(), 0);
    const refreshVisible = () => { if (document.visibilityState === "visible" && !cancellationInFlight.current) loadBookings(true); };
    const timer = window.setInterval(refreshVisible, 15000);
    window.addEventListener("asan:notification", refreshVisible);
    document.addEventListener("visibilitychange", refreshVisible);
    return () => {
      window.clearTimeout(initialLoad); window.clearInterval(timer);
      window.removeEventListener("asan:notification", refreshVisible);
      document.removeEventListener("visibilitychange", refreshVisible);
    };
  }, [loadBookings]);

  const cancelBooking = async (bookingId, replace = false, closed = null) => {
    if (cancellationInFlight.current) return;
    cancellationInFlight.current = true;
    setBusyId(bookingId);
    setCancelError("");
    try {
      if (closed?.expected) await withdrawForDriverReplacement(API, bookingId, closed.expected);
      else if (replace) await withdrawForDriverReplacement(API, bookingId);
      else if (closed) await withdrawForDriverReplacement(API, bookingId);
      else await cancelSchoolBooking(API, bookingId);
      cancelledIds.current.add(bookingId);
      setBookings(current => current.filter(booking => booking._id !== bookingId));
      setCancelId("");
      setReplacementMode(false);
      if (replace) { navigate(`/book-ride?from=${encodeURIComponent(bookingId)}&replaceDriver=1`); return; }
      setNotice("Booking request cancelled.");
      await loadBookings(true);
    } catch (requestError) {
      setCancelError(requestError?.response?.data?.message || requestError.message || "Unable to cancel this booking request.");
      await loadBookings(true);
    } finally {
      cancellationInFlight.current = false;
      setBusyId("");
    }
  };

  return (
    <section className="parent-home__bookings mt-6 rounded-[25px] border border-[#EBDCA9] bg-white p-4 shadow-[0_12px_32px_rgba(101,76,17,0.06)]" aria-label="Your rides">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[9px] font-extrabold uppercase tracking-[1.6px] text-[#B77D00]">Bookings & renewals</p>
          <h2 className="parent-home__booking-title mt-1 text-[19px] font-extrabold text-black">Your rides</h2>
        </div>
        <button type="button" onClick={() => loadBookings(true)} disabled={refreshing} className="parent-home__booking-refresh flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#EFE4D0] bg-[#FFF9EE] text-[#8C6A18] disabled:opacity-50" aria-label="Refresh booking status">
          <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} />
        </button>
      </div>

      {cancelError && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{cancelError}</p>}
      {notice && <p className="mt-3 rounded-[13px] bg-[#EEF8F1] px-3 py-2 text-[10px] font-bold text-[#2F7149]">{notice}</p>}
      {error && <p className="mt-3 flex items-start gap-2 rounded-[13px] bg-red-50 px-3 py-2 text-[10px] font-semibold text-red-700"><AlertCircle size={14} className="mt-0.5 shrink-0" />{error}</p>}

      {!loading && renewals.length > 0 && (
        <div className="mt-4 space-y-3" aria-label="Renewal payments">
          {renewals.map(booking => <ServiceRenewalPanel key={booking._id} booking={booking} homePayment />)}
        </div>
      )}

      {loading ? (
        <div className="mt-4 flex items-center gap-2 rounded-[17px] bg-[#FFF9EE] p-4 text-[11px] text-[#817669]"><RefreshCw size={14} className="animate-spin" /> Loading your booking status…</div>
      ) : error && bookings.length === 0 && renewals.length === 0 ? (
        <button type="button" onClick={() => loadBookings()} className="mt-4 min-h-11 w-full rounded-xl border border-[#EBDCA9] px-4 text-sm font-bold">Retry loading bookings</button>
      ) : bookings.length === 0 ? (renewals.length === 0 &&
        <div className="mt-4 rounded-[17px] bg-[#FFF9EE] p-4 text-center">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#FFF1C8] text-[#B77D00]"><Route size={18} /></div>
          <p className="mt-2 text-[12px] font-extrabold text-black">No current bookings</p>
          <p className="mt-1 text-[10px] leading-4 text-[#817669]">Your sent ride requests and active services will appear here.</p>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {bookings.map((booking) => {
            const closedRequest = closedCaptainRequest(booking);
            const status = getStatus(booking);
            const driverIdentity = requestDriverIdentity(booking, verifiedDrivers);
            const paymentAction = getHomePaymentAction(booking);
            const child = booking.child || booking.childId || {};
            const childNames = (booking.children?.length ? booking.children : [child]).map((item) => item?.name).filter(Boolean).join(", ");
            const cancellable = canCancelStatuses.has(booking.status) && booking.driverRequestId?.status !== "Cancelled";
            return (
              <article key={booking._id} className="parent-home__booking-entry overflow-hidden rounded-[19px] border border-[#EFE4D0] bg-[#FFFDF8]">

                <div className="p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[8px] font-extrabold uppercase tracking-[1.3px] text-[#95897C]">{childNames || "Child ride"}</p>
                      <h3 className="mt-1 truncate text-[13px] font-extrabold text-black">{child.school || "School route"}</h3>
                    </div>
                    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[8px] font-extrabold ${status.tone === "green" ? "bg-[#EAF5ED] text-[#35764B]" : "bg-[#FFF1C8] text-[#946900]"}`}>
                      {status.tone === "green" ? <CheckCircle2 size={12} /> : <Clock3 size={12} />}{status.title}
                    </span>
                  </div>
                  <p className="parent-home__booking-detail mt-2 text-[10px] leading-4 text-[#756B5F]">{status.detail}</p>
                  {driverIdentity.driverId && <div className="mt-2 text-[10px] leading-4 text-[#756B5F]"><p><b>Driver ASAN ID:</b> {driverIdentity.driverId}</p><p><b>Driver name:</b> {driverIdentity.name || "Name unavailable"}</p></div>}
                  <div className="parent-home__booking-route mt-3 space-y-1.5 rounded-[13px] bg-[#FFF8E8] p-3 text-[9px] leading-4 text-[#51483B]">
                    <p className="truncate"><b>Home:</b> {booking.route?.pickup || "—"}{booking.route?.pickupTime ? ` · ${booking.route.pickupTime}` : ""}</p>
                    <p className="truncate"><b>School:</b> {booking.route?.dropoff || "—"}{booking.route?.schoolPickupTime ? ` · ${booking.route.schoolPickupTime}` : ""}</p>
                    <div className="flex items-center justify-between gap-2 border-t border-[#EFE4D0] pt-2 text-[#817669]">
                      <span>{booking.route?.distanceKm || "—"} km · {booking.quote?.vehicleType || "Ride"}</span>
                      <b className="shrink-0 text-[11px] text-[#8A6100]">₹{Number(booking.quote?.totalMonthly || 0).toLocaleString("en-IN")} / month</b>
                    </div>
                  </div>
                  {paymentAction && <Link to={paymentAction.to} className="mt-3 flex h-11 items-center justify-center rounded-[13px] bg-[#FFB400] text-xs font-extrabold text-black">{paymentAction.label}</Link>}
                  <ServiceRenewalPanel booking={booking} onChange={() => loadBookings(true)} />
                  {closedRequest && <div className="mt-3 grid gap-2" aria-label="Closed Captain request actions">
                    <button type="button" disabled={!!busyId} onClick={() => cancelBooking(booking._id, false, closedRequest)} className="min-h-11 rounded-[13px] border border-[#E7D9D6] bg-white px-3 text-xs font-extrabold text-[#8D4B43] disabled:opacity-50">Cancel request</button>
                    <button type="button" disabled={!!busyId} onClick={() => cancelBooking(booking._id, true, closedRequest)} className="min-h-11 rounded-[13px] bg-[#FFD400] px-3 text-xs font-extrabold disabled:opacity-50">Retry with another Captain</button>
                  </div>}
                  {!closedRequest && cancellable && (cancelId === booking._id ? (
                    <div className="mt-3 rounded-[13px] border border-[#F0D9D5] bg-[#FFF7F5] p-3">
                      <p className="text-[10px] font-bold text-[#7C342D]">{replacementMode ? "Request another driver?" : "Cancel this ride request?"}</p>
                      <p className="mt-1 text-[9px] leading-4 text-[#8C625B]">{replacementMode ? "You can withdraw the previous request now, or keep it active while reviewing a different driver. Only one request can continue to payment." : booking.status === "awaiting_payment" ? "The unpaid booking will be cancelled. If payment has already started, its status must be checked first." : "The driver offer will be withdrawn. Your saved child profile will stay available."}</p>
                      <div className="mt-2 grid gap-2">
                        <button type="button" onClick={() => {setCancelId(""); setReplacementMode(false);}} disabled={!!busyId} className="h-9 flex-1 rounded-[11px] border border-[#E7D9D6] bg-white text-[9px] font-bold text-[#6D6255]">Keep request</button>
                        <button type="button" onClick={() => cancelBooking(booking._id, replacementMode)} disabled={!!busyId} className="h-9 flex-1 rounded-[11px] bg-[#B83E32] text-[9px] font-extrabold text-white disabled:opacity-50">{busyId === booking._id ? "Cancelling..." : replacementMode ? "Withdraw and choose another driver" : "Confirm cancellation"}</button>
                        {replacementMode && <button type="button" onClick={() => navigate("/book-ride?from=" + encodeURIComponent(booking._id) + "&replaceDriver=keep")} disabled={!!busyId} className="min-h-9 rounded-[11px] bg-[#FFD400] px-2 text-[10px] font-extrabold disabled:opacity-50">Keep and choose another driver</button>}
                      </div>
                    </div>
                  ) : (
                    <button type="button" disabled={!!busyId} onClick={() => { setNotice(""); setCancelError(""); setReplacementMode(false); setCancelId(booking._id); }} className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-[11px] border border-[#E7D9D6] bg-white px-3 text-[9px] font-bold text-[#8D4B43]"><X size={13} /> {booking.status === "awaiting_payment" ? "Cancel booking" : "Cancel request"}</button>
                  ))}
                  {!closedRequest && canReplaceDriverRequest(booking) && cancelId !== booking._id && <button type="button" disabled={!!busyId} onClick={() => {setNotice(""); setCancelError(""); setReplacementMode(true); setCancelId(booking._id);}} className="mt-3 ml-2 inline-flex min-h-9 items-center rounded-[11px] border border-[#E9DFCE] bg-[#FFF8E8] px-3 text-[10px] font-bold text-[#785B12]">Request another driver</button>}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default CurrentBookings;
