import { paymentDriverIdentity } from "../../utils/paymentDriverIdentity";
import { schoolServicePeriod, servicePeriodLabel } from "../../utils/schoolServicePeriod";
import ServiceRenewalPanel from '../../components/ServiceRenewalPanel';
import { paymentPresentation } from "../../utils/paymentPresentation";
import ParentPaymentCoupon from "../../components/ParentPaymentCoupon";
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, CreditCard, LoaderCircle, RefreshCw, ShieldCheck } from "lucide-react";
import { API } from "../../api/api";
import { cancelSchoolBooking } from "../../utils/requestCancellation";

let sdkPromise;
function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  if (!sdkPromise) sdkPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const timer = setTimeout(() => { script.remove(); reject(new Error("Payment checkout took too long to load. Please retry.")); }, 20000);
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => { clearTimeout(timer); window.Razorpay ? resolve(window.Razorpay) : reject(new Error("Unable to open payment checkout.")); };
    script.onerror = () => { clearTimeout(timer); script.remove(); reject(new Error("Unable to load payment checkout. Check your connection.")); };
    document.head.appendChild(script);
  }).catch((error) => { sdkPromise = null; throw error; });
  return sdkPromise;
}

export default function BookingPayment() {
  const { id } = useParams();
  const [details, setDetails] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [checkoutState, setCheckoutState] = useState("");
  const [checking, setChecking] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  useEffect(() => {
    const onBack = event => {
      if (!busy && !cancelling && !confirmCancel) return;
      event.preventDefault(); event.detail?.handle?.(); event.stopImmediatePropagation();
      if (!busy && !cancelling) setConfirmCancel(false);
    };
    window.addEventListener("asan:android-back", onBack, true);
    return () => window.removeEventListener("asan:android-back", onBack, true);
  }, [busy, cancelling, confirmCancel]);
  const refresh = useCallback(async (verify = false) => {
    setChecking(true);
    try {
      if (verify) await API.get(`/booking-payments/${id}/status`);
      const response = await API.get(`/booking-payments/${id}`);
      const loaded = response.data?.data;
      if (!loaded?.booking) throw new Error("Booking not available");
      let locationPayments = loaded.locationPayments || [];
      if (loaded.booking?.status === "active") {
        const childIds = [...new Set([...(loaded.booking.childIds || []), loaded.booking.childId].filter(Boolean).map(String))];
        const histories = await Promise.all(childIds.map((childId) => API.get(`/child-location-changes/children/${childId}`).then((result) => result.data?.data || []).catch(() => [])));
        let changes = histories.flat();
        const startsAt = new Date(loaded.booking.serviceStartsAt || loaded.booking.startDate || 0).getTime();
        const linkedToBooking = (change) => change.bookingId
          ? String(change.bookingId) === String(loaded.booking._id)
          : new Date(change.createdAt || 0).getTime() >= startsAt;
        const pendingAdjustments = changes.filter((change) => linkedToBooking(change) && change.status === "awaiting_payment" && change.paymentOrderId);
        const reconciled = await Promise.all(pendingAdjustments.map((change) => API.post(`/child-location-changes/${change._id}/reconcile`).then((result) => Boolean(result.data?.data?.paid)).catch(() => false)));
        if (reconciled.some(Boolean)) {
          const updatedHistories = await Promise.all(childIds.map((childId) => API.get(`/child-location-changes/children/${childId}`).then((result) => result.data?.data || []).catch(() => [])));
          changes = updatedHistories.flat();
        }
        const savedAdjustments = changes.filter((change) => linkedToBooking(change) && change.status === "completed" && change.paymentId && change.paidAt && Number(change.amountDue) > 0);
        locationPayments = [...new Map([...locationPayments, ...savedAdjustments].map((change) => [change.paymentId, change])).values()].sort((a, b) => new Date(a.paidAt) - new Date(b.paidAt));
      }
      setDetails({ ...loaded, locationPayments });
      setError("");
    } catch (err) { setError(err.response?.data?.message || "Unable to check payment. Please retry."); }
    finally { setChecking(false); }
  }, [id]);
  useEffect(() => { refresh(); }, [refresh]);
  const hasOrder = Boolean(details?.payment);
  const waived = Boolean(details?.booking?.couponAppliedAt);
  const paid = details?.payment?.status === "PAID" || waived;
  useEffect(() => {
    if (!hasOrder || paid) return;
    let count = 0;
    refresh(true);
    const timer = setInterval(() => { if (++count >= 12) clearInterval(timer); else refresh(true); }, 10000);
    return () => clearInterval(timer);
  }, [hasOrder, paid, refresh]);
  const pay = async () => {
    let opened = false;
    setBusy(true); setError(""); setCheckoutState("");
    try {
      const Razorpay = await loadRazorpay();
      const response = await API.post(`/booking-payments/${id}/order`);
      const order = response.data.data;
      if (order.paid) { await refresh(); return; }
      let completed = false;
      let failed = false;
      const checkout = new Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: "ASAN Rides",
        description: "Monthly child ride service",
        order_id: order.order_id,
        handler: async (result) => {
          completed = true;
          setBusy(true);
          try {
            await API.post(`/booking-payments/${id}/verify`, result);
            await refresh();
          } catch (err) {
            setError(err.response?.data?.message || "Payment could not be confirmed yet. Check payment status before retrying.");
          } finally { setBusy(false); }
        },
        modal: { ondismiss: () => { setBusy(false); if (!completed && !failed) setCheckoutState("closed"); } },
      });
      checkout.on("payment.failed", (event) => {
        failed = true;
        setCheckoutState("failed");
        setBusy(false);
        setError(event.error?.description || "Payment failed. Please try again.");
      });
      checkout.open();
      opened = true;
    } catch (err) { setError(err.response?.data?.message || err.message || "Unable to start payment."); }
    finally { if (!opened) setBusy(false); }
  };
  const booking = details?.booking;
  const driverIdentity = paymentDriverIdentity(booking, details?.driver);
  const payment = details?.payment;
  const monthlyRide = details?.monthlyRide;
  const monthlyQuote = monthlyRide?.quote || booking?.quote;
  const paymentState = paymentPresentation(payment, checkoutState);
  const cancelled = booking?.status === "cancelled";
  const plannedPeriod = schoolServicePeriod(booking?.startDate);
  const plannedPeriodEnded = !paid && plannedPeriod && +plannedPeriod.endsAt <= Date.now();
  const scheduled = paid && booking?.serviceStartsAt && +new Date(booking.serviceStartsAt) > Date.now();
  const canCancel = booking?.status === "awaiting_payment" && !paid && !cancelling && !busy && !checking;
  const cancelBooking = async () => {
    setCancelling(true); setError("");
    try {
      const cancelledBooking = await cancelSchoolBooking(API, id);
      setDetails(current => current ? {...current, booking: cancelledBooking} : current);
      setConfirmCancel(false);
      await refresh();
    } catch (err) {
      await refresh();
      setError(err.response?.data?.message || err.message || "Unable to cancel this booking. Please refresh and try again.");
    } finally { setCancelling(false); }
  };
  const date = (value) => value ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—";
  const money = (value) => Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const adjustmentDailyCharge = (change) => Number(change.extraDistanceDailyCharge) > 0
    ? Number(change.extraDistanceDailyCharge)
    : Number(change.remainingServiceDays) > 0
      ? Number(change.distanceChargeDue || 0) / Number(change.remainingServiceDays)
      : 0;
  return <main className="parent-secondary"><div className="parent-shell">
    <Link to="/app" className="parent-back mb-4"><ArrowLeft size={16}/> Back to dashboard</Link>
    <header className="parent-card p-4">
      <p className="text-[14px] font-extrabold uppercase tracking-[2px] text-[#6B5418]">Your monthly ride</p>
      <h1 className="parent-page-heading mt-2">{cancelled ? "Booking cancelled" : waived ? "Coupon applied" : paid ? "Payment received" : "Complete your booking"}</h1>
      <p className="parent-reading mt-2">{cancelled ? "This booking has been cancelled. You can start a new booking from your dashboard." : waived ? "Your coupon has covered this service. No payment was collected." : paid ? "Your payment is confirmed. Your service dates are below." : "Pay securely to begin your child’s monthly ride service."}</p>
    </header>
    {error && <p role="alert" className="parent-feedback mt-4">{error}</p>}
    {!details ? (checking ? <div className="parent-card parent-centered-state parent-reading" role="status"><LoaderCircle size={32} className="animate-spin" aria-hidden="true" />Loading booking…</div> : <button type="button" onClick={() => refresh()} className="parent-button mt-4">Retry loading booking</button>) : <section className="parent-card mt-4 p-4">
      <div className="mb-4 flex items-center gap-3"><span className="rounded-[14px] bg-[#FFF0B5] p-3 text-[#6B5418]">{paid ? <CheckCircle2/> : <CreditCard/>}</span><div><h2 className="font-extrabold">{(booking.children?.length ? booking.children : [booking.child]).map((child) => child?.name).filter(Boolean).join(", ")}</h2><p className="text-[14px] text-zinc-500">{booking.child?.school}</p></div></div>
      <div className="space-y-3 rounded-[17px] bg-[#F8F5EF] p-4 text-[14px] text-zinc-600"><p><b>Driver ASAN ID:</b> {driverIdentity.driverId}</p><p><b>Driver name:</b> {driverIdentity.name}</p><p><b>Home:</b> {booking.route?.pickup}</p><p><b>School:</b> {booking.route?.dropoff}</p></div>
      {!paid && !cancelled && plannedPeriod && <div className="mt-4 rounded-xl border border-[#E9DFCE] bg-[#F8F5EF] p-3 text-sm"><b>Monthly service dates</b><p>{servicePeriodLabel(plannedPeriod.startsAt, plannedPeriod.endsAt)}</p><p className="mt-1 text-xs">{plannedPeriodEnded ? "This service period has ended. Cancel the unpaid request and book a new ride." : "The selected start date determines your monthly service period, not the payment date."}</p></div>}
      {paid && <div className="mt-4 rounded-[17px] border border-[#E9DFCE] bg-[#FFFCF5] p-4">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-base font-extrabold text-black">This month’s ride payment</h3><p className="mt-1 text-[14px] text-zinc-500">{waived ? "Monthly booking covered by coupon" : "Original monthly booking payment"}</p></div><span className="rounded-full bg-[#EAF5ED] px-2.5 py-1 text-[14px] font-extrabold text-[#35764B]">{waived ? "COUPON APPLIED" : "PAID"}</span></div>
        <div className="mb-3 flex flex-wrap gap-x-3 gap-y-1 text-[14px] text-zinc-500"><span>{Number(monthlyRide?.distanceKm ?? booking.route?.distanceKm ?? 0).toFixed(2)} km route</span><span>{monthlyQuote?.vehicleType || "Vehicle"}</span><span>{Number(monthlyQuote?.childCount || booking.children?.length || 1)} {Number(monthlyQuote?.childCount || booking.children?.length || 1) === 1 ? "child" : "children"}</span></div>
        <div className="space-y-2 text-[14px] text-zinc-600">
          <div><div className="flex justify-between gap-3"><span>Transport charge</span><strong className="parent-money text-black">₹{money(monthlyQuote?.distanceCharge)}</strong></div></div>
          {Number(monthlyQuote?.additionalChildCharge) > 0 && <div className="flex justify-between gap-3"><span>Additional child charge</span><strong className="parent-money text-black">₹{money(monthlyQuote.additionalChildCharge)}</strong></div>}
          {Number(monthlyQuote?.platformFee) > 0 && <div className="flex justify-between gap-3"><span>Platform fee ({Math.round(Number(monthlyQuote?.platformFeeRate || 0) * 100)}%)</span><strong className="parent-money text-black">₹{money(monthlyQuote.platformFee)}</strong></div>}
          {Number(monthlyQuote?.tax) > 0 && <div className="flex justify-between gap-3"><span>Tax</span><strong className="parent-money text-black">₹{money(monthlyQuote.tax)}</strong></div>}
          {Number(monthlyQuote?.discount) > 0 && <div className="flex justify-between gap-3"><span>Discount</span><strong className="text-black">−₹{money(monthlyQuote.discount)}</strong></div>}
          <div className="flex justify-between gap-3"><span>Ride subtotal</span><strong className="parent-money text-black">₹{money(monthlyQuote?.rideSubtotal)}</strong></div>
        </div>
        <div className="mt-3 border-t border-[#E9DFCE] pt-3"><div className="flex justify-between gap-3 rounded-[12px] bg-[#EAF5ED] px-3 py-2 text-[14px] font-extrabold text-[#35764B]"><span>{waived ? "Covered by coupon" : "Paid this month"}</span><span>₹{money(waived ? booking.waivedAmount : monthlyRide?.amountPaid || payment?.amount)}</span></div>{waived && <p className="mt-2 text-[14px]">Amount collected: ₹0.00</p>}</div>
      </div>}
      {paid && details.locationPayments?.length > 0 && <div className="mt-4 rounded-[17px] border border-[#E9DFCE] bg-white p-4"><h3 className="text-base font-extrabold text-black">Location change payments</h3><p className="mt-1 text-[14px] text-zinc-500">Additional payments made after your monthly ride payment.</p><div className="mt-3 space-y-3">{details.locationPayments.map((change) => <article key={change.paymentId} className="rounded-[14px] bg-[#F8F5EF] p-3"><div className="flex items-start justify-between gap-3"><div><p className="text-[14px] font-extrabold text-black">{change.locationType === "both" ? "Home and school" : change.locationType === "both" ? "Home and school" : change.locationType === "home" ? "Home" : "School"} location updated</p><p className="mt-1 text-[14px] text-zinc-500">Paid {date(change.paidAt)} · Route {Number(change.oldDistanceKm || 0).toFixed(2)} km → {Number(change.newDistanceKm || 0).toFixed(2)} km</p></div><strong className="parent-money text-[14px] text-[#35764B]">₹{money(change.amountDue)}</strong></div><div className="mt-3 space-y-1.5 border-t border-[#E9DFCE] pt-2 text-[14px] text-zinc-600"><div><div className="flex justify-between gap-3"><span>Additional distance charge ({Number(change.addedDistanceKm || 0).toFixed(2)} km)</span><strong className="parent-money text-black">₹{money(change.distanceChargeDue)}</strong></div><p className="mt-0.5 text-[14px] text-zinc-500">₹{money(adjustmentDailyCharge(change))} per day × {Number(change.remainingServiceDays || 0).toFixed(1)} remaining service days</p></div><div className="flex justify-between gap-3"><span>Platform fee ({Number(change.distanceChargeDue) > 0 ? Math.round(Number(change.platformFeeDue) / Number(change.distanceChargeDue) * 100) : 0}%)</span><strong className="parent-money text-black">₹{money(change.platformFeeDue)}</strong></div><div className="flex justify-between gap-3 font-bold text-black"><span>Amount paid for location change</span><span>₹{money(change.amountDue)}</span></div><p className="break-all pt-1 text-[14px] text-zinc-500">Payment reference: {change.paymentId}</p><p className="pt-1 text-[14px] text-zinc-500">New monthly price from next billing cycle: ₹{money(change.newMonthlyPrice)}</p></div></article>)}</div></div>}
      {cancelled ? <div role="status" className={`mt-4 rounded-[16px] p-4 text-sm leading-6 ${payment?.status === "REFUNDED" ? "bg-[#EAF5ED] text-[#35764B]" : "bg-[#F8F5EF] text-[#725B2A]"}`}><b>{payment?.status === "REFUNDED" ? "Payment refunded" : payment?.status === "REFUNDING" ? "Refund processing" : payment?.status === "REFUND_FAILED" ? "Refund needs attention" : "Booking cancelled"}</b><p>{payment?.status === "REFUNDED" ? "A payment completed at the time of cancellation has been refunded." : payment?.status === "REFUNDING" ? "A payment completed at the time of cancellation; the refund is being processed." : payment?.status === "REFUND_FAILED" ? "Please contact support so the payment can be refunded." : "No ride service will start for this booking."}</p><Link to="/app" className="mt-3 inline-flex font-extrabold underline">Return to dashboard</Link></div> : paid ? <div className="mt-4 rounded-[16px] bg-[#EAF5ED] p-4 text-[14px] leading-6 text-[#35764B]"><b>{booking.status === "expired" ? "Service ended" : scheduled ? "Service scheduled" : "Service active"}</b><p>{date(booking.serviceStartsAt)} – {date(booking.serviceEndsAt)}</p><p className="break-all">{waived ? "Coupon" : "Payment reference"}: {waived ? booking.couponCode : payment?.paymentId}</p><p>{waived ? "Applied" : "Paid"} on {date(waived ? booking.couponAppliedAt : payment?.paidAt)}</p></div> : <>
        {payment && <p role="status" className="mt-4 text-[14px] text-[#8A6100]">{payment.status === "FAILED" ? "Your last attempt was not completed. You can try again." : ["EXPIRED", "TERMINATED"].includes(payment.status) ? "The checkout session expired. You can start a new attempt." : "Waiting for payment confirmation. Use Check payment status if you have already paid."}</p>}
        {paymentState && <div role="status" className="mt-4 rounded-xl border border-[#E9DFCE] bg-[#F8F5EF] p-4 text-[14px] leading-6"><strong>{paymentState.title}</strong><p>{paymentState.detail}</p></div>}
        {booking.status === "awaiting_payment" && <ParentPaymentCoupon endpoint={`/booking-payments/${id}/coupon`} onApplied={() => refresh()} disabled={busy || checking || Boolean(plannedPeriodEnded)} />}
        {booking.status === "awaiting_payment" && <button onClick={pay} disabled={busy || checking || paymentState?.blocked || Boolean(plannedPeriodEnded)} className="parent-button parent-button--brand mt-5 w-full">{busy && <LoaderCircle size={17} className="animate-spin"/>}{busy ? "Opening checkout…" : "Pay securely"}</button>}
        {hasOrder && <button onClick={() => refresh(true)} disabled={checking || busy} className="parent-button mt-3 w-full"><RefreshCw size={14} className={checking ? "animate-spin" : ""}/>Check payment status</button>}
        {canCancel && (confirmCancel ? <div className="mt-4 rounded-[15px] border border-[#F0D9D5] bg-[#FFF7F5] p-4"><p className="text-[14px] font-extrabold text-[#7C342D]">Cancel this booking?</p><p className="mt-1 text-[14px] leading-5 text-[#8C625B]">This cancels the unpaid booking. If payment has already started, its status must be checked first.</p><div className="mt-3 flex gap-2"><button type="button" onClick={() => setConfirmCancel(false)} disabled={cancelling} className="min-h-11 flex-1 rounded-xl border border-[#E7D9D6] bg-white text-[14px] font-bold">Keep booking</button><button type="button" onClick={cancelBooking} disabled={cancelling} className="min-h-11 flex-1 rounded-xl bg-[#B83E32] text-[14px] font-extrabold text-white disabled:opacity-50">{cancelling ? "Cancelling…" : "Confirm cancel"}</button></div></div> : <button type="button" onClick={() => setConfirmCancel(true)} className="mt-4 min-h-11 w-full rounded-[13px] border border-[#E7D9D6] bg-white text-[14px] font-bold text-[#8D4B43]">Cancel booking</button>)}
      </>}
      <p className="mt-4 flex items-center gap-2 text-[14px] text-zinc-500"><ShieldCheck size={14}/> Payments processed securely by Razorpay</p>
      <ServiceRenewalPanel booking={booking} onChange={refresh} />
    </section>}
  </div></main>;
}
