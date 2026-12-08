import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  AlertCircle,
  CalendarDays,
  ChevronRight,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  MapPin,
  Navigation,
  Route,
  User,
  X,
  Car,
  Image,
} from "lucide-react";

import {
  API,
} from "../../api/api";
import BrandLogo from "../../components/BrandLogo";
import "./ParentTrips.css";


/* =========================================================
   MAIN
========================================================= */

function Trips({
}) {
  /* =======================================================
     STATE
  ======================================================= */

  const [
    trips,
    setTrips,
  ] =
    useState([]);

  const [
    loading,
    setLoading,
  ] =
    useState(true);
  const [loadError, setLoadError] = useState(false);

  const [
    selectedTrip,
    setSelectedTrip,
  ] =
    useState(null);

  const [
    photoLocation,
    setPhotoLocation,
  ] =
    useState(
      "Loading..."
    );

  /* =======================================================
     PARENT
  ======================================================= */

  let parent = {};

  try {
    parent =
      JSON.parse(
        localStorage.getItem(
          "parent"
        )
      ) || {};
  } catch {
    parent = {};
  }

  const parentId =
    parent?._id;

  /* =======================================================
     FETCH TRIPS
  ======================================================= */

  useEffect(() => {
    if (
      parentId
    ) {
      fetchTrips();
    } else {
      setLoading(
        false
      );
    }
  }, [
    parentId,
  ]);

  const fetchTrips =
    async () => {
      try {
        setLoading(
          true
        );

        setLoadError(false);
        /*
          BACKEND:

          GET
          /api/trip/parent/:parentId
        */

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

        const sorted =
          [
            ...data,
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

        setTrips(
          sorted
        );
      } catch (
        err
      ) {
        setLoadError(true);
        console.error(
          "Trips fetch error:",

          err?.response
            ?.data ||
            err
        );
      } finally {
        setLoading(
          false
        );
      }
    };

  /* =======================================================
     REVERSE GEOCODING
  ======================================================= */

  const getAddressFromCoords =
    async (
      lat,
      lng
    ) => {
      try {
        const res =
          await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`
          );

        const data =
          await res.json();

        return (
          data?.display_name ||
          "Location not available"
        );
      } catch (
        err
      ) {
        console.error(
          "Geocoding error:",
          err
        );

        return "Location not available";
      }
    };

  /* =======================================================
     PHOTO LOCATION
  ======================================================= */

  useEffect(() => {
    if (
      !selectedTrip
    ) {
      return;
    }

    const verification =
      getVerification(
        selectedTrip
      );

    if (
      verification
        ?.latitude !=
        null &&
      verification
        ?.longitude !=
        null
    ) {
      setPhotoLocation(
        "Loading..."
      );

      getAddressFromCoords(
        verification.latitude,
        verification.longitude
      )
        .then(
          setPhotoLocation
        )
        .catch(
          () =>
            setPhotoLocation(
              "Location not available"
            )
        );
    } else {
      setPhotoLocation(
        "Location not available"
      );
    }
  }, [
    selectedTrip,
  ]);

  /* =======================================================
     COMPLETED TRIPS
  ======================================================= */

  const historyTrips =
    useMemo(
      () =>
        trips.filter(
          (
            trip
          ) =>
            String(
              trip.status ||
                ""
            )
              .trim()
              .toLowerCase() ===
            "completed"
        ),

      [
        trips,
      ]
    );

  /* =======================================================
     STATS
  ======================================================= */

  const totalCompleted =
    historyTrips.length;

  const morningTrips =
    historyTrips.filter(
      (
        trip
      ) =>
        trip.tripType ===
        "morning"
    ).length;

  const afternoonTrips =
    historyTrips.filter(
      (
        trip
      ) =>
        trip.tripType ===
        "afternoon"
    ).length;

  /* =======================================================
     UI
  ======================================================= */

  return (
    <div className="parent-trips">
      <div className="parent-trips__shell app-screen-width">
        <header className="parent-trips__header">
          <BrandLogo className="parent-trips__logo" />
          <div className="parent-trips__heading">
            <div>
              <h1>Ride History</h1>
              <p>Review your child’s completed school rides.</p>
            </div>
            <span className="parent-trips__heading-icon" aria-hidden="true"><Route size={22} /></span>
          </div>
        </header>

        <section className="parent-trips__stats" aria-label="Ride summary">
          <StatBox value={loading || loadError ? "—" : totalCompleted} label="Completed" />
          <StatBox value={loading || loadError ? "—" : morningTrips} label="Morning" />
          <StatBox value={loading || loadError ? "—" : afternoonTrips} label="Afternoon" />
        </section>

        <main className="parent-trips__history" aria-labelledby="recent-rides-title" aria-busy={loading}>
          <h2 id="recent-rides-title">Recent Rides</h2>
          {loading ? (
            <div className="parent-trips__list" role="status">
              <span className="sr-only">Loading ride history</span>
              <div aria-hidden="true"><Skeleton /></div>
              <div aria-hidden="true"><Skeleton /></div>
            </div>
          ) : loadError ? (
            <div className="parent-trips__state parent-trips__error" role="alert">
              <AlertCircle size={24} aria-hidden="true" />
              <h3>Couldn’t load ride history</h3>
              <p>Check your connection and try again.</p>
              <button className="parent-trips__retry" type="button" onClick={fetchTrips}>Try again</button>
            </div>
          ) : historyTrips.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="parent-trips__list">
              {historyTrips.map((trip, index) => (
                <TripCard key={trip._id || index} trip={trip} onDetails={() => setSelectedTrip(trip)} />
              ))}
            </div>
          )}
        </main>
      </div>
      {/* =================================================
          TRIP DETAILS MODAL
      ================================================= */}

      {selectedTrip && (
        <div
          className="
            fixed
            inset-0
            z-[120]
            flex
            items-center
            justify-center
            bg-[#6E6037]/30
            p-4
            backdrop-blur-[4px]
          "
          onClick={() =>
            setSelectedTrip(
              null
            )
          }
        >
          <div
            onClick={(
              event
            ) =>
              event.stopPropagation()
            }
            role="dialog"
            aria-modal="true"
            aria-labelledby="parent-trip-details-title"
            className="
              parent-trips__dialog
              max-h-[calc(100dvh-6rem)]
              -translate-y-5
              sm:max-h-[90vh]
              w-full
              max-w-[420px]
              overflow-y-auto
              rounded-[28px]
              border
              border-[#ECD583]
              bg-[#FFFEFB]
              shadow-[0_24px_70px_rgba(89,68,11,0.18)]
            "
          >
            {/* =================================================
                MODAL HEADER
            ================================================= */}

            <div
              className="
                parent-trips__dialog-header
                relative
                overflow-hidden
                border-b
                border-[#EFE0AE]
                bg-[#FFF8DF]
                px-5
                pb-5
                pt-5
              "
            >
              <div
                className="
                  absolute
                  -right-12
                  -top-14
                  h-36
                  w-36
                  rounded-full
                  bg-[#FFDF7A]
                  opacity-40
                "
              />

              <div
                className="
                  relative
                  z-10
                  flex
                  items-start
                  justify-between
                  gap-4
                "
              >
                <div>
                  <div
                    className="
                      mb-2
                      flex
                      items-center
                      gap-2
                    "
                  >
                    <FileText
                      size={
                        13
                      }
                      className="
                        text-[#C68800]
                      "
                    />

                    <span
                      className="
                        text-[9px]
                        font-extrabold
                        uppercase
                        tracking-[1.5px]
                        text-[#B77D00]
                      "
                    >
                      Ride Summary
                    </span>
                  </div>

                  <h2
                    id="parent-trip-details-title"
                    className="
                      text-[23px]
                      font-extrabold
                      text-black
                    "
                  >
                    Trip Details
                  </h2>

                  <p
                    className="
                      parent-trips__dialog-subtitle
                      mt-1
                      text-[10px]
                      text-zinc-500
                    "
                  >
                    Complete ride
                    information and
                    verification.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setSelectedTrip(
                      null
                    )
                  }
                  aria-label="Close trip details"
                  className="
                    parent-trips__dialog-close
                    flex
                    h-10
                    w-10
                    shrink-0
                    items-center
                    justify-center
                    rounded-[13px]
                    border
                    border-[#EAD68E]
                    bg-white
                    text-black
                    transition
                    hover:bg-[#FFF0BB]
                  "
                >
                  <X
                    size={
                      19
                    }
                  />
                </button>
              </div>
            </div>

            {/* =================================================
                BODY
            ================================================= */}

            <div
              className="
                p-5
              "
            >
              {/* =================================================
                  DRIVER
              ================================================= */}

              <div
                className="
                  flex
                  items-center
                  gap-3
                  rounded-[18px]
                  border
                  border-[#EDDA98]
                  bg-[#FFF9E7]
                  p-4
                "
              >
                <div
                  className="
                    flex
                    h-12
                    w-12
                    shrink-0
                    items-center
                    justify-center
                    overflow-hidden
                    rounded-[15px]
                    bg-[#FFE8A1]
                    text-black
                  "
                >
                  {selectedTrip
                    ?.driver
                    ?.profilePhoto ? (
                    <img
                      src={
                        selectedTrip
                          .driver
                          .profilePhoto
                      }
                      alt="Driver"
                      className="
                        h-full
                        w-full
                        object-cover
                      "
                    />
                  ) : (
                    <User
                      size={
                        22
                      }
                    />
                  )}
                </div>

                <div
                  className="
                    min-w-0
                    flex-1
                  "
                >
                  <p
                    className="
                      truncate
                      text-[15px]
                      font-bold
                      text-black
                    "
                  >
                    {getDriverName(
                      selectedTrip
                    )}
                  </p>

                  <p
                    className="
                      mt-[2px]
                      truncate
                      text-[10px]
                      text-zinc-500
                    "
                  >
                    {selectedTrip
                      .childName ||
                      selectedTrip
                        .child
                        ?.name ||
                      "Student"}
                  </p>
                </div>

                <StatusBadge />
              </div>

              {/* =================================================
                  BASIC INFO
              ================================================= */}

              <div
                className="
                  mt-4
                  grid
                  grid-cols-2
                  gap-3
                "
              >
                <InfoTile
                  label="Date"
                  value={formatDate(
                    selectedTrip
                      .startTime ||
                      selectedTrip
                        .createdAt
                  )}
                  icon={
                    <CalendarDays
                      size={
                        17
                      }
                    />
                  }
                />

                <InfoTile
                  label="Time"
                  value={formatTime(
                    selectedTrip
                      .startTime ||
                      selectedTrip
                        .createdAt
                  )}
                  icon={
                    <Clock
                      size={
                        17
                      }
                    />
                  }
                />

                <InfoTile
                  label="Trip Type"
                  value={
                    selectedTrip
                      .tripType
                      ? capitalize(
                          selectedTrip
                            .tripType
                        )
                      : "N/A"
                  }
                  icon={
                    <Car
                      size={
                        17
                      }
                    />
                  }
                />

                <InfoTile
                  label="Distance"
                  value={getDistance(
                    selectedTrip
                  )}
                  icon={
                    <Navigation
                      size={
                        17
                      }
                    />
                  }
                />
              </div>

              {/* =================================================
                  ROUTE
              ================================================= */}

              <div
                className="
                  mt-5
                  rounded-[18px]
                  border
                  border-[#EDDEAE]
                  bg-white
                  p-4
                "
              >
                <div
                  className="
                    mb-4
                    flex
                    items-center
                    gap-2
                  "
                >
                  <Route
                    size={
                      16
                    }
                    className="
                      text-[#C98C00]
                    "
                  />

                  <p
                    className="
                      text-[13px]
                      font-bold
                      text-black
                    "
                  >
                    Route Details
                  </p>
                </div>

                <RouteDetailRow
                  type="pickup"
                  label="Pickup"
                  location={getPickupLocation(
                    selectedTrip
                  )}
                />

                <div
                  className="
                    ml-[7px]
                    h-7
                    w-[2px]
                    bg-[#FFB400]
                  "
                />

                <RouteDetailRow
                  type="drop"
                  label="Drop-off"
                  location={getDropLocation(
                    selectedTrip
                  )}
                />
              </div>

              {/* =================================================
                  PHOTO
              ================================================= */}

              <VerificationPhoto
                trip={
                  selectedTrip
                }
              />

              {/* =================================================
                  PHOTO LOCATION
              ================================================= */}

              <PhotoLocation
                trip={
                  selectedTrip
                }
                photoLocation={
                  photoLocation
                }
              />

              {/* =================================================
                  CLOSE
              ================================================= */}

              <button
                type="button"
                onClick={() =>
                  setSelectedTrip(
                    null
                  )
                }
                className="
                  parent-trips__dialog-done
                  mt-5
                  flex
                  h-[50px]
                  w-full
                  items-center
                  justify-center
                  rounded-[14px]
                  bg-[#FFB400]
                  text-[13px]
                  font-bold
                  text-black
                  transition
                  hover:bg-[#F3A900]
                  active:scale-[0.99]
                "
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* =========================================================
   STAT BOX
========================================================= */

function StatBox({ value, label }) {
  return (
    <div className="parent-trips__stat">
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}

function TripCard({ trip, onDetails }) {
  const tripDate = trip.startTime || trip.createdAt;
  const driverName = getDriverName(trip);
  const pickupTime = trip.pickupTime || trip.startTime;
  const dropTime = trip.dropTime || trip.endTime || trip.completedAt;

  return (
    <article className="parent-trips__card">
      <div className="parent-trips__card-header">
        <span className="parent-trips__date-icon" aria-hidden="true"><CalendarDays size={17} /></span>
        <div className="parent-trips__card-date">
          <h3>{formatDate(tripDate)}</h3>
          <p>{trip.tripType ? `${capitalize(trip.tripType)} Ride` : "School Ride"}</p>
        </div>
        <StatusBadge />
      </div>

      <div className="parent-trips__stops">
        <TripRouteLine type="pickup" label="Pickup" location={getPickupLocation(trip)} time={formatTime(pickupTime)} />
        <TripRouteLine type="drop" label="Drop-off" location={getDropLocation(trip)} time={formatTime(dropTime)} />
      </div>

      <div className="parent-trips__driver">
        <span className="parent-trips__avatar" aria-hidden="true">
          {trip.driver?.profilePhoto ? <img src={trip.driver.profilePhoto} alt="" loading="lazy" /> : <User size={17} />}
        </span>
        <div className="parent-trips__driver-name"><span>Driver</span><strong>{driverName}</strong></div>
        <div className="parent-trips__distance"><span>Distance</span><strong>{getDistance(trip)}</strong></div>
      </div>

      <button className="parent-trips__details" type="button" onClick={onDetails}>
        View trip details <ChevronRight size={17} aria-hidden="true" />
      </button>
    </article>
  );
}

function StatusBadge() {
  return (
    <span className="parent-trips__status">
      <CheckCircle2 size={14} aria-hidden="true" /> Completed
    </span>
  );
}

function TripRouteLine({ type, label, location, time }) {
  return (
    <div className="parent-trips__stop">
      <span className={`parent-trips__dot parent-trips__dot--${type}`} aria-hidden="true" />
      <div className="parent-trips__stop-address">
        <strong>{label}</strong>
        <p>{truncateAddress(location, 48)}</p>
      </div>
      <span className="parent-trips__stop-time">{time}</span>
    </div>
  );
}

/* =========================================================
   INFO TILE
========================================================= */

function InfoTile({
  label,
  value,
  icon,
}) {
  return (
    <div
      className="
        rounded-[17px]
        border
        border-[#EFE0AD]
        bg-[#FFF9E7]
        p-3
      "
    >
      <div
        className="
          flex
          items-center
          gap-2
          text-[#C78A00]
        "
      >
        {
          icon
        }

        <span
          className="
            text-[9px]
            font-bold
          "
        >
          {
            label
          }
        </span>
      </div>

      <p
        className="
          mt-2
          text-[11px]
          font-semibold
          text-black
        "
      >
        {
          value
        }
      </p>
    </div>
  );
}

/* =========================================================
   ROUTE DETAIL
========================================================= */

function RouteDetailRow({
  type,
  label,
  location,
}) {
  const pickup =
    type ===
    "pickup";

  return (
    <div
      className="
        flex
        items-start
        gap-3
      "
    >
      <div
        className={`
          mt-[2px]
          h-[15px]
          w-[15px]
          shrink-0
          rounded-full
          border-2

          ${
            pickup
              ? "border-[#FFB400] bg-[#FFB400]"
              : "border-[#C58A00] bg-[#FFF1C2]"
          }
        `}
      />

      <div>
        <p
          className="
            text-[9px]
            font-bold
            uppercase
            tracking-[1px]
            text-[#B77D00]
          "
        >
          {
            label
          }
        </p>

        <p
          className="
            mt-1
            text-[11px]
            leading-5
            text-zinc-600
          "
        >
          {
            location
          }
        </p>
      </div>
    </div>
  );
}

/* =========================================================
   VERIFICATION PHOTO
========================================================= */

function VerificationPhoto({
  trip,
}) {
  const verification =
    getVerification(
      trip
    );

  const label =
    trip.tripType ===
    "morning"
      ? "Morning Drop Photo"
      : "Afternoon Pickup Photo";

  return (
    <div
      className="
        mt-5
      "
    >
      <div
        className="
          mb-2
          flex
          items-center
          gap-2
        "
      >
        <Image
          size={
            15
          }
          className="
            text-[#C98D00]
          "
        />

        <p
          className="
            text-[12px]
            font-bold
            text-black
          "
        >
          {
            label
          }
        </p>
      </div>

      {verification
        ?.imageUrl ? (
        <img
          src={
            verification.imageUrl
          }
          alt={
            label
          }
          className="
            h-[190px]
            w-full
            rounded-[18px]
            border
            border-[#EEDB9C]
            object-cover
          "
        />
      ) : (
        <div
          className="
            flex
            h-[150px]
            w-full
            flex-col
            items-center
            justify-center
            rounded-[18px]
            border
            border-[#EEDFAE]
            bg-[#FFF9E8]
          "
        >
          <Image
            size={
              27
            }
            className="
              text-[#D3B45A]
            "
          />

          <p
            className="
              mt-2
              text-[10px]
              text-zinc-400
            "
          >
            No photo available
          </p>
        </div>
      )}
    </div>
  );
}

/* =========================================================
   PHOTO LOCATION
========================================================= */

function PhotoLocation({
  trip,
  photoLocation,
}) {
  const verification =
    getVerification(
      trip
    );

  if (
    verification
      ?.latitude ==
      null ||
    verification
      ?.longitude ==
      null
  ) {
    return null;
  }

  return (
    <div
      className="
        mt-4
        rounded-[18px]
        border
        border-[#EDDA9C]
        bg-[#FFF9E7]
        p-4
      "
    >
      <div
        className="
          flex
          items-center
          gap-2
        "
      >
        <MapPin
          size={
            15
          }
          className="
            text-[#C98C00]
          "
        />

        <p
          className="
            text-[11px]
            font-bold
            text-black
          "
        >
          Photo Captured At
        </p>
      </div>

      <div
        className="
          mt-2
        "
      >
        {photoLocation ===
        "Loading..." ? (
          <div
            className="
              flex
              items-center
              gap-2
            "
          >
            <Loader2
              size={
                15
              }
              className="
                animate-spin
                text-[#FFB400]
              "
            />

            <span
              className="
                text-[10px]
                text-zinc-500
              "
            >
              Loading location...
            </span>
          </div>
        ) : (
          <p
            className="
              text-[10px]
              leading-5
              text-zinc-600
            "
          >
            {
              photoLocation
            }
          </p>
        )}
      </div>

      <a
        href={`https://www.google.com/maps?q=${verification.latitude},${verification.longitude}`}
        target="_blank"
        rel="noreferrer"
        className="
          mt-3
          inline-flex
          items-center
          gap-1.5
          text-[10px]
          font-bold
          text-[#AD7700]
        "
      >
        <MapPin
          size={
            13
          }
        />

        View Location
      </a>
    </div>
  );
}

/* =========================================================
   EMPTY STATE
========================================================= */

function EmptyState() {
  return (
    <div className="parent-trips__state">
      <span className="parent-trips__empty-icon" aria-hidden="true"><Route size={27} /></span>
      <h3>No completed rides yet</h3>
      <p>Your school rides will appear here once they’re completed.</p>
    </div>
  );
}

/* =========================================================
   SKELETON
========================================================= */

function Skeleton() {
  return (
    <div
      className="
        rounded-[24px]
        border
        border-[#F0E3B9]
        bg-white
        p-4
      "
    >
      <div
        className="
          flex
          items-center
          justify-between
        "
      >
        <div
          className="
            h-4
            w-28
            animate-pulse
            rounded
            bg-[#FFF1BC]
          "
        />

        <div
          className="
            h-5
            w-20
            animate-pulse
            rounded-full
            bg-[#FFF4D3]
          "
        />
      </div>

      <div
        className="
          mt-5
          flex
          items-center
          gap-3
        "
      >
        <div
          className="
            h-14
            w-14
            animate-pulse
            rounded-[17px]
            bg-[#FFF1BC]
          "
        />

        <div
          className="
            flex-1
          "
        >
          <div
            className="
              h-4
              w-28
              animate-pulse
              rounded
              bg-[#F0E8D7]
            "
          />

          <div
            className="
              mt-2
              h-3
              w-16
              animate-pulse
              rounded
              bg-[#FFF1BC]
            "
          />
        </div>
      </div>

      <div
        className="
          mt-5
          h-[105px]
          animate-pulse
          rounded-[18px]
          bg-[#FFFDF7]
        "
      />

      <div
        className="
          mt-4
          grid
          grid-cols-2
          gap-3
        "
      >
        <div
          className="
            h-11
            animate-pulse
            rounded-xl
            bg-[#F2ECDD]
          "
        />

        <div
          className="
            h-11
            animate-pulse
            rounded-xl
            bg-[#FFF1BC]
          "
        />
      </div>
    </div>
  );
}

/* =========================================================
   HELPERS
========================================================= */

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
   TRUNCATE
========================================================= */

function truncateAddress(
  address,
  maxLength = 60
) {
  if (
    !address
  ) {
    return "-";
  }

  const text =
    String(
      address
    );

  if (
    text.length <=
    maxLength
  ) {
    return text;
  }

  return `${text.slice(
    0,
    maxLength
  )}...`;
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

export default Trips;
