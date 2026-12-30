import { closedCaptainRequest } from "../../utils/closedCaptainRequest";
import { canReplaceDriverRequest, isReplacementDriverAllowed, replacementDetails, requestDriverIdentity, quoteReplacement, withdrawForDriverReplacement } from "../../utils/driverReplacement";
import { schoolServicePeriod, servicePeriodLabel } from "../../utils/schoolServicePeriod";
import { isValidPreferredStartDate } from "../../utils/preferredStartDate";
import { savedDriverLabels } from "../../utils/savedDriverLabels";
import { previousBookingDetails } from "../../utils/previousBooking";
import { inspectSelectedChildBooking, readCurrentParentId, selectedChildBookingDetails } from "../../utils/childBookingEntry";
import { createElement, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import DuplicateRideWarning from "../../components/DuplicateRideWarning";
import { existingChildRideNames, readBookingHistoryForWarning } from "../../utils/duplicateRideWarning";
import { schoolBookingBackAction } from "../../utils/schoolBookingBack";
import { schoolQuoteRemainingSeconds, formatSchoolQuoteCountdown } from "../../utils/schoolQuoteTimer";
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, MapPin, Clock3, Route as RouteIcon, UserRound, Search, LoaderCircle, Plus, Trash2 } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { API } from "../../api/api";
import MapPicker from "../../components/MapPicker";
import NativePickerField from "../../components/NativePickerField";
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
  const renewalReplacement = searchParams.get('renewalReplacement') === '1';
  const [previousServiceEnd, setPreviousServiceEnd] = useState(0);
  const selectedChildId = previousBookingId ? null : searchParams.get("child");
  const replacementMode = searchParams.get("replaceDriver");
  const keepingPrevious = replacementMode === "keep";
  const replacingPrevious = replacementMode === "1" || keepingPrevious;
  const [keptBookingId, setKeptBookingId] = useState("");
  const [keepConfirm, setKeepConfirm] = useState(false);
  const [replacementBlocked, setReplacementBlocked] = useState(false);
  const [step, setStep] = useState(1);
  const [children, setChildren] = useState([emptyChild]);
  const [school, setSchool] = useState("");
  const [route, setRoute] = useState({ ...emptyRoute, pickupCoordinates: null, dropoffCoordinates: null, pickupTime: "", schoolPickupTime: "" });
  const [vehicleType, setVehicleType] = useState("AUTO");
  const [mapMode, setMapMode] = useState(null);
  const [quote, setQuote] = useState(null);
  const [quoteSeconds, setQuoteSeconds] = useState(0);
  const submissionInFlight = useRef(false);
  const [driverChoice, setDriverChoice] = useState("");
  const [driverId, setDriverId] = useState(() => getSavedDriverIds()[0] || "");
  const [previousDriverId, setPreviousDriverId] = useState("");
  const [replacementConfirm, setReplacementConfirm] = useState(false);
  const replacementInFlight = useRef(false);
  const [verifiedDrivers, setVerifiedDrivers] = useState([]);
  const [driverLabelsLoading, setDriverLabelsLoading] = useState(false);
  const [driverLabelsError, setDriverLabelsError] = useState(false);
  const [driverLabelsRetry, setDriverLabelsRetry] = useState(0);
  const savedDrivers = savedDriverLabels(getSavedDriverIds(), verifiedDrivers).filter(({id}) => isReplacementDriverAllowed(id, previousDriverId));
  useEffect(() => {
    if (step !== 3 && (step !== 2 || driverChoice !== "existing")) return;
    let active = true;
    const controller = new AbortController();
    setVerifiedDrivers([]);
    setDriverLabelsLoading(true);
    setDriverLabelsError(false);
    API.get("/bookings/saved-drivers", { signal: controller.signal, timeout: 10000 })
      .then(({ data }) => {
        if (data?.success !== true || !Array.isArray(data.data)) throw new Error("Invalid saved drivers response");
        if (active) setVerifiedDrivers(data.data);
      })
      .catch(() => { if (active) setDriverLabelsError(true); })
      .finally(() => { if (active) setDriverLabelsLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [step, driverChoice, driverLabelsRetry]);
  const [startDate, setStartDate] = useState("");
  const selectedServicePeriod = isValidPreferredStartDate(startDate) ? schoolServicePeriod(startDate) : null;
  const selectedPeriodEnded = Boolean(selectedServicePeriod && +selectedServicePeriod.endsAt <= Date.now());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [bookingId, setBookingId] = useState("");
  const [bookingStatus, setBookingStatus] = useState(null);
  const [requestDelivery, setRequestDelivery] = useState(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState("");
  const [duplicateWarning, setDuplicateWarning] = useState(null);
  const quoteActionInFlight = useRef(false);

  const [previousDetailsLoading, setPreviousDetailsLoading] = useState(true);
  const [previousDetailsMessage, setPreviousDetailsMessage] = useState("");
  useLayoutEffect(() => { scrollAppTo({ top: 0, behavior: "instant" }); }, [step]);

  const expireQuote = useCallback(() => {
    setKeepConfirm(false);
    setQuote(null);
    setQuoteSeconds(0);
    setDuplicateWarning(null);
    setError("Your monthly price has expired. Calculate a fresh price to continue.");
    setStep(1);
  }, []);

  const quoteExpiry = quote?.quote?.expiresAt;
  useEffect(() => {
    if (step !== 2) return;
    const tick = () => {
      const remaining = schoolQuoteRemainingSeconds(quoteExpiry);
      setQuoteSeconds(remaining);
      // A request already sent before expiration must be allowed to resolve.
      if (remaining === 0 && !submissionInFlight.current) expireQuote();
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("focus", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("focus", tick);
    };
  }, [step, quoteExpiry, expireQuote]);

  const handleBookingBack = useCallback(() => {
    if (keepConfirm && !loading) { setKeepConfirm(false); return true; }
    if (replacementConfirm && !loading) { setReplacementConfirm(false); return true; }
    const action = schoolBookingBackAction({ step, mapMode, loading });
    if (action === "close-map") setMapMode(null);
    else if (action === "edit-details") {
      // Keep entered children, school, locations, timings and driver preferences.
      // Recalculate a fresh verified quote before sending a request.
      setQuote(null);
      setError("");
      setStep(1);
    }
    return action !== "dashboard";
  }, [step, mapMode, loading, replacementConfirm, keepConfirm]);

  useLayoutEffect(() => {
    const onAndroidBack = (event) => {
      if (handleBookingBack()) event.preventDefault();
    };
    window.addEventListener("asan:android-back", onAndroidBack);
    return () => window.removeEventListener("asan:android-back", onAndroidBack);
  }, [handleBookingBack]);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setPreviousDetailsLoading(true);
    setReplacementBlocked(false);
    setKeptBookingId("");
    setKeepConfirm(false);
    if (replacingPrevious) { setBookingId(""); setBookingStatus(null); setRequestDelivery(null); setStep(1); setQuote(null); setQuoteSeconds(0); setError(""); setReplacementConfirm(false); }
    if (selectedChildId) {
      setStep(1);
      setQuote(null);
      setBookingId("");
      setBookingStatus(null);
      setRequestDelivery(null);
      setStartDate("");
      setPreviousDetailsMessage("");
      Promise.resolve().then(() => inspectSelectedChildBooking(API, selectedChildId, {
        parentId: readCurrentParentId(localStorage), signal: controller.signal,
      }))
        .then(({ child, action }) => {
          if (!active) return;
          if (action.kind !== "book") {
            setReplacementBlocked(true);
            setPreviousDetailsMessage("This child now has a booking or request in progress. Review the current booking on Home.");
            return;
          }
          const saved = selectedChildBookingDetails(child);
          setChildren(saved.children.map(item => ({ ...emptyChild, ...item })));
          setSchool(saved.school);
          setRoute(saved.route);
          setVehicleType(saved.vehicleType);
          setDriverChoice("");
          setDriverId("");
          setPreviousDetailsMessage("Your selected child's school and route details are filled in. Change their saved name, age or school in Children; route details can be reviewed here.");
        }).catch(() => {
          if (active) {
            setReplacementBlocked(true);
            setPreviousDetailsMessage("We couldn't verify the selected child's details. Return to Home and try again.");
          }
        }).finally(() => { if (active) setPreviousDetailsLoading(false); });
      return () => { active = false; controller.abort(); };
    }
    API.get("/bookings/mine", { signal: controller.signal, timeout: 10000 }).then(async (response) => {
      if (!active) return;
      const rows = response.data?.data || [];
      const source = previousBookingId ? rows.find(item => String(item._id) === previousBookingId) : null;
      if (renewalReplacement && (!source || source.renewalWorkflow !== "enabled" || source.renewalDecision === "end" || !["declined", "expired"].includes(source.renewalOffer?.status) && !(!source.renewalOffer && Date.parse(source.serviceEndsAt) <= Date.now()))) { setReplacementBlocked(true); setPreviousDetailsMessage("This renewal is not eligible for a replacement yet."); return; }
      const saved = replacingPrevious ? replacementDetails(source, Date.now(), { keepCurrent: keepingPrevious }) : previousBookingDetails(previousBookingId ? [source].filter(Boolean) : rows);
      if (previousBookingId && !saved) {
        if (replacingPrevious || renewalReplacement) setReplacementBlocked(true);
        setPreviousDetailsMessage(replacingPrevious ? "That request is no longer eligible for replacement. Return to your dashboard and refresh." : "That previous booking could not be loaded. Please enter your ride details below.");
        return;
      }
      if (!saved) return;
      if (replacingPrevious) {
        setPreviousDriverId(saved.previousDriverId); setDriverId(""); setStartDate(saved.startDate);
        if (keepingPrevious) setKeptBookingId(previousBookingId);
      }
      else if (renewalReplacement) {
        const cutoff = Date.parse(source.serviceEndsAt);
        setPreviousServiceEnd(cutoff);
        setPreviousDriverId(saved.driverId); saved.driverId=""; saved.driverChoice="";
        setStartDate(new Date(Math.max(cutoff,Date.now())).toLocaleDateString("en-CA",{timeZone:"Asia/Kolkata"}));
        setDriverId("");
      }
      else if (previousBookingId && saved.driverId) saved.driverChoice = 'existing';
      setChildren(saved.children.map((child) => ({ ...emptyChild, ...child })));
      setSchool(saved.school);
      if (!replacingPrevious) setRoute(saved.route);
      setVehicleType(saved.vehicleType);
      setDriverChoice(saved.driverChoice);
      if (saved.driverId) setDriverId(saved.driverId);
      setPreviousDetailsMessage(renewalReplacement ? "Your previous child, school, and route details are filled in. Choose another Captain. You can send the new request after the current paid period ends." : "Your previous booking details are filled in. Review and change anything before continuing. A new price will be calculated.");
      if (replacingPrevious) {
        try {
          const fresh = await quoteReplacement(API, saved, controller.signal);
          if (!active) return;
          const validSeconds = schoolQuoteRemainingSeconds(fresh.quote?.expiresAt);
          if (!validSeconds) throw new Error("The monthly quote has expired.");
          setRoute({ ...saved.route, ...fresh.route });
          setQuoteSeconds(validSeconds);
          setQuote(fresh);
          setStep(2);
        } catch (err) {
          if (!active) return;
          setRoute(saved.route);
          setPreviousDetailsMessage("We couldn't calculate a fresh price automatically. Your details are saved. Check the route and calculate again.");
        }
      }
    }).catch(() => {
      if (active) {
        if (replacingPrevious || renewalReplacement) setReplacementBlocked(true);
        setPreviousDetailsMessage(replacingPrevious ? "We couldn't confirm the previous request. Return to your dashboard and refresh." : "We couldn't load your previous booking details. You can still enter them below.");
      }
    }).finally(() => { if (active) setPreviousDetailsLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [previousBookingId, replacingPrevious, keepingPrevious, selectedChildId, renewalReplacement]);

  useEffect(() => {
    const pickupCoordinates = route.pickupCoordinates;
    const dropoffCoordinates = route.dropoffCoordinates;
    if (step !== 1 || !pickupCoordinates || !dropoffCoordinates) {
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
  }, [route.pickupCoordinates?.lat, route.pickupCoordinates?.lng, route.dropoffCoordinates?.lat, route.dropoffCoordinates?.lng, step]);

  useEffect(() => {
    if (step !== 3 || !bookingId) return undefined;
    let mounted = true, refreshing = false, again = false;
    const controller = new AbortController();
    const refreshStatus = async () => {
      if (!mounted) return;
      if (refreshing) { again = true; return; }
      if (replacementInFlight.current) return;
      refreshing = true;
      try {
        const response = await API.get("/bookings/mine", { signal: controller.signal, timeout: 10000 });
        const current = response.data?.success === true && Array.isArray(response.data.data)
          ? response.data.data.find((booking) => String(booking._id) === bookingId) : null;
        if (mounted && !replacementInFlight.current && current) setBookingStatus(current);
      } catch (err) {
        if (mounted && !controller.signal.aborted) console.warn("Unable to refresh booking status", err?.message);
      } finally {
        refreshing = false;
        if (again && mounted) { again = false; void refreshStatus(); }
      }
    };
    const onVisible = () => { if (document.visibilityState === "visible") void refreshStatus(); };
    void refreshStatus();
    const timer = window.setInterval(onVisible, 5000);
    window.addEventListener("asan:notification", onVisible);
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      mounted = false; controller.abort(); window.clearInterval(timer);
      window.removeEventListener("asan:notification", onVisible);
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [step, bookingId]);

  const updateChild = (index, key) => (event) => setChildren((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, [key]: event.target.value } : item));
  const getQuote = async (event, confirmed = false) => {
    event?.preventDefault();
    if (quoteActionInFlight.current) return;
    quoteActionInFlight.current = true;
    setError(""); setLoading(true);
    try {
      if (!route.distanceMeters || routeLoading) throw new Error(routeError || "Wait for Google Maps to calculate the driving route.");
      const bookingChildren = children.map((item) => ({ ...item, school: school.trim() }));
      if (!confirmed) {
        const existing = await readBookingHistoryForWarning(API);
        const names = existingChildRideNames(bookingChildren, existing.filter(booking => booking._id !== keptBookingId));
        if (names.length) { setDuplicateWarning({names}); return; }
      }
      setDuplicateWarning(null);
      const response = await API.post("/bookings/quote", { children: bookingChildren, child: bookingChildren[0], ...(selectedChildId ? { selectedChildProfileId: selectedChildId } : {}), vehicleType, workingDays: 26, route: { ...route, distanceKm: Number(route.distanceKm), durationMinutes: Number(route.durationMinutes || 0) } });
      if (selectedChildId && response.data?.data?.selectedChildProfileId !== selectedChildId) throw new Error("Saved-child booking verification is unavailable. Please try again when the update is live.");
      setRoute((current) => ({ ...current, distanceMeters: Number(response.data.data.route.distanceMeters), distanceKm: Number(response.data.data.route.distanceKm), durationMinutes: Number(response.data.data.route.durationMinutes) }));
      const validSeconds = schoolQuoteRemainingSeconds(response.data.data.quote?.expiresAt);
      if (!validSeconds) throw new Error("Your monthly price has expired. Calculate a fresh price to continue.");
      setQuoteSeconds(validSeconds);
      setQuote(response.data.data); setStep(2);
    } catch (err) { setError(err?.response?.data?.message || err?.message || "Please complete the child and route details."); }
    finally { quoteActionInFlight.current = false; setLoading(false); }
  };
  const submitRequest = async () => {
    if (submissionInFlight.current || loading || replacementBlocked) return;
    if (renewalReplacement && (!Number.isFinite(previousServiceEnd) || !previousServiceEnd || previousServiceEnd > Date.now())) { setError("Your current paid service is still active. Please send this request after it ends."); return; }

    if (!schoolQuoteRemainingSeconds(quote?.quote?.expiresAt)) { expireQuote(); return; }
    if (!isValidPreferredStartDate(startDate)) { setError("Choose a valid preferred start date."); return; }
    if (selectedPeriodEnded) { setError("Choose a start date with a monthly service period that has not ended."); return; }
    if (driverChoice === "existing" && !isReplacementDriverAllowed(driverId, previousDriverId)) { setError("Choose a different driver ASAN ID."); return; }
    if (keptBookingId) { setKeepConfirm(true); return; }
    submissionInFlight.current = true;
    setError(""); setLoading(true);
    try {
      const requestRoute = { ...quote.route, pickupTime: route.pickupTime, schoolPickupTime: route.schoolPickupTime, pickupCoordinates: quote.route.pickupCoordinates || route.pickupCoordinates, dropoffCoordinates: quote.route.dropoffCoordinates || route.dropoffCoordinates };
      const bookingChildren = quote.children || children.map((item) => ({ ...item, school: school.trim() }));
      const response = await API.post("/bookings/request", { child: bookingChildren[0], children: bookingChildren, ...(selectedChildId ? { selectedChildProfileId: selectedChildId } : {}), route: requestRoute, quote: quote.quote, driverChoice, requestedDriverId: driverId, startDate });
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
        dispatchMode: result.request?.dispatchMode || (result.nearby?.broadcastSent === true ? "nearby" : null),
        message: response.data?.message || "",
      });
      setStep(3);
    } catch (err) {
      const message = err?.response?.data?.message;
      if (!schoolQuoteRemainingSeconds(quote?.quote?.expiresAt) || (err?.response?.status === 400 && /quote has expired/i.test(message || ""))) expireQuote();
      else if (err?.response?.status === 409 && err?.response?.data?.code === "BOOKING_CHILD_OVERLAP") setDuplicateWarning({ conflict: true });
      else setError(message || "Unable to send the booking request.");
    }
    finally { submissionInFlight.current = false; setLoading(false); }
  };
  const replaceDriver = async () => {
    if (replacementInFlight.current || loading || !bookingId) return;
    replacementInFlight.current = true;
    setLoading(true); setError("");
    try {
      const closed = closedCaptainRequest(bookingStatus);
      const cancelled = closed?.expected
        ? await withdrawForDriverReplacement(API, bookingId, closed.expected)
        : await withdrawForDriverReplacement(API, bookingId);
      const priorId = closed?.driverRef || cancelled.assignedDriverId || cancelled.requestedDriverId || requestDelivery?.targetDriverId || (driverChoice === "existing" ? driverId : "");
      setPreviousDriverId(String(priorId || "").trim().toUpperCase());
      setBookingId(""); setBookingStatus(null); setRequestDelivery(null);
      setDriverChoice(""); setDriverId(""); setReplacementConfirm(false);
      setDuplicateWarning(null);
      const remaining = schoolQuoteRemainingSeconds(quote?.quote?.expiresAt);
      if (remaining > 0) { setQuoteSeconds(remaining); setStep(2); }
      else { setQuote(null); setQuoteSeconds(0); setError("Previous request withdrawn. Calculate a fresh monthly price before choosing another driver."); setStep(1); }
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Could not confirm withdrawal. Please retry before requesting another driver.");
    } finally { replacementInFlight.current = false; setLoading(false); }
  };
  const cancelClosedRequest = async () => {
    const closed = closedCaptainRequest(bookingStatus);
    if (!closed || replacementInFlight.current || loading || !bookingId) return;
    replacementInFlight.current = true;
    setLoading(true); setError("");
    try {
      await withdrawForDriverReplacement(API, bookingId, closed.expected);
      navigate("/app");
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Could not cancel the request. Refresh and try again.");
    } finally { replacementInFlight.current = false; setLoading(false); }
  };
  const withdrawKeptRequest = async () => {
    if (!keptBookingId || replacementInFlight.current || loading) return;
    replacementInFlight.current = true;
    setLoading(true); setError("");
    try {
      await withdrawForDriverReplacement(API, keptBookingId);
      setKeptBookingId(""); setKeepConfirm(false);
      if (!schoolQuoteRemainingSeconds(quote?.quote?.expiresAt)) expireQuote();
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Unable to confirm withdrawal. Check the current request on your dashboard.");
    } finally { replacementInFlight.current = false; setLoading(false); }
  };
  const statusDriver = requestDriverIdentity(bookingStatus, verifiedDrivers, requestDelivery?.targetDriverId || (driverChoice === "existing" ? driverId : ""));
  const closedRequest = closedCaptainRequest(bookingStatus);
  const alreadyCancelled = bookingStatus?.status === "cancelled";
  const driverAccepted = !closedRequest && !alreadyCancelled && (["awaiting_payment","active"].includes(bookingStatus?.status) || bookingStatus?.driverRequestId?.matchingStatus === "Accepted");
  const canReplace = canReplaceDriverRequest(bookingStatus);

  const nearbyBroadcast = bookingStatus?.driverRequestId?.dispatchMode === "nearby" || requestDelivery?.dispatchMode === "nearby";
  const waitingForAdmin = !nearbyBroadcast && driverChoice === "new" && !driverAccepted && bookingStatus?.driverRequestId?.matchingStatus !== "Offered";
  const directDeliveryFailed = !driverAccepted && ((driverChoice === "existing" && requestDelivery?.offerSent === false) || bookingStatus?.driverRequestId?.matchingStatus === "Exhausted");
  const inputClass = "parent-book-ride__field";
  if (mapMode) return <MapPicker onBack={() => setMapMode(null)} onConfirm={(place) => { setRoute((current) => { const nextPoint = { lat: place.latitude, lng: place.longitude }; const next = mapMode === "pickup" ? { ...current, pickup: place.address, pickupCoordinates: nextPoint } : { ...current, dropoff: place.address, dropoffCoordinates: nextPoint }; return { ...next, distanceMeters: null, distanceKm: "", durationMinutes: "" }; }); setMapMode(null); }} />;
  return <main className="parent-book-ride">
    <div className="parent-book-ride__shell">
      <header className="parent-book-ride__top">
        <button type="button" disabled={loading} onClick={() => { if (!handleBookingBack()) navigate("/app"); }} aria-label={step === 2 ? "Back to child and route details" : "Back to dashboard"} className="parent-book-ride__back"><ArrowLeft size={20} aria-hidden="true" /></button>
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
      {replacementBlocked && <button type="button" onClick={() => navigate("/app")} className="mt-3 min-h-12 w-full rounded-xl bg-[#FFD400] font-extrabold">Return to dashboard</button>}{step === 1 && !replacementBlocked && <form onSubmit={getQuote} className="parent-book-ride__panel rounded-[20px] border bg-white p-5 shadow-[0_12px_35px_rgba(101,76,17,0.07)]"><SectionTitle icon={UserRound} title="My Children" />
        <p className="-mt-2 mb-4 text-sm leading-5 text-zinc-600">Add every child who will use this shared monthly route. The price updates for the total number of children.</p>
        <div className="space-y-3">
          {children.map((item, index) => <div key={index} className="rounded-[18px] border border-[#EFE4D0] bg-[#FFFDF8] p-3">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[13px] font-extrabold uppercase tracking-[1px] text-[#9A6A00]">Child details</p>
              {children.length > 1 && !(selectedChildId && index === 0) && <button type="button" onClick={() => setChildren((current) => current.filter((_, itemIndex) => itemIndex !== index))} className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[14px] font-bold text-[#8D4B43]" aria-label={"Remove child " + (index + 1)}><Trash2 size={12} /> Remove</button>}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="col-span-2 text-sm font-bold text-zinc-700">Child name<input required readOnly={Boolean(selectedChildId && index === 0)} value={item.name} onChange={updateChild(index, "name")} className={inputClass} placeholder="Full name" /></label>
              <label className="text-sm font-bold text-zinc-700">Age<input required readOnly={Boolean(selectedChildId && index === 0)} type="number" min="1" max="17" value={item.age} onChange={updateChild(index, "age")} className={inputClass} placeholder="Age" /></label>
              <label className="text-sm font-bold text-zinc-700">Grade<input value={item.grade} onChange={updateChild(index, "grade")} className={inputClass} placeholder="Class" /></label>
            </div>
          </div>)}
        </div>
        <button type="button" onClick={() => setChildren((current) => [...current, { ...emptyChild, school }])} className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-[14px] border border-dashed border-[#D8B24B] bg-[#F8F5EF] text-[13px] font-extrabold text-[#8A6100]"><Plus size={15} /> Add another child</button>
        <label className="mt-4 block text-sm font-bold text-zinc-700">School<input required readOnly={Boolean(selectedChildId)} value={school} onChange={(event) => setSchool(event.target.value)} className={inputClass} placeholder="School name (shared route)" /></label>
        <div className="mt-6"><SectionTitle icon={MapPin} title="Ride information"/></div><LocationTimeCard label="HOME" locationLabel="Home location" timeLabel="Pickup time" value={route.pickup} time={route.pickupTime} onLocation={() => setMapMode("pickup")} onTime={(event) => setRoute((current) => ({ ...current, pickupTime: event.target.value }))} /><LocationTimeCard label="SCHOOL" locationLabel="School location" timeLabel="Pickup time" value={route.dropoff} time={route.schoolPickupTime} onLocation={() => setMapMode("dropoff")} onTime={(event) => setRoute((current) => ({ ...current, schoolPickupTime: event.target.value }))} /><div className="parent-book-ride__estimate-grid" aria-busy={routeLoading}>
          <label className="parent-book-ride__estimate-field text-sm font-bold text-zinc-700">
            <span>Estimated road distance</span>
            <input readOnly required value={routeLoading ? "Loading..." : route.distanceMeters ? `${route.distanceKm.toFixed(3)} km` : "--"} className={`${inputClass} bg-[#FFF9EE]`}/>
          </label>
          <label className="parent-book-ride__estimate-field text-sm font-bold text-zinc-700">
            <span>Estimated time</span>
            <input readOnly required value={routeLoading ? "Loading..." : route.durationMinutes ? `${route.durationMinutes} min` : "--"} className={`${inputClass} bg-[#FFF9EE]`}/>
          </label>
        </div><label className="mt-3 block text-sm font-bold text-zinc-700">Vehicle type<select value={vehicleType} onChange={(e) => setVehicleType(e.target.value)} className={inputClass}><option value="AUTO">Auto</option><option value="VAN">Van</option></select></label><p className="mt-2 text-sm text-zinc-600">Distance and time use the Google Maps driving route between your pinned locations.</p>{routeError && <ErrorText text={routeError}/>}{error && <ErrorText text={error}/>}<button type="submit" aria-busy={loading} disabled={loading || routeLoading || !route.distanceMeters || !route.pickupCoordinates || !route.dropoffCoordinates} className="parent-book-ride__calculate"><span>{loading ? "Calculating..." : "Calculate monthly price"}</span>{loading ? <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" size={18}/> : <ArrowRight aria-hidden="true" size={18}/>}</button></form>}
      {step === 2 && quote && <div className="space-y-4">
        {keptBookingId && <div role="status" className="rounded-xl border border-[#E9DFCE] bg-[#FFF9EE] p-3 text-sm"><b>Your current request is still active.</b><p>Choose another driver to review. No new request will be sent unless you withdraw the original.</p></div>}<div className="parent-book-ride__panel rounded-[20px] border bg-white p-5 shadow-[0_12px_35px_rgba(101,76,17,0.07)]"><SectionTitle icon={RouteIcon} title="Your monthly price"/><div className="rounded-[17px] bg-[#F8F5EF] p-4"><div className="flex flex-wrap justify-between gap-2 text-sm text-zinc-500"><span>{quote.route.distanceKm} km route · {quote.quote.childCount} {quote.quote.childCount === 1 ? "child" : "children"}</span><span role="timer" aria-live="off" className="parent-book-ride__quote-timer" data-urgent={quoteSeconds <= 60}><Clock3 size={14} aria-hidden="true"/> Expires in {formatSchoolQuoteCountdown(quoteSeconds)}</span></div><p className="mt-2 text-[13px] text-zinc-500">{(quote.children || [quote.child]).map((child) => child.name).join(", ")}</p><div className="mt-4 space-y-2 text-sm"><div><div className="flex justify-between"><span>Transport charge</span><span className="font-bold text-black">₹{Number(quote.quote.distanceCharge).toLocaleString("en-IN")}</span></div></div>{Number(quote.quote.additionalChildCharge) > 0 && <Line label="Additional child charge" value={quote.quote.additionalChildCharge}/>}<Line label={`Platform fee (${Math.round(Number(quote.quote.platformFeeRate) * 100)}%)`} value={quote.quote.platformFee}/></div><div className="mt-4 flex justify-between border-t border-[#E9DFCE] pt-4 text-lg font-extrabold"><span>Monthly total</span><span>₹{quote.quote.totalMonthly.toLocaleString("en-IN")}</span></div></div></div><div className="parent-book-ride__panel rounded-[20px] border bg-white p-5 shadow-[0_12px_35px_rgba(101,76,17,0.07)]"><SectionTitle icon={UserRound} title="Choose your driver path"/><div className="parent-book-ride__driver-options" role="group" aria-label="Choose your driver path">
          <DriverPathButton icon={UserRound} title="I already have a driver" description="Send this request to a verified ASAN driver." selected={driverChoice === "existing"} disabled={loading} onClick={() => setDriverChoice("existing")} />
          <DriverPathButton icon={Search} title="I need a new driver" description="We will search for an available driver near your route." selected={driverChoice === "new"} disabled={loading} onClick={() => setDriverChoice("new")} />
        </div>{driverChoice === "existing" && <div className="mt-4">
          <label className="block text-sm font-bold text-zinc-700">Driver ASAN ID<input value={driverId} onChange={(e) => setDriverId(e.target.value.toUpperCase())} className={inputClass} placeholder="Choose or enter ASAN ID" disabled={loading}/></label>
          {savedDrivers.length > 0 && <div className="mt-3" role="group" aria-label="Saved drivers">
            <p className="text-sm font-bold text-zinc-700">Saved drivers</p>
            <div className="mt-2 grid gap-2">
              {savedDrivers.map(({id, label, name}) => <button key={id} type="button" disabled={loading} aria-pressed={driverId === id} onClick={() => setDriverId(id)} className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-[#E9DFCE] bg-white px-3 py-2 text-left text-sm font-bold text-zinc-800 aria-pressed:border-[#B49724] aria-pressed:bg-[#FFF2B1] disabled:opacity-50"><span className="min-w-0 break-words">{label}{!name && !driverLabelsLoading && <small className="block font-normal text-zinc-500">Name unavailable</small>}</span>{driverId === id && <CheckCircle2 size={18} className="shrink-0"/>}</button>)}
            </div>
          </div>}
          {driverChoice === "existing" && !isReplacementDriverAllowed(driverId, previousDriverId) && <p role="alert" className="mt-2 text-xs text-red-700">Choose a different driver ASAN ID.</p>}
          {driverLabelsLoading && <p role="status" className="mt-2 text-xs text-zinc-500">Loading saved driver names...</p>}
          {driverLabelsError && <p role="status" className="mt-2 text-xs text-zinc-600">Could not load driver names. <button type="button" className="font-bold underline" disabled={loading} onClick={() => setDriverLabelsRetry(n => n + 1)}>Try again</button></p>}
        </div>}<label className="mt-4 block text-sm font-bold text-zinc-700">Preferred start date <span className="text-[#B91C1C]" aria-hidden="true">*</span><NativePickerField type="date" required value={startDate} aria-label="Preferred start date" onChange={(e) => { setStartDate(e.target.value); if (error === "Choose a valid preferred start date.") setError(""); }} className={inputClass} disabled={loading} aria-describedby={selectedServicePeriod ? undefined : "preferred-start-date-hint"}/></label>{!selectedServicePeriod && <p id="preferred-start-date-hint" className="mt-1 text-xs text-zinc-600">Select your start date to send the driver request.</p>}{selectedServicePeriod && <div className="mt-2 rounded-xl bg-[#F8F5EF] p-3 text-sm text-zinc-700"><b>Monthly service dates</b><p>{servicePeriodLabel(selectedServicePeriod.startsAt, selectedServicePeriod.endsAt)}</p><p className="mt-1 text-xs">{selectedPeriodEnded ? "This monthly period has ended. Choose a new start date." : "One month from your selected start date, after payment is confirmed."}</p></div>}{error && <ErrorText text={error}/>}{keepConfirm && <div className="mt-3 grid gap-2"><button type="button" disabled={loading} onClick={withdrawKeptRequest} className="min-h-11 rounded-xl bg-[#FFD400] font-extrabold">{loading ? "Withdrawing..." : "Withdraw current request"}</button><button type="button" disabled={loading} onClick={() => setKeepConfirm(false)} className="min-h-11 rounded-xl border bg-white font-bold">Keep current request</button><p className="text-xs">After withdrawal is confirmed, you can send the new request. If you leave now your current request stays active.</p></div>}<button disabled={loading || quoteSeconds <= 0 || !driverChoice || !isValidPreferredStartDate(startDate) || selectedPeriodEnded || (driverChoice === "existing" && (driverId.length < 3 || !isReplacementDriverAllowed(driverId, previousDriverId))) || replacementBlocked || keepConfirm} onClick={submitRequest} className="mt-5 flex min-h-[52px] w-full items-center justify-between rounded-[17px] bg-black px-5 font-extrabold text-white disabled:opacity-40"><span>{loading ? "Sending request..." : keptBookingId ? "Review replacement" : "Send driver request"}</span>{loading ? <LoaderCircle className="animate-spin" size={18}/> : <ArrowRight size={18}/>}</button></div></div>}
      {step === 3 && <div className="parent-book-ride__panel rounded-[20px] border bg-white p-7 text-center shadow-[0_12px_35px_rgba(101,76,17,0.07)]">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#FFF0B5] text-[#6B5418]">{closedRequest || alreadyCancelled ? <AlertCircle size={30}/> : <CheckCircle2 size={30}/>}</div>
        <h2 className="mt-4 text-2xl font-extrabold" aria-live="polite">{closedRequest?.title || (alreadyCancelled ? "Request cancelled" : directDeliveryFailed ? "Request needs attention" : driverAccepted ? "Driver accepted" : "Request sent")}</h2>
        <p className="mt-2 text-sm leading-6 text-zinc-500">{closedRequest ? closedRequest.detail : alreadyCancelled ? "Your request is cancelled. Your saved child and route details are still available." : driverAccepted ? "Your driver has accepted the request." : directDeliveryFailed ? bookingStatus?.driverRequestId?.rejectionReason || "This request is no longer waiting for a response. You can request another driver." : driverChoice === "existing" ? `Your request was sent to ASAN ID ${requestDelivery?.targetDriverId || driverId.trim().toUpperCase()}. We’re waiting for the driver to accept.` : nearbyBroadcast ? "Your request was sent to nearby available Captains. We’ll notify you when one accepts." : waitingForAdmin ? "Your request is with the ASAN Rides team. We will select a driver for you." : "The ASAN Rides team selected a driver. We’re waiting for the driver to accept."}</p>
        <div className="mt-5 rounded-[18px] bg-[#F8F5EF] p-4 text-left">
          <p className="text-[14px] font-extrabold uppercase tracking-[1.5px] text-[#6B5418]">Request progress</p>
          {statusDriver.driverId && <div className="mt-3 space-y-1 text-sm text-zinc-700"><p><b>Driver ASAN ID:</b> {statusDriver.driverId}</p><p><b>Driver name:</b> {statusDriver.name || (driverLabelsLoading ? "Loading..." : "Name unavailable")}</p></div>}
          <div className="mt-3 flex items-start gap-3">
            <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${driverAccepted ? "bg-[#E8F4EC] text-[#27804B]" : "bg-[#FFF1C8] text-[#B77D00]"}`}>{driverAccepted ? <CheckCircle2 size={15}/> : <Clock3 size={15}/>}</span>
            <div><p className="text-[13px] font-extrabold">{closedRequest?.title || (alreadyCancelled ? "Request cancelled" : driverAccepted ? "Driver accepted" : directDeliveryFailed ? (nearbyBroadcast ? "No Captain accepted" : "Offer not delivered") : nearbyBroadcast ? "Waiting for a nearby Captain" : waitingForAdmin ? "Waiting for admin assignment" : "Waiting for driver acceptance")}</p><p className="mt-1 text-sm leading-5 text-zinc-600">{closedRequest ? "No payment is needed. Cancel this request or retry with another Captain." : alreadyCancelled ? "You can return to your dashboard or book another ride." : driverAccepted ? "Your booking is ready for the next step." : directDeliveryFailed ? "Choose another driver to continue." : driverChoice === "existing" ? `Offer sent to ASAN ID ${requestDelivery?.targetDriverId || driverId.trim().toUpperCase()}` : nearbyBroadcast ? "The first available Captain to accept will be assigned." : waitingForAdmin ? "We’ll update you when our team assigns a driver." : "Your request has been sent to the driver selected by our team."}</p></div>
          </div>
          {driverAccepted && <p className="mt-4 border-t border-[#E9DFCE] pt-3 text-[13px] font-bold">Monthly price: ₹{Number(bookingStatus?.quote?.totalMonthly || quote?.quote?.totalMonthly || 0).toLocaleString("en-IN")}</p>}
        </div>
        {error && <ErrorText text={error}/>}
        {driverAccepted && <button onClick={() => navigate(`/booking-payment/${bookingId}`)} className="mt-5 h-12 w-full rounded-[15px] bg-[#FFD400] font-extrabold">{bookingStatus?.status === "active" ? "View payment receipt" : "Pay monthly price"}</button>}
        {closedRequest && <div className="mt-5 grid gap-3" aria-label="Closed Captain request actions">
          <button type="button" disabled={loading} onClick={cancelClosedRequest} className="min-h-12 w-full rounded-[15px] border border-[#E7D9D6] bg-white font-extrabold text-[#8D4B43] disabled:opacity-50">Cancel request</button>
          <button type="button" disabled={loading} onClick={() => void replaceDriver()} className="min-h-12 w-full rounded-[15px] bg-[#FFD400] font-extrabold disabled:opacity-50">Retry with another Captain</button>
        </div>}
        {!closedRequest && !alreadyCancelled && (canReplace || replacementConfirm) && (replacementConfirm ? <div className="mt-4 rounded-[16px] border border-[#E9DFCE] bg-[#FFF9EE] p-4 text-left"><p className="font-extrabold">Request another driver?</p><p className="mt-1 text-sm text-zinc-600">Withdraw the previous request now, or keep it active while reviewing a different driver. Only one request can continue to payment.</p><div className="mt-3 grid gap-2"><button type="button" disabled={loading} onClick={replaceDriver} className="min-h-11 rounded-xl bg-[#FFD400] font-extrabold disabled:opacity-50">{loading ? "Withdrawing request..." : "Withdraw and choose another driver"}</button><button type="button" disabled={loading} onClick={() => navigate("/book-ride?from=" + encodeURIComponent(bookingId) + "&replaceDriver=keep")} className="min-h-11 rounded-xl bg-[#FFF1C8] font-extrabold disabled:opacity-50">Keep and choose another driver</button><button type="button" disabled={loading} onClick={() => setReplacementConfirm(false)} className="min-h-11 rounded-xl border bg-white font-bold disabled:opacity-50">Keep current request</button></div></div> : <button type="button" disabled={loading} onClick={() => {setError(""); setReplacementConfirm(true);}} className="mt-5 h-12 w-full rounded-[15px] border border-[#E9DFCE] bg-white font-extrabold text-[#8A6100]">Request another driver</button>)}
        {!closedRequest && <button disabled={loading} onClick={() => navigate("/app")} className="mt-6 h-12 w-full rounded-[15px] bg-[#FFD400] font-extrabold">Return to dashboard</button>}
      </div>}
      </>}
    </div>
    {duplicateWarning && <DuplicateRideWarning names={duplicateWarning.names} conflict={duplicateWarning.conflict}
      onCancel={() => setDuplicateWarning(null)}
      onContinue={() => getQuote(null, true)}
      onViewExisting={() => navigate("/app?tab=home")} />}
  </main>;
}
function DriverPathButton({icon: Icon, title, description, selected, disabled, onClick}) {
  return <button type="button" className="parent-book-ride__driver-option" aria-pressed={selected} disabled={disabled} onClick={onClick}>
    <span className="parent-book-ride__driver-icon"><Icon size={21} aria-hidden="true"/></span>
    <span className="parent-book-ride__driver-copy">
      <strong>{title}</strong>
      <span>{description}</span>
    </span>
    <span className="parent-book-ride__driver-indicator" aria-hidden="true">{selected ? <CheckCircle2 size={22}/> : <ArrowRight size={18}/>}</span>
  </button>;
}
function LocationTimeCard({ label, locationLabel, timeLabel, value, time, onLocation, onTime }) { return <section className="mt-4"><p className="mb-2 text-[13px] font-extrabold text-black">{label}</p><div className="overflow-hidden rounded-[19px] border border-[#E9DFCE] bg-white"><button type="button" onClick={onLocation} className="flex w-full items-center gap-3 border-b border-[#E9DFCE] px-3 py-3 text-left"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] bg-[#FFF0B5] text-[#6B5418]"><MapPin size={18}/></span><span className="min-w-0 flex-1"><span className="block text-sm text-zinc-600">{locationLabel}</span><span className="mt-1 block truncate text-sm font-semibold">{value || (label === "HOME" ? "Select home location" : "Select school location")}</span></span><Search size={16} className="shrink-0 text-emerald-500"/></button><label className="flex items-center gap-3 px-3 py-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] bg-[#FFF0B5] text-[#6B5418]"><Clock3 size={18}/></span><span className="min-w-0 flex-1"><span className="block text-sm text-zinc-600">{timeLabel}</span><NativePickerField required type="time" aria-label={timeLabel} value={time} fallbackPeriod={label === "HOME" ? "AM" : "PM"} onChange={onTime} className="parent-book-ride__time" /></span></label></div></section>; }
function SectionTitle({ icon, title }) { return <div className="mb-4 flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-[13px] bg-[#FFF0B5] text-[#6B5418]">{createElement(icon, { size: 18 })}</div><h2 className="text-lg font-extrabold">{title}</h2></div>; }
function Line({ label, value }) { return <div className="flex justify-between"><span>{label}</span><span className="font-bold text-black">₹{Number(value).toLocaleString("en-IN")}</span></div>; }
function ErrorText({ text }) { return <p role="alert" className="parent-book-ride__error">{text}</p>; }
function LocationButton({ label, value, onClick }) { return <button type="button" onClick={onClick} className="mt-3 flex min-h-12 w-full items-center gap-3 rounded-[15px] border border-[#E9DFCE] bg-white px-4 text-left"><MapPin size={17} className="shrink-0 text-[#6B5418]"/><span className="min-w-0 flex-1"><span className="block text-sm font-bold text-zinc-700">{label}</span><span className={`mt-0.5 block truncate text-sm ${value ? "text-black" : "text-zinc-400"}`}>{value || "Search and pin a location"}</span></span><Search size={16} className="shrink-0 text-[#6B5418]"/></button>; }
export default BookRide;










