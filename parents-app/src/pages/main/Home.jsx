import { bindSessionSocket } from '../../session/session';
import { bookingStatus as getBookingStatus } from "../../utils/bookingStatus";
import {

  useEffect,

  useMemo,
  useRef,

  useState,

} from "react";



import { API } from "../../api/api";
 


import { Link, useLocation } from "react-router-dom";
import CommuteTracker from "./CommuteTracker";
import CurrentBookings from "./CurrentBookings";
import BrandLogo from "../../components/BrandLogo";
import MapPicker from "../../components/MapPicker";
import { updateParentProfile } from "../../api/parentApi";
import { homeLocationPayload, mapLocation, parentHomePoint } from "../../utils/commuteDistance";
import "./ParentHome.css";



import { io } from "socket.io-client";







import { ArrowRight, Bell, BookOpen, BriefcaseBusiness, Car, Check, ChevronDown, Clock3, MapPin, Navigation, School } from "lucide-react";



/* =========================================================

   SOCKET

========================================================= */



const SOCKET_URL =

  "https://asan-driverapp.onrender.com";



/* =========================================================

   HOME

========================================================= */



function Home({

  setTab,

  setPreviousTab,

}) {

  const [bookingOverview, setBookingOverview] = useState(null);
  const { search } = useLocation();
  const [selectedRideType, setSelectedRideType] = useState(() => {
    const rideType = new URLSearchParams(search).get("ride");
    return rideType === "office" || rideType === "tuition" ? rideType : "school";
  });
  const [showHomeMap, setShowHomeMap] = useState(false);
  const [draftHome, setDraftHome] = useState(null);
  const [savingHome, setSavingHome] = useState(false);
  const [homeLocationError, setHomeLocationError] = useState("");
  const [homeLocationNotice, setHomeLocationNotice] = useState("");
  const homeSaveInFlight = useRef(false);
  const homeLocationVersion = useRef(0);

  /* =======================================================

     STATE

  ======================================================= */



  const [

    parent,

    setParent,

  ] = useState(null);



  const [

    trips,

    setTrips,

  ] = useState([]);



  const [

    loading,

    setLoading,

  ] = useState(true);



  const [

    notificationCount,

    setNotificationCount,

  ] = useState(0);



  /* =======================================================

     LOAD STORED PARENT

  ======================================================= */



  useEffect(() => {

    try {

      const stored =

        localStorage.getItem(

          "parent"

        );



      if (stored) {

        setParent(

          JSON.parse(

            stored

          )

        );

      }

    } catch (err) {

      console.error(

        "Invalid parent data:",

        err

      );

    }

  }, []);



  /* =======================================================

     FETCH FRESH PARENT PROFILE

  ======================================================= */



  const fetchParentProfile =

    async (

      parentId

    ) => {

      try {

        if (!parentId) {

          return;

        }



        const locationVersion = homeLocationVersion.current;
        const res =

          await API.get(

            `/parent/${parentId}`

          );



        const freshParent =

          res.data?.data ||

          res.data?.parent ||

          res.data ||

          null;



        if (

          freshParent &&

          typeof freshParent ===

            "object" &&

          freshParent._id && !homeSaveInFlight.current && locationVersion === homeLocationVersion.current

        ) {

          setParent(

            freshParent

          );



          localStorage.setItem(

            "parent",

            JSON.stringify(

              freshParent

            )

          );

        }

      } catch (err) {

        console.error(

          "Parent profile fetch error:",

          err?.response?.data ||

            err

        );

      }

    };



  /* =======================================================

     FETCH DASHBOARD

  ======================================================= */



  const fetchDashboard =

    async (

      parentId,

      showLoader = true

    ) => {

      try {

        if (showLoader) {

          setLoading(true);

        }



        const res =

          await API.get(

            `/trip/parent/${parentId}`

          );



        const data =

          Array.isArray(

            res.data?.data

          )

            ? res.data.data

            : [];



        setTrips(

          data

        );



        localStorage.setItem(

          "dashboardTrips",

          JSON.stringify(

            data

          )

        );

      } catch (err) {

        console.error(

          "Dashboard error:",

          err?.response?.data ||

            err

        );

      } finally {

        if (showLoader) {

          setLoading(false);

        }

      }

    };



  /* =======================================================

     FETCH NOTIFICATION COUNT

  ======================================================= */



  const fetchNotificationCount =

    async (

      parentId

    ) => {

      try {

        const res =

          await API.get(

            `/notifications/parent/${parentId}?countOnly=true`

          );



        const count =

          res.data

            ?.unreadCount ??

          res.data

            ?.count ??

          0;



        setNotificationCount(

          count

        );

      } catch (err) {

        console.error(

          "Notification fetch error:",

          err?.response?.data ||

            err

        );



        setNotificationCount(

          0

        );

      }

    };



  /* =======================================================

     INITIAL DATA LOAD

  ======================================================= */



  useEffect(() => {

    if (!parent?._id) {

      return;

    }



    const parentId =

      parent._id;



    fetchDashboard(

      parentId

    );



    fetchNotificationCount(

      parentId

    );



    fetchParentProfile(

      parentId

    );



    const interval =

      window.setInterval(

        () => {

          if (document.visibilityState !== "visible") return;

          fetchDashboard(

            parentId,

            false

          );



          fetchParentProfile(

            parentId

          );



          fetchNotificationCount(

            parentId

          );

        },

        30000

      );



    return () => {

      window.clearInterval(

        interval

      );

    };

  }, [parent?._id]);



  /* =======================================================

     SOCKET

  ======================================================= */



  useEffect(() => {

    if (!parent?._id) {

      return;

    }



    const socket =

      io(

        SOCKET_URL,

        {

          transports: [

            "websocket",

            "polling",

          ],



          reconnection:

            true,

        }

      );
    const unbindSessionSocket = bindSessionSocket(socket);



    socket.on(

      "connect",

      () => {

        console.log(

          "Parent socket connected:",

          socket.id

        );



        socket.emit(

          "join_parent",

          String(

            parent._id

          )

        );

      }

    );



    /* =====================================================

       DRIVER ASSIGNED

    ====================================================== */



    socket.on(

      "driver_request_assigned",

      async () => {

        await Promise.all([fetchParentProfile(parent._id), fetchNotificationCount(parent._id)]);

      }

    );



    socket.on(

      "driver_assigned",

      async () => {

        await Promise.all([fetchParentProfile(parent._id), fetchNotificationCount(parent._id)]);

      }

    );



    /* =====================================================

       TRIP START

    ====================================================== */



    socket.on(

      "trip_started",

      (trip) => {

        const tripParent =

          typeof trip?.parent ===

          "object"

            ? trip.parent?._id

            : trip?.parent;



        if (

          tripParent &&

          String(

            tripParent

          ) !==

            String(

              parent._id

            )

        ) {

          return;

        }



        const startedTrip = {

          ...trip,



          uiStatus:

            "ride_started",

        };



        setTrips(

          (

            previous

          ) => {

            const remaining =

              previous.filter(

                (

                  item

                ) =>

                  item._id !==

                  trip._id

              );



            const updated = [

              startedTrip,

              ...remaining,

            ];



            localStorage.setItem(

              "dashboardTrips",

              JSON.stringify(

                updated

              )

            );



            return updated;

          }

        );

      }

    );



    /* =====================================================

       TRIP END

    ====================================================== */



    socket.on(

      "trip_ended",

      (

        endedTrip

      ) => {

        const tripParent =

          typeof endedTrip

            ?.parent ===

          "object"

            ? endedTrip

                .parent

                ?._id

            : endedTrip

                ?.parent;



        if (

          tripParent &&

          String(

            tripParent

          ) !==

            String(

              parent._id

            )

        ) {

          return;

        }



        setTrips(

          (

            previous

          ) => {

            const updated =

              previous.map(

                (

                  trip

                ) =>

                  trip._id ===

                  endedTrip._id

                    ? {

                        ...trip,

                        ...endedTrip,



                        status:

                          "completed",



                        uiStatus:

                          "completed",

                      }

                    : trip

              );



            localStorage.setItem(

              "dashboardTrips",

              JSON.stringify(

                updated

              )

            );



            return updated;

          }

        );

      }

    );



    /* =====================================================

       NOTIFICATION

    ====================================================== */



    socket.on(

      "notification",

      async (

        data

      ) => {

        const notificationParent =

          typeof data

            ?.parent ===

          "object"

            ? data

                .parent

                ?._id

            : data

                ?.parent;



        if (

          notificationParent &&

          String(

            notificationParent

          ) !==

            String(

              parent._id

            )

        ) {

          return;

        }



        await fetchNotificationCount(parent._id);



        /*
          Pickup/drop changes do not change Trip.status.
          The backend keeps an active trip as "in_transit" and
          updates pickupStatus/dropStatus instead. Refresh the
          Parent trip immediately when a ride notification arrives
          so Journey Progress advances without waiting for polling.
        */

        await fetchDashboard(

          parent._id,

          false

        );

      }

    );



    /* =====================================================

       REAL-TIME RIDE PROGRESS

    ====================================================== */



    const refreshRideProgress =

      async () => {

        await fetchDashboard(

          parent._id,

          false

        );

      };



    socket.on(

      "student_picked_up",

      refreshRideProgress

    );



    socket.on(

      "student_dropped",

      refreshRideProgress

    );



    return () => {

      unbindSessionSocket();
      socket.disconnect();

    };

  }, [parent?._id]);



  /* =======================================================

     DRIVER ASSIGNMENT

  ======================================================= */



  const assignedDriver =

    parent?.driver ||

    parent?.assignedDriver ||

    parent?.driverId ||

    null;



  const hasAssignedDriver =

    Boolean(

      typeof assignedDriver ===

        "object"

        ? assignedDriver?._id ||

            assignedDriver

              ?.driverId

        : assignedDriver

    );



  /* =======================================================

     PARENT TRIPS

  ======================================================= */



  const parentTrips =

    useMemo(

      () => {

        if (!parent?._id) {

          return [];

        }



        return trips.filter(

          (

            trip

          ) => {

            const tripParent =

              typeof trip

                .parent ===

              "object"

                ? trip

                    .parent

                    ?._id

                : trip

                    .parent;



            return (

              String(

                tripParent

              ) ===

              String(

                parent._id

              )

            );

          }

        );

      },

      [

        trips,

        parent?._id,

      ]

    );



  /* =======================================================

     SORT TRIPS

  ======================================================= */



  const sortedTrips =

    useMemo(

      () => {

        return [

          ...parentTrips,

        ].sort(

          (

            a,

            b

          ) =>

            new Date(

              b.startTime ||

                b.createdAt ||

                0

            ) -

            new Date(

              a.startTime ||

                a.createdAt ||

                0

            )

        );

      },

      [

        parentTrips,

      ]

    );

  const liveRideGroups = useMemo(() => {
    const groups = new Map();
    sortedTrips
      .filter(isChildOnLiveRide)
      .forEach((trip) => {
        const driver = trip.driver || trip.assignedDriver || {};
        const driverId = String(
          driver.driverId || trip.driverId || trip.assignedDriverId || parent?.driverId || ""
        ).trim();
        if (!driverId) return;
        if (!groups.has(driverId)) groups.set(driverId, { driverId, children: new Map() });
        const group = groups.get(driverId);
        const child = typeof trip.child === "object" ? trip.child : null;
        const childId = String(child?._id || trip.child?._id || trip.child || trip.childName || trip._id);
        if (!group.children.has(childId)) group.children.set(childId, { trip, child });
      });
    return Array.from(groups.values(), (group) => ({ ...group, children: Array.from(group.children.values()) }));
  }, [sortedTrips, parent?.driverId]);



  const liveTrip = sortedTrips.find(isChildOnLiveRide) || null;

  const driverName =

    liveTrip

      ?.driver

      ?.name ||

    liveTrip

      ?.driverName ||

    liveTrip

      ?.driver

      ?.fullName ||

    (

      typeof assignedDriver ===

        "object"

        ? assignedDriver

            ?.name

        : ""

    ) ||

    "";



  const driverPhoto =

    liveTrip

      ?.driver

      ?.profilePhoto ||

    (

      typeof assignedDriver ===

        "object"

        ? assignedDriver

            ?.profilePhoto

        : null

    ) ||

    null;



  const vehicleNumber =

    liveTrip

      ?.vehicleNumber ||

    liveTrip

      ?.driver

      ?.vehicleNumber ||

    (

      typeof assignedDriver ===

        "object"

        ? assignedDriver

            ?.vehicleNumber

        : ""

    ) ||

    "";





  const openDriverTracking = (driverId) => {
    if (driverId) localStorage.setItem("selectedTrackingDriverId", driverId);
    else localStorage.removeItem("selectedTrackingDriverId");
    setTab("tracking");
  };
  const goToNotifications = () => {
    setPreviousTab?.("home");
    setTab("notifications");
  };
  const scheduledBooking = bookingOverview?.find((booking) => booking.status === "active");
  const pendingBooking = bookingOverview?.find((booking) => booking.status !== "active");
  const homeAddress = typeof parent?.address === "string" ? parent.address.trim() : "";
  const bookingType = RIDE_TYPES.find((option) => option.id === selectedRideType);
  const pickupTime = formatPickupTime(scheduledBooking?.route?.pickupTime);

  async function saveHomeLocation() {
    if (!draftHome || homeSaveInFlight.current) return;
    homeSaveInFlight.current = true;
    homeLocationVersion.current += 1;
    setSavingHome(true);
    setHomeLocationError("");
    try {
      const payload = homeLocationPayload(draftHome);
      const response = await updateParentProfile(payload);
      if (response?.success !== true || !response?.data?.address) {
        throw new Error(response?.message || "We couldn't confirm that your location was saved.");
      }
      const saved = response.data;
      const location = saved.homeLocation || { type: "Point", coordinates: [payload.longitude, payload.latitude] };
      const cacheFields = { address: saved.address, homeLocation: location, latitude: payload.latitude, longitude: payload.longitude };
      setParent((current) => ({ ...current, ...cacheFields }));
      try {
        const cached = JSON.parse(localStorage.getItem("parent") || "{}");
        if (cached?._id && String(cached._id) === String(parent?._id)) {
          localStorage.setItem("parent", JSON.stringify({ ...cached, ...cacheFields }));
        }
      } catch { /* The server is the source of truth; cache on the next profile load. */ }
      setDraftHome(null);
      setHomeLocationNotice("Home location saved.");
    } catch (error) {
      setHomeLocationError(error?.response?.data?.message || error.message || "Couldn't save your location. Try again.");
    } finally {
      homeSaveInFlight.current = false;
      setSavingHome(false);
    }
  }

  if (showHomeMap) {
    const center = (draftHome && draftHome.point) || parentHomePoint(parent);
    return <MapPicker title="Choose home location" initialLatitude={center?.lat} initialLongitude={center?.lng}
      preferInitialLocation={Boolean(center)} onBack={() => setShowHomeMap(false)} onConfirm={(place) => {
        setHomeLocationNotice("");
        const pin = mapLocation(place);
        if (pin) { setDraftHome(pin); setHomeLocationError(""); }
        else setHomeLocationError("Choose a location that has a valid address.");
        setShowHomeMap(false);
      }} />;
  }

  return (
    <div className="parent-home">
      <div className="parent-home__shell app-screen-width">
        <header className="parent-home__header">
          <div className="parent-home__top">
            <BrandLogo className="parent-home__logo" />
            <button type="button" className="parent-home__notifications" onClick={goToNotifications} aria-label="Notifications">
              <Bell size={21} strokeWidth={1.9} aria-hidden="true" />
              {notificationCount > 0 && (
                <span className="parent-home__badge">{notificationCount > 99 ? "99+" : notificationCount}</span>
              )}
            </button>
          </div>
          <button type="button" className="parent-home__location parent-home__location-button" onClick={() => {
            setHomeLocationNotice(""); setHomeLocationError(""); setShowHomeMap(true);
          }} disabled={savingHome} aria-label={homeAddress ? "Change home location" : "Set home location"} title={homeAddress || undefined}>
            <MapPin size={17} aria-hidden="true" /><span>{homeAddress || "Set home location"}</span><ChevronDown size={16} aria-hidden="true" />
          </button>
          {draftHome && <section className="parent-home__location-review" aria-label="Confirm new home location">
            <strong>Save this home location?</strong>
            <p>{draftHome.address}</p>
            <div><button type="button" disabled={savingHome} onClick={() => { setDraftHome(null); setHomeLocationError(""); }}>Cancel</button>
            <button type="button" disabled={savingHome} onClick={saveHomeLocation}>{savingHome ? "Saving…" : "Save location"}</button></div>
          </section>}
          {homeLocationError && <p role="alert" className="parent-home__location-error">{homeLocationError}</p>}
          {homeLocationNotice && <p role="status" className="parent-home__location-success">{homeLocationNotice}</p>}
        </header>

        <main className="parent-home__main" aria-label="Parent dashboard">
          <section className="parent-home__booking-picker" aria-labelledby="monthly-ride-title">
            <h2 id="monthly-ride-title" className="parent-home__title">Book a monthly ride</h2>
            <div className="parent-home__ride-types" role="group" aria-label="Ride type">
              {RIDE_TYPES.map(({ id, label, Icon }) => (
                <button key={id} type="button" aria-pressed={selectedRideType === id} onClick={() => setSelectedRideType(id)}>
                  <Icon size={23} strokeWidth={1.9} aria-hidden="true" /><span>{label}</span>
                  {selectedRideType === id && <Check className="parent-home__type-check" size={13} aria-hidden="true" />}
                </button>
              ))}
            </div>
            <Link className="parent-home__book no-underline" to={bookingType.path}>
              <span>{selectedRideType === "office" ? "Book an office ride" : selectedRideType === "tuition" ? "Book a tuition ride" : "Book a school ride"}</span>
              <ArrowRight size={19} aria-hidden="true" />
            </Link>
          </section>

          {selectedRideType === "school" ? <CurrentBookings onBookingsChange={setBookingOverview} /> : (
            <CommuteTracker key={selectedRideType} mode={selectedRideType} label={bookingType.label} />
          )}

          {selectedRideType === "school" && <section className="parent-home__overview" aria-labelledby="school-live-trip-title">
            <h2 id="school-live-trip-title" className="parent-home__title">Live trip</h2>
            {liveRideGroups.length > 0 ? liveRideGroups.map((group) => (
              <LiveRideCard key={group.driverId} childrenOnRide={group.children} onTrack={() => openDriverTracking(group.driverId)} />
            )) : liveTrip ? (
              <LiveRideCard childrenOnRide={[{ trip: liveTrip, child: liveTrip.child }]} onTrack={hasAssignedDriver ? () => openDriverTracking() : undefined} />
            ) : loading ? (
              <div className="parent-home__ride-card parent-home__summary" role="status"><Clock3 size={19} aria-hidden="true" /> Checking your ride status…</div>
            ) : scheduledBooking ? (
              <div className="parent-home__ride-card parent-home__summary">
                <span className="parent-home__summary-icon"><Clock3 size={19} aria-hidden="true" /></span>
                <div><h3>{pickupTime ? "Scheduled pickup" : "School ride scheduled"}</h3>
                  <p>{[pickupTime, scheduledBooking.children?.[0]?.school || scheduledBooking.child?.school].filter(Boolean).join(" · ") || "Your trip will appear here when it starts."}</p>
                </div>
              </div>
            ) : pendingBooking ? (
              <div className="parent-home__ride-card parent-home__summary">
                <span className="parent-home__summary-icon"><Clock3 size={19} aria-hidden="true" /></span>
                <div><h3>{getBookingStatus(pendingBooking).title}</h3><p>{getBookingStatus(pendingBooking).detail}</p></div>
              </div>
            ) : (
              <div className="parent-home__ride-card parent-home__summary">
                {driverPhoto ? <img className="parent-home__driver-photo" src={driverPhoto} alt="" /> : <span className="parent-home__summary-icon"><Car size={19} aria-hidden="true" /></span>}
                <div><h3>No live ride right now</h3><p>{hasAssignedDriver ? [driverName || "Driver assigned", vehicleNumber].filter(Boolean).join(" · ") : "Your school trip will appear here when it starts."}</p></div>
              </div>
            )}
          </section>}
        </main>
      </div>
    </div>
  );
}

const RIDE_TYPES = [
  { id: "school", label: "School", Icon: School, path: "/book-ride" },
  { id: "office", label: "Office", Icon: BriefcaseBusiness, path: "/book-office" },
  { id: "tuition", label: "Tuition", Icon: BookOpen, path: "/book-tuition" },
];

function formatPickupTime(value) {
  const match = typeof value === "string" && /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  if (!match) return "";
  const hour = Number(match[1]);
  return (hour % 12 || 12) + ":" + match[2] + (hour < 12 ? " AM" : " PM");
}

function isChildOnLiveRide(trip) {
  const status = normalizeStatus(trip.child?.status || trip.childStatus || trip.uiStatus);
  return status !== "absent" && isRideActive(trip.status || trip.uiStatus) && getRideStage(trip) < 3;
}

function LiveRideCard({ childrenOnRide, onTrack }) {
  return <article className="parent-home__ride-card parent-home__live">
    <header className="parent-home__live-header">
      <h3>Live school ride</h3>
      <span className="parent-home__live-pill">Live</span>
    </header>
    {childrenOnRide.map(({ trip, child }, index) => {
      const stage = getRideStage(trip);
      const name = child?.name || trip.childName || "School rider";
      const school = child?.school || trip.schoolName;
      const eta = typeof trip.eta === "string" && /^(?:\d{1,2}:\d{2}(?:\s*[AP]M)?|\d{1,3}\s*(?:min(?:s|utes?)?))$/i.test(trip.eta.trim()) ? trip.eta.trim() : null;
      const steps = [
        { label: "Picked up", done: stage >= 2, active: false },
        { label: stage >= 2 ? "On the way" : "To pickup", done: false, active: true },
        { label: "At school", done: false, active: false },
      ];
      return <div key={trip._id || index} className="parent-home__live-rider">
        <p className="parent-home__live-name">{name}{typeof school === "string" && school ? " · " + school : ""}</p>
        <ol className="parent-home__timeline" aria-label="Journey progress">
          {steps.map(({ label, done, active }) => <li key={label} data-done={done} aria-current={active ? "step" : undefined}>
            <span aria-hidden="true">{done && <Check size={13} strokeWidth={3} />}</span>{label}
          </li>)}
        </ol>
        {eta && <p className="parent-home__eta">ETA {eta}</p>}
      </div>;
    })}
    {onTrack && <button type="button" onClick={onTrack} className="parent-home__track">
      <Navigation size={15} aria-hidden="true" /> Track live
    </button>}
  </article>;
}

function isRideActive(

  status

) {

  const value =

    normalizeStatus(

      status

    );



  return [

    "started",

    "ride_started",

    "trip_started",

    "active",

    "in_transit",

    "on_the_way",

    "ontheway",

    "onway",

    "moving",

    "enroute",

    "en_route",

    "pickup",

    "picked_up",

    "pickedup",

    "onboard",

    "arriving",

    "nearby",

    "at_pickup",

    "pickup_completed",

  ].includes(value);

}



/* =========================================================

   STATUS → STAGE

========================================================= */



function getRideStage(

  tripOrStatus

) {

  const trip =

    tripOrStatus &&

    typeof tripOrStatus ===

      "object"

      ? tripOrStatus

      : null;



  const value =

    normalizeStatus(

      trip

        ? trip.status ||

            trip.uiStatus

        : tripOrStatus

    );



  const childStatus =

    normalizeStatus(

      trip?.child?.status ||

        trip?.childStatus ||

        ""

    );



  /*
    IMPORTANT:

    The backend keeps an active Trip.status as "in_transit"
    throughout the ride. Pickup and drop are stored separately
    in pickupStatus/dropStatus. Therefore those flags must take
    priority over the generic Trip.status.
  */



  if (

    trip?.dropStatus === true ||

    Boolean(

      trip?.dropTime

    ) ||

    childStatus ===

      "dropped" ||

    [

      "completed",

      "complete",

      "reached",

      "trip_ended",

      "ended",

      "finished",

      "dropped",

      "drop_completed",

    ].includes(value)

  ) {

    return 3;

  }



  if (

    trip?.pickupStatus === true ||

    Boolean(

      trip?.pickupTime

    ) ||

    childStatus ===

      "onboard" ||

    [

      "pickup",

      "picked_up",

      "pickedup",

      "onboard",

      "pickup_completed",

    ].includes(value)

  ) {

    return 2;

  }



  if (

    [

      "in_transit",

      "active",

      "on_the_way",

      "ontheway",

      "onway",

      "moving",

      "enroute",

      "en_route",

      "arriving",

      "nearby",

      "at_pickup",

    ].includes(value)

  ) {

    return 1;

  }



  return 0;

}



/* =========================================================

   RIDE TITLE

========================================================= */



function normalizeStatus(

  status

) {

  return String(

    status || ""

  )

    .trim()

    .toLowerCase()

    .replace(

      /\s+/g,

      "_"

    )

    .replace(

      /-/g,

      "_"

    );

}



export default Home;


