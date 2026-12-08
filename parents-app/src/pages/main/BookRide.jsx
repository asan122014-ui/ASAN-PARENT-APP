import { previousBookingDetails } from "../../utils/previousBooking";
import { createElement, useEffect, useLayoutEffect, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, MapPin, Clock3, Route as RouteIcon, UserRound, Search, LoaderCircle, Plus, Trash2 } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { API } from "../../api/api";
import MapPicker from "../../components/MapPicker";
import "./ParentBookRide.css";
import { scrollAppTo } from "../../layout/appViewport";
import { createEmptyChild } from "../auth/onboarding/ChildDetailsStep";

const emptyChild = { ...createEmptyChild(), estimatedDistanceKm: "", estimatedTimeMinutes: "" };
const emptyRoute = { pickup: "", dropoff: "", distanceKm: "", durationMinutes: "" };
const getSavedDriverIds = () => {
  try {
    const parent = JSON.parse(localStorage.getItem("parent") || "{}");
    return [...new Set([...(Array.isArray(parent.driverIds) ? parent.driverIds : []), parent.driverId].map((value) => String(value || "").trim().toUpperCase()).filter(Boolean))];
  } catch {
    return [];
  }
};
function BookRide() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const previousBookingId = searchParams.get('from');
  const [step, setStep] = useState(1);
  const [children, setChildren] = useState([emptyChild]);
  const [school, setSchool] = useState("");
  const [route, setRoute] = useState({ ...emptyRoute, pickupCoordinates: null, dropoffCoordinates: null, pickupTime: "", schoolPickupTime: "" });
  const [vehicleType, setVehicleType] = useState("AUTO");
  const [mapMode, setMapMode] = useState(null);
  const [quote, setQuote] = useState(null);
  const [driverChoice, setDriverChoice] = useState("");
  const [driverId, setDriverId] = useState(() => getSavedDriverIds()[0] || "");
  const [startDate, setStartDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [bookingId, setBookingId] = useState("");
  const [bookingStatus, setBookingStatus] = useState(null);
  const [requestDelivery, setRequestDelivery] = useState(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState("");

  const [previousDetailsLoading, setPreviousDetailsLoading] = useState(true);
  const [previousDetailsMessage, setPreviousDetailsMessage] = useState("");
  useLayoutEffect(() => { scrollAppTo({ top: 0, behavior: "instant" }); }, [step]);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    API.get("/bookings/mine", { signal: controller.signal, timeout: 10000 }).then((response) => {
      if (!active) return;
      const rows = response.data?.data || [];
      const saved = previousBookingDetails(previousBookingId ? rows.filter(item => String(item._id) === previousBookingId) : rows);
      if (previousBookingId && !saved) { setPreviousDetailsMessage('That previous booking could not be loaded. Please enter your ride details below.'); return; }
      if (!saved) return;
      if (previousBookingId && saved.driverId) saved.driverChoice = 'existing';
      setChildren(saved.children.map((child) => ({ ...emptyChild, ...child })));
      setSchool(saved.school);
      setRoute(saved.route);
      setVehicleType(saved.vehicleType);
      setDriverChoice(saved.driverChoice);
      if (saved.driverId) setDriverId(saved.driverId);
      setPreviousDetailsMessage("Your previous booking details are filled in. Review and change anything before continuing. A new price will be calculated.");
    }).catch(() => {
      if (active) setPreviousDetailsMessage("We couldn’t load your previous booking details. You can still enter them below.");
    }).finally(() => { if (active) setPreviousDetailsLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [previousBookingId]);

  useEffect(() => {
    const pickupCoordinates = route.pickupCoordinates;
    const dropoffCoordinates = route.dropoffCoordinates;
    if (!pickupCoordinates || !dropoffCoordinates) {
      setRouteLoading(false);
      setRouteError("");
      return undefined;
    }

    let active = true;
    setRouteLoading(true);
    setRouteError("");
    API.post("/bookings/route-estimate", { pickupCoordinates, dropoffCoordinates })
      .then((response) => {
        if (!active) return;
        const estimate = response.data?.data;
        if (!Number.isFinite(Number(estimate?.distanceMeters)) || !Number.isFinite(Number(estimate?.distanceKm))) {
          throw new Error("Google Maps did not return a valid road route.");
        }
        setRoute((current) => ({ ...current, distanceMeters: Number(estimate.distanceMeters), distanceKm: Number(estimate.distanceKm), durationMinutes: Number(estimate.durationMinutes) }));
      })
      .catch((err) => {
        if (!active) return;
        setRoute((current) => ({ ...current, distanceMeters: null, distanceKm: "", durationMinutes: "" }));
        setRouteError(err?.response?.data?.message || err?.message || "Unable to calculate the driving route. Please try again.");
      })
      .finally(() => { if (active) setRouteLoading(false); });
    return () => { active = false; };
  }, [route.pickupCoordinates?.lat, route.pickupCoordinates?.lng, route.dropoffCoordinates?.lat, route.dropoffCoordinates?.lng]);

  useEffect(() => {
    if (step !== 3 || !bookingId) return undefined;
    let mounted = true;
    const refreshStatus = async () => {
      try {
        const response = await API.get("/bookings/mine");
        const current = (response.data?.data || []).find((booking) => String(booking._id) === bookingId);
        if (mounted && current) setBookingStatus(current);
      } catch (err) {
        console.warn("Unable to refresh booking status", err?.message);
      }
    };
    refreshStatus();
    const timer = window.setInterval(refreshStatus, 5000);
    return () => { mounted = false; window.clearInterval(timer); };
  }, [step, bookingId]);

  const updateChild = (index, key) => (event) => setChildren((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, [key]: event.target.value } : item));
  const getQuote = async (event) => {
    event.preventDefault(); setError(""); setLoading(true);
    try {
      if (!route.distanceMeters || routeLoading) throw new Error(routeError || "Wait for Google Maps to calculate the driving route.");
      const bookingChildren = children.map((item) => ({ ...item, school: school.trim() }));
      const response = await API.post("/bookings/quote", { children: bookingChildren, child: bookingChildren[0], vehicleType, workingDays: 26, route: { ...route, distanceKm: Number(route.distanceKm), durationMinutes: Number(route.durationMinutes || 0) } });
      setRoute((current) => ({ ...current, distanceMeters: Number(response.data.data.route.distanceMeters), distanceKm: Number(response.data.data.route.distanceKm), durationMinutes: Number(response.data.data.route.durationMinutes) }));
      setQuote(response.data.data); setStep(2);
    } catch (err) { setError(err?.response?.data?.message || "Please complete the child and route details."); }
    finally { setLoading(false); }
  };
  const submitRequest = async () => {
    setError(""); setLoading(true);
    try {
      const requestRoute = { ...quote.route, pickupTime: route.pickupTime, schoolPickupTime: route.schoolPickupTime, pickupCoordinates: quote.route.pickupCoordinates || route.pickupCoordinates, dropoffCoordinates: quote.route.dropoffCoordinates || route.dropoffCoordinates };
      const bookingChildren = quote.children || children.map((item) => ({ ...item, school: school.trim() }));
      const response = await API.post("/bookings/request", { child: bookingChildren[0], children: bookingChildren, route: requestRoute, quote: quote.quote, driverChoice, requestedDriverId: driverId, startDate });
      if (driverChoice === "existing") {
        try {
          const parent = JSON.parse(localStorage.getItem("parent") || "{}");
          parent.driverIds = [...new Set([...(Array.isArray(parent.driverIds) ? parent.driverIds : []), parent.driverId, driverId].map((value) => String(value || "").trim().toUpperCase()).filter(Boolean))];
          localStorage.setItem("parent", JSON.stringify(parent));
        } catch (storageError) {
          console.warn("Could not update saved driver IDs in local profile cache", storageError);
        }
      }
      const result = response.data?.data || {};
      setBookingId(String(result.booking?._id || ""));
      setBookingStatus(result.booking || null);
      setRequestDelivery({
        targetDriverId: result.targetDriverId || (driverChoice === "existing" ? driverId.trim().toUpperCase() : null),
        offerSent: result.offerSent,
        message: response.data?.message || "",
      });
      setStep(3);
    } catch (err) { setError(err?.response?.data?.message || "Unable to send the booking request."); }
    finally { setLoading(false); }
  };
  const driverAccepted = bookingStatus?.status === "awaiting_payment" || bookingStatus?.driverRequestId?.matchingStatus === "Accepted";
  const waitingForAdmin = driverChoice === "new" && !driverAccepted && bookingStatus?.driverRequestId?.matchingStatus !== "Offered";
  const directDeliveryFailed = driverChoice === "existing" && requestDelivery?.offerSent === false && !driverAccepted;
  const inputClass = "parent-book-ride__field";
  if (mapMode) return <MapPicker onBack={() => setMapMode(null)} onConfirm={(place) => { setRoute((current) => { const nextPoint = { lat: place.latitude, lng: place.longitude }; const next = mapMode === "pickup" ? { ...current, pickup: place.address, pickupCoordinates: nextPoint } : { ...current, dropoff: place.address, dropoffCoordinates: nextPoint }; return { ...next, distanceMeters: null, distanceKm: "", durationMinutes: "" }; }); setMapMode(null); }} />;
  return <main className="parent-book-ride">
    <div className="parent-book-ride__shell">
      <header className="parent-book-ride__top">
        <button type="button" onClick={() => navigate("/app")} aria-label="Back to dashboard" className="parent-book-ride__back"><ArrowLeft size={20} aria-hidden="true" /></button>
        <span>Book a ride</span>
      </header>
      {previousDetailsLoading ? (
        <div className="parent-book-ride__loading" role="status">
          <span className="parent-book-ride__spinner" aria-hidden="true" />
          <span>Preparing your booking…</span>
        </div>
      ) : <>
      <section className="parent-book-ride__intro">
        <p className="parent-book-ride__eyebrow">Monthly school transport</p>
        <h1>Book a ride for your child</h1>
        <p className="parent-book-ride__intro-copy">Set your route, check the monthly price and request a driver.</p>
        <ol className="parent-book-ride__steps" aria-label="Booking progress">
          {["Child & route", "Price & driver", "Request status"].map((label, index) => (
            <li key={label} aria-current={step === index + 1 ? "step" : undefined} data-complete={step > index + 1}>
              <span aria-hidden="true">{step > index + 1 ? <CheckCircle2 size={16} /> : index + 1}</span>
              {label}
            </li>
          ))}
        </ol>
      </section>
      {step === 1 && previousDetailsMessage && <p role="status" className="parent-book-ride__notice">{previousDetailsMessage}</p>}
      {step === 1 && <form onSubmit={getQuote} className="parent-book-ride__panel rounded-[20px] border bg-white p-5 shadow-[0_12px_35px_rgba(101,76,17,0.07)]"><SectionTitle icon={UserRound} title="My Children" />
        <p className="-mt-2 mb-4 text-sm leading-5 text-zinc-600">Add every child who will use this shared monthly route. The price updates for the total number of children.</p>
        <div className="space-y-3">
          {children.map((item, index) => <div key={index} className="rounded-[18px] border border-[#EFE4D0] bg-[#FFFDF8] p-3">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[13px] font-extrabold uppercase tracking-[1px] text-[#9A6A00]">Child details</p>
              {children.length > 1 && <button type="button" onClick={() => setChildren((current) => current.filter((_, itemIndex) => itemIndex !== index))} className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[14px] font-bold text-[#8D4B43]" aria-label={"Remove child " + (index + 1)}><Trash2 size={12} /> Remove</button>}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="col-span-2 text-sm font-bold text-zinc-700">Child name<input required value={item.name} onChange={updateChild(index, "name")} className={inputClass} placeholder="Full name" /></label>
              <label className="text-sm font-bold text-zinc-700">Age<input required type="number" min="1" max="17" value={item.age} onChange={updateChild(index, "age")} className={inputClass} placeholder="Age" /></label>
              <label className="text-sm font-bold text-zinc-700">Grade<input value={item.grade} onChange={updateChild(index, "grade")} className={inputClass} placeholder="Class" /></label>
            </div>
          </div>)}
        </div>
        <button type="button" onClick={() => setChildren((current) => [...current, { ...emptyChild, school }])} className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-[14px] border border-dashed border-[#D8B24B] bg-[#F8F5EF] text-[13px] font-extrabold text-[#8A6100]"><Plus size={15} /> Add another child</button>
        <label className="mt-4 block text-sm font-bold text-zinc-700">School<input required value={school} onChange={(event) => setSchool(event.target.value)} className={inputClass} placeholder="School name (shared route)" /></label>
        <div className="mt-6"><SectionTitle icon={MapPin} title="Ride information"/></div><LocationTimeCard label="HOME" locationLabel="Home location" timeLabel="Pickup time" value={route.pickup} time={route.pickupTime} onLocation={() => setMapMode("pickup")} onTime={(event) => setRoute((current) => ({ ...current, pickupTime: event.target.value }))} /><LocationTimeCard label="SCHOOL" locationLabel="School location" timeLabel="Pickup time" value={route.dropoff} time={route.schoolPickupTime} onLocation={() => setMapMode("dropoff")} onTime={(event) => setRoute((current) => ({ ...current, schoolPickupTime: event.target.value }))} /><div className="mt-3 grid grid-cols-2 gap-3"><label className="text-sm font-bold text-zinc-700">Estimated road distance<input readOnly required value={routeLoading ? "Calculating road route…" : route.distanceMeters ? `${route.distanceKm.toFixed(3)} km` : "--"} className={`${inputClass} bg-[#FFF9EE]`}/></label><label className="text-sm font-bold text-zinc-700">Estimated time<input readOnly required value={routeLoading ? "Calculating…" : route.durationMinutes ? `${route.durationMinutes} min` : "--"} className={`${inputClass} bg-[#FFF9EE]`}/></label></div><label className="mt-3 block text-sm font-bold text-zinc-700">Vehicle type<select value={vehicleType} onChange={(e) => setVehicleType(e.target.value)} className={inputClass}><option value="AUTO">Auto</option><option value="VAN">Van</option></select></label><p className="mt-2 text-sm text-zinc-600">Distance and time use the Google Maps driving route between your pinned locations.</p>{routeError && <ErrorText text={routeError}/>}{error && <ErrorText text={error}/>}<button type="submit" aria-busy={loading} disabled={loading || routeLoading || !route.distanceMeters || !route.pickupCoordinates || !route.dropoffCoordinates} className="parent-book-ride__calculate"><span>{loading ? "Calculating..." : "Calculate monthly price"}</span>{loading ? <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" size={18}/> : <ArrowRight aria-hidden="true" size={18}/>}</button></form>}
      {step === 2 && quote && <div className="space-y-4"><div className="parent-book-ride__panel rounded-[20px] border bg-white p-5 shadow-[0_12px_35px_rgba(101,76,17,0.07)]"><SectionTitle icon={RouteIcon} title="Your monthly price"/><div className="rounded-[17px] bg-[#F8F5EF] p-4"><div className="flex flex-wrap justify-between gap-2 text-sm text-zinc-500"><span>{quote.route.distanceKm} km route · {quote.quote.childCount} {quote.quote.childCount === 1 ? "child" : "children"}</span><span>Valid for 15 minutes</span></div><p className="mt-2 text-[13px] text-zinc-500">{(quote.children || [quote.child]).map((child) => child.name).join(", ")}</p><div className="mt-4 space-y-2 text-sm"><div><div className="flex justify-between"><span>Transport charge</span><span className="font-bold text-black">₹{Number(quote.quote.distanceCharge).toLocaleString("en-IN")}</span></div></div>{Number(quote.quote.additionalChildCharge) > 0 && <Line label="Additional child charge" value={quote.quote.additionalChildCharge}/>}<Line label={`Platform fee (${Math.round(Number(quote.quote.platformFeeRate) * 100)}%)`} value={quote.quote.platformFee}/></div><div className="mt-4 flex justify-between border-t border-[#E9DFCE] pt-4 text-lg font-extrabold"><span>Monthly total</span><span>₹{quote.quote.totalMonthly.toLocaleString("en-IN")}</span></div></div></div><div className="parent-book-ride__panel rounded-[20px] border bg-white p-5 shadow-[0_12px_35px_rgba(101,76,17,0.07)]"><SectionTitle icon={UserRound} title="Choose your driver path"/><button onClick={() => setDriverChoice("existing")} className={`mb-3 w-full rounded-[17px] border p-4 text-left ${driverChoice === "existing" ? "border-[#FFB400] bg-[#FFF9EE]" : "border-[#EBDCA9]"}`}><b className="text-sm">I already have a driver</b><p className="mt-1 text-[13px] text-zinc-500">Send this request to a verified ASAN driver.</p></button><button onClick={() => setDriverChoice("new")} className={`w-full rounded-[17px] border p-4 text-left ${driverChoice === "new" ? "border-[#FFB400] bg-[#FFF9EE]" : "border-[#EBDCA9]"}`}><b className="text-sm">I need a new driver</b><p className="mt-1 text-[13px] text-zinc-500">We will search for an available driver near your route.</p></button>{driverChoice === "existing" && <label className="mt-4 block text-sm font-bold text-zinc-700">Driver ASAN ID<input list="saved-driver-asan-ids" value={driverId} onChange={(e) => setDriverId(e.target.value.toUpperCase())} className={inputClass} placeholder="Choose or enter ASAN ID"/><datalist id="saved-driver-asan-ids">{getSavedDriverIds().map((id) => <option key={id} value={id}/>)}</datalist>{getSavedDriverIds().length > 0 && <span className="mt-1 block font-normal text-[#565049]">Saved IDs: {getSavedDriverIds().join(" · ")}</span>}</label>}<label className="mt-4 block text-sm font-bold text-zinc-700">Preferred start date<input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputClass}/></label>{error && <ErrorText text={error}/>}<button disabled={loading || !driverChoice || (driverChoice === "existing" && driverId.length < 3)} onClick={submitRequest} className="mt-5 flex min-h-[52px] w-full items-center justify-between rounded-[17px] bg-black px-5 font-extrabold text-white disabled:opacity-40"><span>{loading ? "Sending request..." : "Send driver request"}</span>{loading ? <LoaderCircle className="animate-spin" size={18}/> : <ArrowRight size={18}/>}</button></div></div>}
      {step === 3 && <div className="parent-book-ride__panel rounded-[20px] border bg-white p-7 text-center shadow-[0_12px_35px_rgba(101,76,17,0.07)]">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#FFF0B5] text-[#6B5418]"><CheckCircle2 size={30}/></div>
        <h2 className="mt-4 text-2xl font-extrabold">{directDeliveryFailed ? "Request needs attention" : "Request sent"}</h2>
        <p className="mt-2 text-sm leading-6 text-zinc-500">{driverAccepted ? "Your driver has accepted the request." : directDeliveryFailed ? requestDelivery.message || `We could not deliver this request to ASAN ID ${requestDelivery.targetDriverId}. Please contact the institute.` : driverChoice === "existing" ? `Your request was sent to ASAN ID ${requestDelivery?.targetDriverId || driverId.trim().toUpperCase()}. We’re waiting for the driver to accept.` : waitingForAdmin ? "Your request is with the institute. An administrator will select a driver." : "The institute selected a driver. We’re waiting for the driver to accept."}</p>
        <div className="mt-5 rounded-[18px] bg-[#F8F5EF] p-4 text-left">
          <p className="text-[14px] font-extrabold uppercase tracking-[1.5px] text-[#6B5418]">Request progress</p>
          <div className="mt-3 flex items-start gap-3">
            <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${driverAccepted ? "bg-[#E8F4EC] text-[#27804B]" : "bg-[#FFF1C8] text-[#B77D00]"}`}>{driverAccepted ? <CheckCircle2 size={15}/> : <Clock3 size={15}/>}</span>
            <div><p className="text-[13px] font-extrabold">{driverAccepted ? "Driver accepted" : directDeliveryFailed ? "Offer not delivered" : waitingForAdmin ? "Waiting for admin assignment" : "Waiting for driver acceptance"}</p><p className="mt-1 text-sm leading-5 text-zinc-600">{driverAccepted ? "Your booking is ready for the next step." : directDeliveryFailed ? `Target: ASAN ID ${requestDelivery.targetDriverId}` : driverChoice === "existing" ? `Offer sent to ASAN ID ${requestDelivery?.targetDriverId || driverId.trim().toUpperCase()}` : waitingForAdmin ? "We’ll update you when the institute assigns a driver." : "Your request has been sent to the driver selected by the institute."}</p></div>
          </div>
          {driverAccepted && <p className="mt-4 border-t border-[#E9DFCE] pt-3 text-[13px] font-bold">Monthly price: ₹{Number(bookingStatus?.quote?.totalMonthly || quote?.quote?.totalMonthly || 0).toLocaleString("en-IN")}</p>}
        </div>
        {error && <ErrorText text={error}/>}
        {driverAccepted && <button onClick={() => navigate(`/booking-payment/${bookingId}`)} className="mt-5 h-12 w-full rounded-[15px] bg-[#FFD400] font-extrabold">{bookingStatus?.status === "active" ? "View payment receipt" : "Pay monthly price"}</button>}
        {driverChoice === "existing" && !driverAccepted && <button type="button" onClick={() => { setError(""); setBookingId(""); setBookingStatus(null); setRequestDelivery(null); setDriverChoice(""); setDriverId(""); setStartDate(""); setStep(2); }} className="mt-5 h-12 w-full rounded-[15px] border border-[#E9DFCE] bg-white font-extrabold text-[#8A6100]">Request another saved driver</button>}
        <button onClick={() => navigate("/app")} className="mt-6 h-12 w-full rounded-[15px] bg-[#FFD400] font-extrabold">Return to dashboard</button>
      </div>}
      </>}
    </div>
  </main>;
}
function LocationTimeCard({ label, locationLabel, timeLabel, value, time, onLocation, onTime }) { return <section className="mt-4"><p className="mb-2 text-[13px] font-extrabold text-black">{label}</p><div className="overflow-hidden rounded-[19px] border border-[#E9DFCE] bg-white"><button type="button" onClick={onLocation} className="flex w-full items-center gap-3 border-b border-[#E9DFCE] px-3 py-3 text-left"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] bg-[#FFF0B5] text-[#6B5418]"><MapPin size={18}/></span><span className="min-w-0 flex-1"><span className="block text-sm text-zinc-600">{locationLabel}</span><span className="mt-1 block truncate text-sm font-semibold">{value || (label === "HOME" ? "Select home location" : "Select school location")}</span></span><Search size={16} className="shrink-0 text-emerald-500"/></button><label className="flex items-center gap-3 px-3 py-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] bg-[#FFF0B5] text-[#6B5418]"><Clock3 size={18}/></span><span className="min-w-0 flex-1"><span className="block text-sm text-zinc-600">{timeLabel}</span><input required type="time" value={time} onChange={onTime} className="parent-book-ride__time" /></span></label></div></section>; }
function SectionTitle({ icon, title }) { return <div className="mb-4 flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-[13px] bg-[#FFF0B5] text-[#6B5418]">{createElement(icon, { size: 18 })}</div><h2 className="text-lg font-extrabold">{title}</h2></div>; }
function Line({ label, value }) { return <div className="flex justify-between"><span>{label}</span><span className="font-bold text-black">₹{Number(value).toLocaleString("en-IN")}</span></div>; }
function ErrorText({ text }) { return <p role="alert" className="parent-book-ride__error">{text}</p>; }
function LocationButton({ label, value, onClick }) { return <button type="button" onClick={onClick} className="mt-3 flex min-h-12 w-full items-center gap-3 rounded-[15px] border border-[#E9DFCE] bg-white px-4 text-left"><MapPin size={17} className="shrink-0 text-[#6B5418]"/><span className="min-w-0 flex-1"><span className="block text-sm font-bold text-zinc-700">{label}</span><span className={`mt-0.5 block truncate text-sm ${value ? "text-black" : "text-zinc-400"}`}>{value || "Search and pin a location"}</span></span><Search size={16} className="shrink-0 text-[#6B5418]"/></button>; }
export default BookRide;










