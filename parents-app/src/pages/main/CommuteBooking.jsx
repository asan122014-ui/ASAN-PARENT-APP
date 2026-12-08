import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, BriefcaseBusiness, CalendarDays, Car, Check, ChevronRight, Clock3, GraduationCap, MapPin, Phone, UserRound } from "lucide-react";
import { Link } from "react-router-dom";
import { API } from "../../api/api";
import { normalizeRiderPhone, riderFromContact } from "../../utils/commuteRiderContact";
import MapPicker from "../../components/MapPicker";
import { calculateCommuteQuote, CommuteQuoteInputError } from "../../utils/commuteFarePreview";
import { commuteDistance, formatRouteKm, mapLocation, parentHomePoint } from "../../utils/commuteDistance";
import "./ParentCommuteBooking.css";
import { scrollAppTo } from "../../layout/appViewport";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const FULL_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function getParent() {
  try { return JSON.parse(localStorage.getItem("parent") || "{}") || {}; }
  catch { return {}; }
}

export default function CommuteBooking({ mode }) {
  const office = mode === "office";
  const title = office ? "Book an office ride" : "Book a tuition ride";
  const destinationLabel = office ? "Workplace" : "Tuition centre";
  const DestinationIcon = office ? BriefcaseBusiness : GraduationCap;
  const [parent] = useState(getParent);
  const [rider, setRider] = useState("me");
  const [childId, setChildId] = useState("");
  const [childName, setChildName] = useState("");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [requestAvailability, setRequestAvailability] = useState("loading");
  const [requestStatus, setRequestStatus] = useState("");
  const [requestBusy, setRequestBusy] = useState(false);
  const requestController = useRef(null);
  const [children, setChildren] = useState([]);
  const [childrenState, setChildrenState] = useState("idle");
  const [retry, setRetry] = useState(0);
  const [pickup, setPickup] = useState(() => typeof parent.address === "string" && parent.address.trim() ? { address: parent.address.trim(), point: parentHomePoint(parent) } : null);
  const [destination, setDestination] = useState(null);
  const [period, setPeriod] = useState("monthly");
  const [otherName, setOtherName] = useState("");
  const [otherPhone, setOtherPhone] = useState("");
  const [contactNumbers, setContactNumbers] = useState([]);
  const [contactNotice, setContactNotice] = useState("");
  const [pickingContact, setPickingContact] = useState(false);
  const supportsContactPicker = typeof navigator !== "undefined" && typeof navigator.contacts?.select === "function";
  const [mapTarget, setMapTarget] = useState(null);
  const [routeEstimate, setRouteEstimate] = useState(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState("");
  const [routeRefresh, setRouteRefresh] = useState(0);
  const [days, setDays] = useState(() => office ? DAYS.slice(0, 5) : []);
  const [direction, setDirection] = useState("return");
  const [pickupTime, setPickupTime] = useState({ hour: "", minute: "", period: "AM" });
  const [returnTime, setReturnTime] = useState({ hour: "", minute: "", period: "PM" });
  const [error, setError] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [startDate, setStartDate] = useState(indiaToday);
  const [vehicleType, setVehicleType] = useState("AUTO");
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [fare, setFare] = useState(null);
  const quoteController = useRef(null);
  useEffect(() => () => quoteController.current?.abort(), []);
  const titleRef = useRef(null);
  const daysRef = useRef(null);
  const childRider = !office;
  const newChild = childRider && childId === "new-child";
  useEffect(() => () => requestController.current?.abort(), []);
  useEffect(() => {
    if (!reviewing) return;
    const controller = new AbortController();
    setRequestAvailability("loading");
    API.get("/bookings/commute-request/availability", { signal: controller.signal, timeout: 7500 })
      .then(({ data }) => {
        if (!controller.signal.aborted) {
          const available = data?.data?.available === true && (!newChild || data?.data?.tuitionGuardianContact === true);
          setRequestAvailability(available ? "ready" : "unavailable");
        }
      })
      .catch(() => { if (!controller.signal.aborted) setRequestAvailability("unavailable"); });
    return () => controller.abort();
  }, [reviewing, newChild]);
  const selectedChild = children.find((child) => String(child._id) === childId);

  const otherRider = office && rider === "other";
  const planLabel = period === "weekly" ? "weekly" : "monthly";
  const distance = commuteDistance(routeEstimate?.distanceMeters, direction);
  const retryRoute = () => { setRouteLoading(true); setRouteError(""); setRouteRefresh((value) => value + 1); };

  useEffect(() => {
    if (!pickup?.point || !destination?.point) return;
    const controller = new AbortController();
    setRouteLoading(true);
    setRouteError("");
    API.post("/bookings/route-estimate", {
      pickupCoordinates: pickup.point,
      dropoffCoordinates: destination.point,
    }, { signal: controller.signal, timeout: 15000 }).then(({ data }) => {
      if (controller.signal.aborted) return;
      if (!commuteDistance(data?.data?.distanceMeters, "one-way")) throw new Error("No valid driving route was found.");
      setRouteEstimate(data.data);
    }).catch((error) => {
      if (!controller.signal.aborted) setRouteError(error?.response?.data?.message || error.message || "Couldn't calculate the driving route.");
    }).finally(() => {
      if (!controller.signal.aborted) setRouteLoading(false);
    });
    return () => controller.abort();
  }, [pickup, destination, routeRefresh]);

  function confirmRidePin(place) {
    const pin = mapLocation(place);
    setMapTarget(null);
    if (!pin) { setError("Select a map pin with a valid address."); return; }
    setError("");
    setRouteEstimate(null);
    setRouteError("");
    setRouteLoading(Boolean(mapTarget === "pickup" ? destination?.point : pickup?.point));
    if (mapTarget === "pickup") setPickup(pin);
    else setDestination(pin);
  }

  useEffect(() => {
    scrollAppTo({ top: 0, behavior: "instant" });
    titleRef.current?.focus({ preventScroll: true });
  }, [reviewing, mapTarget, requestStatus]);

  useEffect(() => {
    if (!childRider) return;
    if (!parent._id) { setChildrenState("error"); return; }
    const controller = new AbortController();
    setChildrenState("loading");
    API.get("/children/parent/" + encodeURIComponent(parent._id), { signal: controller.signal, timeout: 10000 })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        setChildren(Array.isArray(data?.data) ? data.data.filter((child) => child?._id && child?.name) : []);
        setChildrenState("ready");
      })
      .catch(() => { if (!controller.signal.aborted) setChildrenState("error"); });
    return () => controller.abort();
  }, [childRider, parent._id, retry]);

  function chooseRider(value) {
    setError("");
    if (value === rider) return;
    setChildId("");
    if (value !== "other") {
      setOtherName("");
      setOtherPhone("");
      setContactNumbers([]);
      setContactNotice("");
    }
    setRider(value);
  }


  async function pickRiderContact() {
    if (!supportsContactPicker || pickingContact) return;
    setPickingContact(true);
    setContactNotice("");
    try {
      const [contact] = await navigator.contacts.select(["name", "tel"], { multiple: false });
      if (!contact) return;
      const { name, phones } = riderFromContact(contact);
      setOtherName(name);
      setOtherPhone(phones.length === 1 ? phones[0] : "");
      setContactNumbers(phones.length > 1 ? phones : []);
      setError("");
      if (!phones.length || !name) {
        setContactNotice("This contact is missing a usable name or number. Fill in the missing details below.");
      }
    } catch (failure) {
      if (failure?.name !== "AbortError") setContactNotice("Couldn’t open contacts. Enter the name and phone number below.");
    } finally {
      setPickingContact(false);
    }
  }

  async function handleReview(event) {
    event.preventDefault();
    if (quoteController.current) return;
    if (childRider && !newChild && (childrenState !== "ready" || !selectedChild)) {
      setError("Choose a saved child or add a new child.");
      return;
    }
    if (newChild && !childName.trim()) { setError("Enter the child's name."); return; }
    if (newChild && !normalizeRiderPhone(guardianPhone)) {
      setError("Enter a valid parent or guardian contact number.");
      return;
    }
    if (otherRider && !otherName.trim()) { setError("Enter the rider's name."); return; }
    if (otherRider && !normalizeRiderPhone(otherPhone)) { setError("Enter a 10-digit Indian number or include the country code."); return; }
    if (!pickup?.point || !destination?.point) { setError("Confirm both locations on the map."); return; }
    if (!days.length) {
      setError("Choose at least one day for your ride.");
      daysRef.current?.focus();
      return;
    }
    const controller = new AbortController();
    quoteController.current = controller;
    setQuoteLoading(true);
    setFare(null);
    setError("");
    try {
      const input = {
        mode, period, direction, vehicleType, startDate, days,
        pickupCoordinates: pickup.point, dropoffCoordinates: destination.point,
      };
      let estimate;
      try {
        const { data } = await API.post("/bookings/commute-quote", input, { signal: controller.signal, timeout: 16000 });
        if (data?.success !== true) throw new Error("No fare was returned.");
        estimate = data.data;
      } catch (failure) {
        if (failure?.response?.status !== 404 || !routeEstimate?.distanceMeters || controller.signal.aborted) throw failure;
        estimate = await calculateCommuteQuote(input, async () => routeEstimate);
      }
      if (controller.signal.aborted) return;
      if (!Number.isFinite(estimate?.quote?.total)) throw new Error("No fare was returned.");
      setFare(estimate);
      setReviewing(true);
    } catch (failure) {
      if (!controller.signal.aborted) {
        const status = failure?.response?.status;
        setError(status === 404 ? "Fares are not available yet. Try again shortly." : failure?.response?.data?.message || (failure instanceof CommuteQuoteInputError ? failure.message : "Couldn't calculate the fare. Try again."));
      }
    } finally {
      if (quoteController.current === controller) quoteController.current = null;
      if (!controller.signal.aborted) setQuoteLoading(false);
    }
  }

  async function sendRideRequest() {
    if (requestAvailability !== "ready" || requestController.current || !fare) return;
    const controller = new AbortController();
    requestController.current = controller;
    setRequestBusy(true);
    setError("");
    try {
      const { data } = await API.post("/bookings/commute-request", {
        mode, period, direction, vehicleType, startDate, days,
        rider: newChild ? "new-child" : childRider ? "child" : rider,
        childId: childRider && !newChild ? childId : undefined,
        riderName: newChild ? childName.trim() : otherRider ? otherName.trim() : undefined,
        guardianPhone: newChild ? normalizeRiderPhone(guardianPhone) : undefined,
        riderPhone: otherRider ? normalizeRiderPhone(otherPhone) : undefined,
        pickup: pickup.address, destination: destination.address,
        pickupCoordinates: pickup.point, dropoffCoordinates: destination.point,
        pickupTime: time24(pickupTime),
        returnTime: direction === "return" ? time24(returnTime) : null,
        reviewedTotalPaise: Math.round(fare.quote.total * 100),
      }, { signal: controller.signal, timeout: 25000 });
      if (!data?.success || !data.data?.requestId || !["Pending", "Assigned", "Rejected", "Cancelled"].includes(data.data.status)) {
        throw new Error("Request receipt missing.");
      }
      if (!controller.signal.aborted) setRequestStatus(data.data.status);
    } catch (failure) {
      if (controller.signal.aborted) return;
      const response = failure?.response;
      if (response?.status === 409 && Number.isFinite(response.data?.data?.quote?.total)) setFare(response.data.data);
      setError(response?.data?.message || "Couldn’t confirm your request. Try again; the same ride won’t be sent twice.");
    } finally {
      if (requestController.current === controller) requestController.current = null;
      if (!controller.signal.aborted) setRequestBusy(false);
    }
  }

  function editRideDetails() {
    if (requestBusy) return;
    setError("");
    setReviewing(false);
  }

  if (mapTarget) {
    const pin = mapTarget === "pickup" ? pickup : destination;
    const mapLabel = mapTarget === "pickup" ? "pickup location" : destinationLabel.toLowerCase();
    const center = pin?.point || pickup?.point || parentHomePoint(parent);
    return <MapPicker title={"Choose " + mapLabel} initialLatitude={center?.lat} initialLongitude={center?.lng}
      preferInitialLocation confirmationHint={"Use this pin for your " + mapLabel} onBack={() => setMapTarget(null)} onConfirm={confirmRidePin} />;
  }

  return (
    <main className="commute-booking">
      <div className="commute-booking__shell">
        <header className="commute-booking__header">
          {reviewing && !requestStatus ? (
            <button type="button" className="commute-booking__back" aria-label="Back to ride details" disabled={requestBusy} onClick={editRideDetails}><ArrowLeft size={20} aria-hidden="true" /></button>
          ) : (
            <Link to="/app" className="commute-booking__back" aria-label="Back to dashboard"><ArrowLeft size={20} aria-hidden="true" /></Link>
          )}
          <h1 tabIndex={-1} ref={titleRef}>{requestStatus ? "Ride request" : reviewing ? "Review " + planLabel + " ride" : title}</h1>
        </header>
        {requestStatus ? (
          <section className="commute-booking__review commute-booking__receipt" role="status">
            <p className="commute-booking__flag">{office ? "Office ride" : "Tuition ride"}</p>
            <h2>{requestStatus === "Pending" ? "Request sent" : requestStatus === "Assigned" ? "Driver found" : "Request closed"}</h2>
            <p>{requestStatus === "Pending" ? "We’re looking for a driver and will let you know in Notifications when we find one."
              : requestStatus === "Assigned" ? "A driver has agreed to your request. Check Notifications for the update."
              : "This request is no longer open. Contact support if you’d like help."}</p>
            <Link to="/app" className="commute-booking__cta">Back to Home</Link>
          </section>
        ) : reviewing ? (
          <section className="commute-booking__review">
            {office ? (
            <>
              <p className="commute-booking__flag">Office ride</p>
              <section className="commute-booking__fare commute-booking__fare--summary" aria-labelledby="office-fare-title">
                <h2 id="office-fare-title">Estimated {planLabel} total</h2>
                <p className="commute-booking__total-amount">{money(fare.quote.total)}</p>
                <p className="commute-booking__duration">
                  <span>Booking duration</span>
                  <strong><time dateTime={fare.startDate}>{dateLabel(fare.startDate)}</time> to <time dateTime={fare.lastDate}>{dateLabel(fare.lastDate)}</time></strong>
                </p>
              </section>
            </>
            ) : <>
              <p className="commute-booking__flag">Tuition ride</p>
              <h2>Your {planLabel} ride</h2>
              <dl>
                <div><dt>Rider</dt><dd>{newChild ? childName.trim() : selectedChild?.name}</dd></div>
                <div><dt>Pickup</dt><dd>{pickup.address}</dd></div>
                <div><dt>{destinationLabel}</dt><dd>{destination.address}</dd></div>
                <div><dt>Class days</dt><dd>{DAYS.filter((day) => days.includes(day)).join(", ")}</dd></div>
                <div><dt>Booking period</dt><dd>{period === "weekly" ? "Weekly" : "Monthly"}</dd></div>
                <div><dt>Start date</dt><dd>{dateLabel(fare.startDate)}</dd></div>
                <div><dt>Through</dt><dd>{dateLabel(fare.lastDate)}</dd></div>
                <div><dt>Ride days</dt><dd>{fare.workingDays}</dd></div>
                <div><dt>Vehicle</dt><dd>{fare.quote.vehicleType === "VAN" ? "Van" : "Auto"}</dd></div>
                <div><dt>Distance per ride day</dt><dd>{formatRouteKm(fare.route.dailyDistanceMeters)}{direction === "return" ? " (pickup + return)" : " (one-way)"}</dd></div>
                <div><dt>Trip type</dt><dd>{direction === "return" ? "Return" : "One-way"}</dd></div>
                <div><dt>Pickup time</dt><dd>{timeLabel(pickupTime)}</dd></div>
                {direction === "return" && <div><dt>Return time</dt><dd>{timeLabel(returnTime)}</dd></div>}
              </dl>
              <section className="commute-booking__fare" aria-label="Fare breakdown">
                <h3>Fare estimate</h3>
                <dl>
                  <div><dt>Fare per kilometre</dt><dd>{money(fare.quote.ratePerKm)} / km</dd></div>
                  <div><dt>Transport charge</dt><dd>{money(fare.quote.distanceCharge)}</dd></div>
                  <div><dt>Platform fee ({Math.round(fare.quote.platformFeeRate * 100)}%)</dt><dd>{money(fare.quote.platformFee)}</dd></div>
                  <div className="commute-booking__fare-total"><dt>{fare.period === "weekly" ? "Weekly" : "Monthly"} total</dt><dd>{money(fare.quote.total)}</dd></div>
                </dl>
                <p>Same fare rules as School rides. Sending a request doesn’t charge you or confirm a driver.</p>
              </section>
            </>}
            {requestAvailability === "ready" ? (
              <button type="button" onClick={sendRideRequest} disabled={requestBusy} className="commute-booking__cta">{requestBusy ? "Sending request…" : "Book ride"} <ArrowRight size={18} aria-hidden="true" /></button>
            ) : <p role="status" className="commute-booking__notice">{requestAvailability === "loading" ? "Checking driver request availability…" : "Driver requests aren’t available right now. You can still review the fare."}</p>}
            {error && <p role="alert" className="commute-booking__error">{error}</p>}
            <button type="button" onClick={editRideDetails} disabled={requestBusy} className="commute-booking__edit">Edit ride details</button>
          </section>
        ) : (
          <form className="commute-booking__form" onSubmit={handleReview} aria-busy={quoteLoading}>
            <fieldset className="commute-booking__quote-inputs" disabled={quoteLoading}>
            {office && <fieldset className="commute-booking__group">
              <legend>Who's riding?</legend>
              <div className="commute-booking__choices">
                {[["me", "You"], ["other", "For others"]].map(([value, label]) => (
                  <Toggle key={value} active={rider === value} onClick={() => chooseRider(value)}>{label}</Toggle>
                ))}
              </div>
            </fieldset>}
            {otherRider && <fieldset className="commute-booking__group commute-booking__rider-contact" disabled={pickingContact}>
              <legend>Rider details</legend>
              {supportsContactPicker && <button type="button" className="commute-booking__contact-pick" onClick={pickRiderContact}>
                <UserRound size={17} aria-hidden="true" /> {pickingContact ? "Opening contacts…" : "Choose from contacts"}
              </button>}
              {contactNotice && <p className="commute-booking__notice" role="status">{contactNotice}</p>}
              <label className="commute-booking__field">
                <UserRound size={19} aria-hidden="true" /><span><span>Rider name</span>
                  <input required maxLength={100} value={otherName} onChange={(event) => { setOtherName(event.target.value); setError(""); }} placeholder="Enter rider name" />
                </span>
              </label>
              {contactNumbers.length > 1 && <div className="commute-booking__contact-numbers" role="group" aria-label="Choose a phone number from this contact">
                <p>Choose a phone number or type one below.</p>
                {contactNumbers.map((number) => <button type="button" key={number} onClick={() => { setOtherPhone(number); setContactNumbers([]); setError(""); }}>{number}</button>)}
              </div>}
              <label className="commute-booking__field">
                <Phone size={19} aria-hidden="true" /><span><span>Rider phone number</span>
                  <input type="tel" inputMode="tel" required maxLength={32} value={otherPhone} onChange={(event) => { setOtherPhone(event.target.value); setError(""); }} placeholder="10-digit number or +country code" />
                </span>
              </label>
              <p className="commute-booking__contact-help">We share this number with the ASAN rides team when you send the request.</p>
            </fieldset>}
            {childRider && <>
              <RideChoiceField label="Choose your child" name="tuition-child" icon={UserRound} value={childId}
                options={[...children.map((child) => ({ value: String(child._id), label: child.name })), { value: "new-child", label: "+ Add a new child" }]}
                onChange={(value) => { setChildId(value); setError(""); }} stacked />
              {childrenState === "error" && <div className="commute-booking__notice" role="status"><span>Couldn’t load saved children.</span><button type="button" onClick={() => setRetry((n) => n + 1)}>Try again</button></div>}
              {childrenState === "loading" && <div className="commute-booking__notice" role="status">Loading saved children…</div>}
              {newChild && <>
                <label className="commute-booking__field"><UserRound size={19} aria-hidden="true" /><span><span>Child’s name</span><input required maxLength={100} value={childName} onChange={(event) => setChildName(event.target.value)} placeholder="Enter full name" /></span></label>
                <label className="commute-booking__field">
                  <Phone size={19} aria-hidden="true" /><span><span>Parent or guardian contact number</span>
                    <input type="tel" inputMode="tel" autoComplete="tel" required maxLength={32} value={guardianPhone} onChange={(event) => { setGuardianPhone(event.target.value); setError(""); }} placeholder="10-digit number or +country code" />
                  </span>
                </label>
              </>}
            </>}
            <MapField label="Pickup" icon={MapPin} pin={pickup} onSelect={() => setMapTarget("pickup")} />
            <MapField label={destinationLabel} icon={DestinationIcon} pin={destination} onSelect={() => setMapTarget("destination")} />
            {office ? <fieldset className="commute-booking__group">
              <legend>Booking period</legend>
              <div className="commute-booking__choices">
                <Toggle active={period === "weekly"} onClick={() => setPeriod("weekly")}>Weekly</Toggle>
                <Toggle active={period === "monthly"} onClick={() => setPeriod("monthly")}>Monthly</Toggle>
              </div>
            </fieldset> : <p className="commute-booking__flag">Monthly booking</p>}
            <fieldset className="commute-booking__group commute-booking__schedule">
              <legend>{office ? "Weekly schedule" : "Class days"}</legend>
              <div className="commute-booking__days">
                {DAYS.map((day, index) => (
                  <button key={day} type="button" ref={index === 0 ? daysRef : null} aria-label={FULL_DAYS[index]} aria-pressed={days.includes(day)}
                    onClick={() => { setError(""); setDays((current) => current.includes(day) ? current.filter((item) => item !== day) : [...current, day]); }}>
                    {day}
                  </button>
                ))}
              </div>
            </fieldset>
            <div className="commute-booking__choices" role="group" aria-label="Trip type">
              <Toggle active={direction === "one-way"} onClick={() => setDirection("one-way")}>One-way</Toggle>
              <Toggle active={direction === "return"} onClick={() => setDirection("return")}>Return</Toggle>
            </div>
            {(pickup?.point && destination?.point) && <div className="commute-booking__distance" role="status">
              {routeLoading ? <span>Calculating road distance…</span> : routeError ? <>
                <span>{routeError}</span><button type="button" onClick={retryRoute}>Retry route</button>
              </> : distance ? <>
                <strong>{formatRouteKm(distance.dailyMeters)} per ride day</strong>
                <span>{formatRouteKm(distance.oneWayMeters)} one-way{direction === "return" ? " × 2 for pickup and return" : " by road"}</span>
              </> : null}
            </div>}
            <div className="commute-booking__times">
              <RideTimeField label="Pickup time" value={pickupTime} onChange={setPickupTime} />
              {direction === "return" && <RideTimeField label="Return time" value={returnTime} onChange={setReturnTime} />}
            </div>
            <div className="commute-booking__times">
              <label className="commute-booking__field"><CalendarDays size={19} aria-hidden="true" />
                <span><span>Start date</span><input type="date" required min={indiaToday()} value={startDate} onChange={(event) => setStartDate(event.target.value)} /></span>
              </label>
            </div>
            <RideChoiceField label="Vehicle" name="commute-vehicle" icon={Car} value={vehicleType}
              options={[{ value: "AUTO", label: "Auto" }, { value: "VAN", label: "Van" }]} onChange={setVehicleType} />
            {error && <p role="alert" className="commute-booking__error">{error}</p>}
            <footer className="commute-booking__footer">
              <button type="submit" className="commute-booking__cta" disabled={routeLoading}>{quoteLoading ? "Calculating fare..." : "Review " + planLabel + " price"} <ArrowRight size={18} aria-hidden="true" /></button>
            </footer>
            </fieldset>
          </form>
        )}
      </div>
    </main>
  );
}

function RideChoiceField({ label, name, icon: Icon, value, options, onChange, stacked = false }) {
  return (
    <fieldset className="commute-booking__group commute-booking__ride-choice">
      <legend><Icon size={17} aria-hidden="true" /> {label}</legend>
      <div className={"commute-booking__ride-options" + (stacked ? " commute-booking__ride-options--stacked" : "")}>
        {options.map((option) => (
          <label key={option.value}>
            <input type="radio" name={name} required value={option.value} checked={value === option.value}
              onChange={() => onChange(option.value)} />
            <span>{option.label}</span>
            <Check size={17} aria-hidden="true" />
          </label>
        ))}
      </div>
    </fieldset>
  );
}


function Toggle({ active, onClick, children }) {
  return <button type="button" aria-pressed={active} onClick={onClick}>{active && <Check size={16} aria-hidden="true" />}{children}</button>;
}

function MapField({ label, icon: Icon, pin, onSelect }) {
  return <button type="button" className="commute-booking__field commute-booking__map-field" onClick={onSelect} aria-label={"Choose " + label.toLowerCase() + " on map"}>
    <Icon size={22} aria-hidden="true" /><span><span>{label}</span><strong>{pin?.address || "Choose on map"}</strong></span>
    <ChevronRight size={17} aria-hidden="true" />
  </button>;
}


const HOURS = Array.from({ length: 12 }, (_, index) => String(index + 1));
const MINUTES = Array.from({ length: 60 }, (_, index) => String(index).padStart(2, "0"));

function RideTimeField({ label, value, onChange }) {
  function update(key, next) {
    onChange((previous) => ({ ...previous, [key]: next }));
  }

  return (
    <div className="commute-booking__field commute-booking__time" role="group" aria-label={label}>
      <Clock3 size={19} aria-hidden="true" />
      <span>
        <span>{label}</span>
        <span className="commute-booking__time-parts">
          <select aria-label={label + " hour"} required value={value.hour} onChange={(event) => update("hour", event.target.value)}>
            <option value="">HH</option>
            {HOURS.map((hour) => <option key={hour} value={hour}>{hour}</option>)}
          </select>
          <span aria-hidden="true">:</span>
          <select aria-label={label + " minute"} required value={value.minute} onChange={(event) => update("minute", event.target.value)}>
            <option value="">MM</option>
            {MINUTES.map((minute) => <option key={minute} value={minute}>{minute}</option>)}
          </select>
          <select aria-label={label + " AM or PM"} value={value.period} onChange={(event) => update("period", event.target.value)}>
            <option value="AM">AM</option>
            <option value="PM">PM</option>
          </select>
        </span>
      </span>
    </div>
  );
}

function time24({ hour, minute, period }) {
  return String(Number(hour) % 12 + (period === "PM" ? 12 : 0)).padStart(2, "0") + ":" + minute;
}

function timeLabel({ hour, minute, period }) {
  return hour + ":" + minute + " " + period;
}


const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format;
const indiaToday = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
const dateLabel = (value) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(value + "T00:00:00Z"));
