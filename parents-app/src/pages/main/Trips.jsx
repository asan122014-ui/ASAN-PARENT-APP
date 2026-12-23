import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle, CalendarDays, Car, CheckCircle2, ChevronRight,
  Clock3, Image as ImageIcon, Loader2, MapPin, Navigation, Route, User, UsersRound, X,
} from "lucide-react";
import { API } from "../../api/api";
import { Link } from "react-router-dom";
import { completedRideHistory, filterRideHistory, rideCategoryLabels, rideHistoryFilters } from "../../utils/rideHistory";
import "./ParentTrips.css";

export default function Trips({ showChildren, onViewChange, children }) {
  return (
    <div className="parent-trips">
      <div className="parent-trips__shell app-screen-width">
        <header className="parent-trips__header">
          <div className="parent-trips__heading">
            <div><h1>Trips</h1><p>Ride history and child profiles</p></div>
            <span className="parent-trips__icon parent-trips__icon--brand"><Route size={20} aria-hidden="true" /></span>
          </div>
        </header>

        <div className="parent-trips__switch" role="group" aria-label="Trips sections">
          <button type="button" aria-pressed={!showChildren} onClick={() => onViewChange("trips")}>
            <Clock3 size={17} aria-hidden="true" /> Ride history
          </button>
          <button type="button" aria-pressed={showChildren} onClick={() => onViewChange("children")}>
            <UsersRound size={17} aria-hidden="true" /> Children
          </button>
        </div>

        <main aria-label={showChildren ? "Children" : "Ride history"}>
          {showChildren ? children : <TripHistory onOpenRequests={() => onViewChange("home")} />}
        </main>
      </div>
    </div>
  );
}

const NO_TRIPS = [];

function TripHistory({ onOpenRequests }) {
  const [result, setResult] = useState(null);
  const [retry, setRetry] = useState(0);
  const [category, setCategory] = useState("all");
  const [selectedTrip, setSelectedTrip] = useState(null);

  let parentId;
  try { parentId = JSON.parse(localStorage.getItem("parent") || "{}")?._id; } catch { /* No cached parent. */ }

  useEffect(() => {
    if (!parentId) return;
    const controller = new AbortController();
    const { signal } = controller;
    API.get(`/trip/parent/${parentId}`, { signal }).then(({ data }) => {
      if (!signal.aborted) setResult({ parentId, retry, trips: Array.isArray(data?.data) ? data.data : NO_TRIPS });
    }).catch(() => {
      if (!signal.aborted) setResult({ parentId, retry, failed: true });
    });
    return () => controller.abort();
  }, [parentId, retry]);

  const current = result?.parentId === parentId && result?.retry === retry ? result : null;
  const loading = Boolean(parentId && !current);
  const loadError = current?.failed === true;
  const trips = current?.trips || NO_TRIPS;
  const history = useMemo(() => completedRideHistory(trips), [trips]);
  const visibleRides = filterRideHistory(history, category);
  const commuteSelected = category === "office" || category === "tuition";
  const categoryLabel = rideCategoryLabels[category];

  return (
    <section className="parent-trips__content" aria-labelledby="recent-rides-title">
      <h2 id="recent-rides-title">Recent rides</h2>
      <div className="parent-trips__filters" role="group" aria-label="Ride category filters">
        {rideHistoryFilters.map(value => (
          <button key={value} type="button" aria-pressed={category === value} onClick={() => setCategory(value)}>
            {value === "all" ? "All" : rideCategoryLabels[value]}
          </button>
        ))}
      </div>
      {(!commuteSelected || visibleRides.length > 0) && (
        <dl className="parent-trips__stats" aria-label="Ride summary">
          <Stat label="Completed" value={visibleRides.length} pending={loading || loadError} />
          <Stat label="Morning" value={visibleRides.filter(({ trip }) => trip.tripType === "morning").length} pending={loading || loadError} />
          <Stat label="Afternoon" value={visibleRides.filter(({ trip }) => trip.tripType === "afternoon").length} pending={loading || loadError} />
        </dl>
      )}

      {loading ? (
        <div className="parent-trips__state" role="status">
          <Loader2 className="parent-trips__spinner" size={25} aria-hidden="true" />
          <p>Loading ride history…</p>
        </div>
      ) : loadError ? (
        <div className="parent-trips__state parent-trips__error" role="alert">
          <AlertCircle size={24} aria-hidden="true" />
          <h3>Couldn't load ride history</h3><p>Check your connection and try again.</p>
          <button className="parent-trips__action" type="button" onClick={() => setRetry(value => value + 1)}>Try again</button>
        </div>
      ) : visibleRides.length === 0 ? (
        <div className="parent-trips__state">
          <span className="parent-trips__icon" aria-hidden="true"><Route size={22} /></span>
          <h3>{commuteSelected ? `No ${categoryLabel.toLowerCase()} rides` : categoryLabel ? `No completed ${categoryLabel.toLowerCase()} rides` : "No completed rides yet"}</h3>
          <p>{commuteSelected ? `Track your ${categoryLabel.toLowerCase()} driver requests and matches on Home.` : "Your rides will appear here once they're completed."}</p>
          {commuteSelected && <Link className="parent-trips__action" to={`/app?tab=home&ride=${category}`}
            onClick={event => {
              if (!event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) onOpenRequests();
            }}>
            View {categoryLabel.toLowerCase()} requests <ChevronRight size={16} aria-hidden="true" />
          </Link>}
        </div>
      ) : (
        <div className="parent-trips__list">
          {visibleRides.map((ride, index) => (
            <TripCard key={ride.trip._id || index} {...ride} onDetails={() => setSelectedTrip(ride)} />
          ))}
        </div>
      )}

      {selectedTrip && <RideDetails {...selectedTrip} onDismiss={() => setSelectedTrip(null)} />}
    </section>
  );
}

function Stat({ label, value, pending }) {
  return <div className="parent-trips__stat"><dt>{label}</dt><dd>{pending ? "—" : value}</dd></div>;
}

function rideTimingLabel(trip) {
  return ["morning", "afternoon"].includes(trip.tripType) ? capitalize(trip.tripType) : "";
}

function CategoryBadge({ category }) {
  return <span className="parent-trips__category" data-category={category}>{rideCategoryLabels[category]}</span>;
}

function TripCard({ trip, category, onDetails }) {
  const date = trip.startTime || trip.createdAt;
  return (
    <article className="parent-trips__card">
      <header className="parent-trips__row">
        <span className="parent-trips__icon"><CalendarDays size={18} aria-hidden="true" /></span>
        <div className="parent-trips__row-text">
          <h3>{formatDate(date)}</h3>
          <div className="parent-trips__ride-meta">
            <CategoryBadge category={category} />
            {rideTimingLabel(trip) && <span className="parent-trips__ride-time">{rideTimingLabel(trip)}</span>}
          </div>
        </div>
        <StatusBadge />
      </header>
      <RideStops trip={trip} compact />
      <div className="parent-trips__row parent-trips__driver">
        <DriverAvatar trip={trip} />
        <div className="parent-trips__row-text"><p>Driver</p><strong>{getDriverName(trip)}</strong></div>
        <div className="parent-trips__distance"><p>Distance</p><strong>{getDistance(trip)}</strong></div>
      </div>
      <button className="parent-trips__action" type="button" onClick={onDetails}>
        View trip details <ChevronRight size={17} aria-hidden="true" />
      </button>
    </article>
  );
}

function DriverAvatar({ trip }) {
  return <span className="parent-trips__icon" aria-hidden="true">
    {trip.driver?.profilePhoto ? <img src={trip.driver.profilePhoto} alt="" loading="lazy" /> : <User size={18} />}
  </span>;
}

function StatusBadge() {
  return <span className="parent-trips__status"><CheckCircle2 size={13} aria-hidden="true" /> Completed</span>;
}

function RideStops({ trip, compact = false }) {
  const stops = [
    { label: "Pickup", location: getPickupLocation(trip), time: trip.pickupTime || trip.startTime },
    { label: "Drop-off", location: getDropLocation(trip), time: trip.dropTime || trip.endTime || trip.completedAt },
  ];
  return <ol className="parent-trips__stops" aria-label="Ride route" data-compact={compact}>
    {stops.map(({ label, location, time }) => <li className="parent-trips__stop" key={label}>
      <span className="parent-trips__dot" aria-hidden="true" />
      <div><strong>{label}</strong><p>{String(location)}</p></div>
      <span className="parent-trips__stop-time">{formatTime(time)}</span>
    </li>)}
  </ol>;
}

function RideDetails({ trip, category, onDismiss }) {
  const dialog = useRef(null);
  const verification = getVerification(trip);
  const protectedPhoto = Boolean(trip.trackingRunId);
  const [signedPhoto, setSignedPhoto] = useState(null);
  const tripId = trip._id || trip.id;
  const direction = trip.tripType === "morning" ? "morning-drop" : "afternoon-pickup";
  useEffect(() => {
    setSignedPhoto(null);
    if (!protectedPhoto || !tripId) return;
    const controller = new AbortController();
    const timeout = setTimeout(() => setSignedPhoto(null), 55000);
    API.get(`/trip/photo/${direction}/${encodeURIComponent(tripId)}`, { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted && /^https:\/\//.test(data?.url || "")) {
          setSignedPhoto({ tripId, url: data.url });
        }
      })
      .catch(() => {});
    return () => {
      controller.abort();
      clearTimeout(timeout);
    };
  }, [protectedPhoto, tripId, direction]);
  const photoUrl = protectedPhoto
    ? (signedPhoto?.tripId === tripId ? signedPhoto.url : null)
    : verification?.imageUrl;
  const lat = verification?.latitude;
  const lng = verification?.longitude;
  const coordinatesAvailable = lat != null && lng != null && lat !== "" && lng !== ""
    && Number.isFinite(Number(lat)) && Math.abs(Number(lat)) <= 90
    && Number.isFinite(Number(lng)) && Math.abs(Number(lng)) <= 180;
  const label = trip.tripType === "morning" ? "Morning drop photo" : "Afternoon pickup photo";
  const date = trip.startTime || trip.createdAt;
  const fields = [
    { label: "Date", value: formatDate(date), icon: <CalendarDays size={15} aria-hidden="true" /> },
    { label: "Time", value: formatTime(date), icon: <Clock3 size={15} aria-hidden="true" /> },
    { label: "Time of day", value: rideTimingLabel(trip) || "Not recorded", icon: <Car size={15} aria-hidden="true" /> },
    { label: "Distance", value: getDistance(trip), icon: <Navigation size={15} aria-hidden="true" /> },
  ];

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  useEffect(() => {
    const onBack = event => {
      event.preventDefault(); event.detail?.handle?.(); event.stopImmediatePropagation();
      onDismiss();
    };
    window.addEventListener("asan:android-back", onBack, true);
    return () => window.removeEventListener("asan:android-back", onBack, true);
  }, [onDismiss]);

  function closeOnBackdrop(event) {
    if (event.target !== event.currentTarget) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) {
      onDismiss();
    }
  }

  return (
    <dialog ref={dialog} className="parent-trips__dialog" aria-labelledby="parent-trip-details-title"
      onCancel={event => { event.preventDefault(); onDismiss(); }} onClick={closeOnBackdrop}>
      <header className="parent-trips__dialog-header">
        <div><p>Ride summary</p><h2 id="parent-trip-details-title">Trip details</h2><CategoryBadge category={category} /></div>
        <button type="button" autoFocus className="parent-trips__icon-button" aria-label="Close trip details" onClick={onDismiss}><X size={20} /></button>
      </header>
      <div className="parent-trips__dialog-body">
        <div className="parent-trips__row">
          <DriverAvatar trip={trip} />
          <div className="parent-trips__row-text"><strong>{getDriverName(trip)}</strong>
            <p>{trip.childName || trip.child?.name || "Student"}</p></div>
          <StatusBadge />
        </div>
        <dl className="parent-trips__fields">
          {fields.map(({ label, value, icon }) => <div key={label}>
            <dt>{icon} {label}</dt><dd>{value}</dd>
          </div>)}
        </dl>
        <section className="parent-trips__detail-section"><h3>Route details</h3><RideStops trip={trip} /></section>
        <section className="parent-trips__detail-section">
          <h3>{label}</h3>
          {photoUrl
            ? <img className="parent-trips__proof" src={photoUrl} referrerPolicy="no-referrer" alt={label} />
            : <div className="parent-trips__proof-empty"><ImageIcon size={21} aria-hidden="true" /> No photo available</div>}
          {coordinatesAvailable && <div className="parent-trips__photo-location">
            <h4>Photo location</h4>
            <a className="parent-trips__text-button" href={`https://www.google.com/maps?q=${Number(lat)},${Number(lng)}`}
              target="_blank" rel="noreferrer"><MapPin size={15} aria-hidden="true" /> Open in Google Maps</a>
          </div>}
        </section>
        <button type="button" className="parent-trips__action parent-trips__action--brand" onClick={onDismiss}>Done</button>
      </div>
    </dialog>
  );
}

function getDriverName(
  trip
) {
  return (
    trip?.driverName ||
    trip?.driver?.name ||
    trip?.driver?.fullName ||
    "Driver"
  );
}

/* =========================================================
   PICKUP
========================================================= */

function getPickupLocation(
  trip
) {
  return (
    trip?.route?.from ||
    trip?.pickupLocation ||
    trip?.pickupAddress ||
    trip?.child
      ?.pickupLocation ||
    "Home"
  );
}

/* =========================================================
   DROP
========================================================= */

function getDropLocation(
  trip
) {
  return (
    trip?.route?.to ||
    trip?.dropoffLocation ||
    trip?.dropLocation ||
    trip?.child
      ?.dropoffLocation ||
    trip?.child?.school ||
    "School"
  );
}

/* =========================================================
   VERIFICATION
========================================================= */

function getVerification(
  trip
) {
  if (
    !trip
  ) {
    return null;
  }

  return trip.tripType ===
    "morning"
    ? trip.morningDrop
    : trip.afternoonPickup;
}

/* =========================================================
   DISTANCE
========================================================= */

function getDistance(
  trip
) {
  const distance =
    trip?.distance ??
    trip?.distanceKm ??
    trip?.routeDistanceKm ??
    trip?.child?.routeDistance ??
    trip?.route?.distance ??
    trip?.routeDistance;

  if (
    distance ===
      undefined ||
    distance ===
      null ||
    distance ===
      ""
  ) {
    return "-- km";
  }

  if (
    typeof distance ===
    "number"
  ) {
    return `${distance.toFixed(
      1
    )} km`;
  }

  const text =
    String(
      distance
    );

  return text
    .toLowerCase()
    .includes(
      "km"
    )
    ? text
    : `${text} km`;
}

/* =========================================================
   DATE
========================================================= */

function formatDate(
  dateValue
) {
  if (
    !dateValue
  ) {
    return "N/A";
  }

  const date =
    new Date(
      dateValue
    );

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return "N/A";
  }

  return date.toLocaleDateString(
    "en-GB",
    {
      day:
        "2-digit",

      month:
        "short",

      year:
        "numeric",
    }
  );
}

/* =========================================================
   TIME
========================================================= */

function formatTime(
  dateValue
) {
  if (
    !dateValue
  ) {
    return "--:--";
  }

  /*
    Handle values such as:
    08:30
  */

  if (
    typeof dateValue ===
      "string" &&
    /^\d{2}:\d{2}$/.test(
      dateValue
    )
  ) {
    const [
      hour,
      minute,
    ] =
      dateValue.split(
        ":"
      );

    const hourNumber =
      Number(
        hour
      );

    const period =
      hourNumber >=
      12
        ? "PM"
        : "AM";

    const displayHour =
      hourNumber %
        12 ||
      12;

    return `${String(
      displayHour
    ).padStart(
      2,
      "0"
    )}:${minute} ${period}`;
  }

  const date =
    new Date(
      dateValue
    );

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return "--:--";
  }

  return date.toLocaleTimeString(
    "en-IN",
    {
      hour:
        "2-digit",

      minute:
        "2-digit",

      hour12:
        true,
    }
  );
}

/* =========================================================
   CAPITALIZE
========================================================= */

function capitalize(
  value
) {
  if (
    !value
  ) {
    return "";
  }

  return (
    value
      .charAt(0)
      .toUpperCase() +
    value.slice(
      1
    )
  );
}
