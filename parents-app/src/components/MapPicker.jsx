import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import {
  ArrowLeft,
  Search,
  MapPin,
  Loader2,
  Check,
} from "lucide-react";

import {
  useJsApiLoader,
} from "@react-google-maps/api";

import { placeLocationSearchCaretAtEnd, handleLocationSearchTap } from "../utils/locationSearchCaret.js";

const GOOGLE_MAPS_API_KEY =
  import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

const GOOGLE_MAPS_LOADER_ID =
  "asan-parent-google-map";

const GOOGLE_MAP_LIBRARIES = [
  "places",
];

/* =========================================================
   MAP PICKER
========================================================= */

function MapPicker({
  initialLatitude = 17.385,
  initialLongitude = 78.486,
  preferInitialLocation = false,
  initialAddress = "",
  title = "Search for a location",
  confirmationHint = "Use this as your home location",

  onConfirm,
  onBack,
}) {
  const {
    isLoaded: googleMapsLoaded,
    loadError: googleMapsLoadError,
  } = useJsApiLoader({
    id:
      GOOGLE_MAPS_LOADER_ID,

    googleMapsApiKey:
      GOOGLE_MAPS_API_KEY || "",

    libraries:
      GOOGLE_MAP_LIBRARIES,
  });

  // All map entry points use the same Back behavior, including dashboard and Profile.
  // A map must close before tab history or the root double-Back exit handler.
  const backRef = useRef(onBack);
  backRef.current = onBack;
  useLayoutEffect(() => {
    const onAndroidBack = event => {
      if (event.defaultPrevented || typeof backRef.current !== "function") return;
      event.preventDefault();
      event.detail?.handle?.();
      event.stopImmediatePropagation();
      backRef.current();
    };
    window.addEventListener("asan:android-back", onAndroidBack, true);
    return () => window.removeEventListener("asan:android-back", onAndroidBack, true);
  }, []);

  const mapRef = useRef(null);
  const addressLookup = useRef(0);
  const googleMapRef = useRef(null);
  const markerRef = useRef(null);
  const autocompleteServiceRef = useRef(null);
  const placesServiceRef = useRef(null);

  const [latitude, setLatitude] = useState(null);
  const [longitude, setLongitude] = useState(null);

  const [address, setAddress] = useState("");
  const [search, setSearch] = useState("");
  const [suggestions, setSuggestions] = useState([]);

  const [loadingAddress, setLoadingAddress] =
    useState(false);

  const [mapReady, setMapReady] =
    useState(false);

  const [locatingUser, setLocatingUser] =
    useState(true);

  /* =======================================================
     LOAD GOOGLE MAPS
  ======================================================= */

  useEffect(() => {
    if (
      !googleMapsLoaded ||
      googleMapsLoadError
    ) {
      return;
    }

    getCurrentLocationAndInitialize();
  }, [
    googleMapsLoaded,
    googleMapsLoadError,
  ]);

  /* =======================================================
     GET CURRENT LOCATION FIRST
  ======================================================= */

  const getCurrentLocationAndInitialize = () => {
    if (!window.google?.maps) {
      return;
    }

    if (preferInitialLocation || !navigator.geolocation) {
      initializeMap(
        Number.isFinite(Number(initialLatitude)) ? Number(initialLatitude) : 17.385,
        Number.isFinite(Number(initialLongitude)) ? Number(initialLongitude) : 78.486,
        preferInitialLocation ? initialAddress : ""
      );

      setLocatingUser(false);

      return;
    }

    setLocatingUser(true);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat =
          position.coords.latitude;

        const lng =
          position.coords.longitude;

        initializeMap(
          lat,
          lng
        );

        setLocatingUser(false);
      },

      (error) => {
        console.warn(
          "Unable to get current location:",
          error
        );

        initializeMap(
          Number.isFinite(Number(initialLatitude)) ? Number(initialLatitude) : 17.385,
          Number.isFinite(Number(initialLongitude)) ? Number(initialLongitude) : 78.486
        );

        setLocatingUser(false);
      },

      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 30000,
      }
    );
  };

  /* =======================================================
     INITIALIZE MAP
  ======================================================= */

  const initializeMap = (
    startingLatitude,
    startingLongitude,
    startingAddress = ""
  ) => {
    if (
      !mapRef.current ||
      !window.google?.maps
    ) {
      return;
    }

    if (googleMapRef.current) {
      return;
    }

    const center = {
      lat:
        Number(
          startingLatitude
        ),

      lng:
        Number(
          startingLongitude
        ),
    };

    const map =
      new window.google.maps.Map(
        mapRef.current,
        {
          center,

          zoom: 17,

          disableDefaultUI: true,

          zoomControl: true,

          gestureHandling:
            "greedy",
        }
      );

    googleMapRef.current =
      map;

    /* =====================================================
       SELECTED LOCATION PIN
    ===================================================== */

    markerRef.current =
      new window.google.maps.Marker({
        position:
          center,

        map,

        draggable:
          true,
      });

    autocompleteServiceRef.current =
      new window.google.maps.places.AutocompleteService();

    placesServiceRef.current =
      new window.google.maps.places.PlacesService(
        map
      );

    setLatitude(
      center.lat
    );

    setLongitude(
      center.lng
    );

    /* =====================================================
       MAP CLICK / TAP
    ===================================================== */

    map.addListener(
      "click",
      (event) => {
        if (!event.latLng) {
          return;
        }

        selectPosition(
          event.latLng.lat(),
          event.latLng.lng(),
          false
        );
      }
    );

    /* =====================================================
       MARKER DRAG
    ===================================================== */

    markerRef.current.addListener(
      "dragend",
      (event) => {
        if (!event.latLng) {
          return;
        }

        selectPosition(
          event.latLng.lat(),
          event.latLng.lng(),
          false
        );
      }
    );

    /*
      IMPORTANT:

      No "idle" listener.

      Moving or zooming the map does NOT
      change the selected location.

      The pin moves only when:
      - user taps the map
      - user drags the pin
      - user selects a search result
    */

    setMapReady(true);
    if (typeof startingAddress === "string" && startingAddress.trim()) {
      setAddress(startingAddress.trim());
      setSearch(startingAddress.trim());
    } else {
      reverseGeocode(center.lat, center.lng);
    }
  };

  /* =======================================================
     SELECT POSITION
  ======================================================= */

  const selectPosition = (
    lat,
    lng,
    moveMap = false
  ) => {
    const position = {
      lat: Number(lat),
      lng: Number(lng),
    };

    setLatitude(
      position.lat
    );

    setLongitude(
      position.lng
    );

    markerRef.current?.setPosition(
      position
    );

    if (moveMap) {
      googleMapRef.current?.panTo(
        position
      );
    }

    reverseGeocode(
      position.lat,
      position.lng
    );
  };

  /* =======================================================
     REVERSE GEOCODE
  ======================================================= */

  const reverseGeocode = (
    lat,
    lng
  ) => {
    if (!window.google?.maps) {
      return;
    }

    const request = ++addressLookup.current;
    setAddress("");
    setLoadingAddress(true);

    const geocoder =
      new window.google.maps.Geocoder();

    geocoder.geocode(
      {
        location: {
          lat,
          lng,
        },
      },

      (
        results,
        status
      ) => {
        if (request !== addressLookup.current) return;
        setLoadingAddress(false);

        if (
          status === "OK" &&
          results?.[0]
        ) {
          const formattedAddress =
            results[0]
              .formatted_address ||
            "";

          setAddress(
            formattedAddress
          );

          setSearch(
            formattedAddress
          );
        }
      }
    );
  };

  /* =======================================================
     SEARCH
  ======================================================= */

  const handleSearchChange = (
    event
  ) => {
    const value =
      event.target.value;

    setSearch(value);

    if (
      !value.trim() ||
      !autocompleteServiceRef.current
    ) {
      setSuggestions([]);
      return;
    }

    autocompleteServiceRef.current
      .getPlacePredictions(
        {
          input: value,

          componentRestrictions: {
            country: "in",
          },
        },

        (
          predictions,
          status
        ) => {
          if (
            status ===
              window.google.maps
                .places
                .PlacesServiceStatus
                .OK &&
            predictions
          ) {
            setSuggestions(
              predictions
            );
          } else {
            setSuggestions([]);
          }
        }
      );
  };

  /* =======================================================
     SEARCH RESULT SELECT
  ======================================================= */

  const handleSuggestionSelect = (
    suggestion
  ) => {
    if (!placesServiceRef.current) {
      return;
    }

    const request = ++addressLookup.current;
    setLoadingAddress(true);
    setAddress("");
    placesServiceRef.current
      .getDetails(
        {
          placeId:
            suggestion.place_id,

          fields: [
            "geometry",
            "formatted_address",
            "name",
          ],
        },

        (
          place,
          status
        ) => {
          if (request !== addressLookup.current) return;
          setLoadingAddress(false);
          if (
            status !==
              window.google.maps
                .places
                .PlacesServiceStatus
                .OK ||
            !place?.geometry
              ?.location
          ) {
            return;
          }

          const lat =
            place.geometry
              .location
              .lat();

          const lng =
            place.geometry
              .location
              .lng();

          const selectedAddress =
            place.formatted_address ||
            suggestion.description ||
            "";

          setSearch(
            selectedAddress
          );

          setAddress(
            selectedAddress
          );

          setSuggestions([]);

          setLatitude(lat);
          setLongitude(lng);

          markerRef.current?.setPosition({
            lat,
            lng,
          });

          googleMapRef.current?.panTo({
            lat,
            lng,
          });

          googleMapRef.current?.setZoom(
            17
          );
        }
      );
  };

  /* =======================================================
     CONFIRM
  ======================================================= */

  const handleConfirm = () => {
    if (
      typeof onConfirm !==
      "function"
    ) {
      console.error(
        "MapPicker: onConfirm callback is missing."
      );

      return;
    }

    if (
      !address ||
      latitude === null ||
      longitude === null
    ) {
      console.error(
        "MapPicker: location is incomplete."
      );

      return;
    }

    onConfirm({
      address:
        String(address).trim(),

      latitude:
        Number(latitude),

      longitude:
        Number(longitude),
    });
  };

  /* =======================================================
     UI
  ======================================================= */

  if (googleMapsLoadError) {
    return (
      <div className="parent-secondary fixed inset-0 z-[100] grid place-content-center gap-4 p-5 text-center">
        <p role="alert" className="text-base font-semibold">The map couldn’t load. Go back and try again.</p>
        <button type="button" onClick={onBack} className="min-h-[46px] rounded-xl bg-[#FFD400] px-4 font-bold">Back</button>
      </div>
    );
  }

  return (
    <div
      className="
        fixed
        inset-0
        z-[100] parent-secondary
      "
    >
      {/* MAP */}

      <div
        ref={mapRef}
        className="
          absolute
          inset-0
          h-full
          w-full
        "
      />

      {/* =================================================
          GETTING CURRENT LOCATION
      ================================================= */}

      {locatingUser && (
        <div
          className="
            pointer-events-none
            absolute
            inset-0
            z-30
            flex
            items-center
            justify-center
            bg-[#F8F5EF]/75
            backdrop-blur-sm
          "
        >
          <div
            className="
              flex
              items-center
              gap-3
              rounded-[18px]
              border
              border-[#E9DFCE]
              bg-white
              px-5
              py-4
              shadow-[0_12px_35px_rgba(101,76,17,0.13)]
            "
          >
            <Loader2
              size={19}
              className="
                animate-spin
                text-[#6B5418]
              "
            />

            <div>
              <p
                className="
                  text-[14px]
                  font-extrabold
                  text-black
                "
              >
                Finding your location
              </p>

              <p
                className="
                  mt-0.5
                  text-[14px]
                  text-zinc-500
                "
              >
                Allow location access to start nearby
              </p>
            </div>
          </div>
        </div>
      )}

      {/* =================================================
          TOP CONTROLS
      ================================================= */}

      <div
        className="
          pointer-events-none
          absolute
          left-0
          right-0
          top-0
          z-20
          px-4
          pt-[max(18px,var(--asan-inset-top,0px))]
        "
      >
        <div
          className="
            pointer-events-auto
            mx-auto
            w-full
            max-w-[475px]
          "
        >
          <div
            className="
              flex
              items-center
              gap-3
            "
          >
            <button
              type="button"
              aria-label="Back"
              onClick={onBack}
              className="
                flex
                h-[50px]
                w-[50px]
                shrink-0
                items-center
                justify-center
                rounded-[17px]
                border
                border-[#E9DFCE]
                bg-white/95
                text-black
                shadow-[0_8px_24px_rgba(101,76,17,0.12)]
                backdrop-blur-xl
              "
            >
              <ArrowLeft
                size={21}
              />
            </button>

            <div
              className="
                relative
                flex-1
              "
            >
              <div
                className="
                  map-location-search
                  flex
                  h-[52px]
                  items-center
                  rounded-[17px]
                  border
                  border-[#E9DFCE]
                  bg-white/95
                  px-4
                  shadow-[0_8px_24px_rgba(101,76,17,0.12)]
                  backdrop-blur-xl
                "
              >
                <Search
                  size={18}
                  className="
                    shrink-0
                    text-[#6B5418]
                  "
                />

                <input aria-label={title}
                  type="text"
                  value={search}
                  onFocus={placeLocationSearchCaretAtEnd}
                  onClick={handleLocationSearchTap}
                  onChange={
                    handleSearchChange
                  }
                  placeholder="Search location..."
                  className="
                    map-location-search__input
                    ml-3
                    min-w-0
                    flex-1
                    bg-transparent
                    text-base
                    font-semibold
                    text-black
                    outline-none
                    placeholder:text-zinc-400
                  "
                />
              </div>

              {suggestions.length >
                0 && (
                <div
                  className="
                    absolute
                    left-0
                    right-0
                    top-[59px]
                    max-h-[260px]
                    overflow-y-auto
                    rounded-[18px]
                    border
                    border-[#E9DFCE]
                    bg-white
                    p-2
                    shadow-[0_15px_40px_rgba(70,50,10,0.16)]
                  "
                >
                  {suggestions.map(
                    (
                      suggestion
                    ) => (
                      <button
                        key={
                          suggestion.place_id
                        }
                        type="button"
                        onClick={() =>
                          handleSuggestionSelect(
                            suggestion
                          )
                        }
                        className="
                          flex
                          w-full
                          items-start
                          gap-3
                          rounded-[14px]
                          px-3
                          py-3
                          text-left
                          transition
                          hover:bg-[#FFF5D6]
                        "
                      >
                        <MapPin
                          size={17}
                          className="
                            mt-0.5
                            shrink-0
                            text-[#6B5418]
                          "
                        />

                        <span
                          className="
                            text-[14px]
                            font-semibold
                            leading-5
                            text-zinc-700
                          "
                        >
                          {
                            suggestion.description
                          }
                        </span>
                      </button>
                    )
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* =================================================
          BOTTOM CARD
      ================================================= */}

      <div
        className="
          pointer-events-none
          absolute
          bottom-0
          left-0
          right-0
          z-20
          px-4
          pb-[max(18px,var(--asan-inset-bottom,0px))]
        "
      >
        <div
          className="
            pointer-events-auto
            mx-auto
            w-full
            max-w-[475px]
            overflow-hidden
            rounded-2xl
            border
            border-[#E9DFCE]
            bg-white
            shadow-[0_18px_45px_rgba(97,74,12,0.16)]
          "
        >
          <div
            className="
              h-[5px]
              w-full
              bg-[#FFD400]
            "
          />

          <div className="p-5">
            <div
              className="
                flex
                items-start
                gap-3
              "
            >
              <div
                className="
                  flex
                  h-[44px]
                  w-[44px]
                  shrink-0
                  items-center
                  justify-center
                  rounded-[15px]
                  bg-[#FFF0B5]
                  text-[#6B5418]
                "
              >
                <MapPin
                  size={20}
                />
              </div>

              <div
                className="
                  min-w-0
                  flex-1
                "
              >
                <p
                  className="
                    text-[14px]
                    font-extrabold
                    uppercase
                    tracking-[1.4px]
                    text-[#6B5418]
                  "
                >
                  Selected Location
                </p>

                {loadingAddress ? (
                  <div
                    className="
                      mt-2
                      flex
                      items-center
                      gap-2
                      text-[14px]
                      text-zinc-500
                    "
                  >
                    <Loader2
                      size={14}
                      className="animate-spin"
                    />

                    Finding address...
                  </div>
                ) : (
                  <p
                    className="
                      mt-1
                      text-[14px]
                      font-semibold
                      leading-5
                      text-black
                    "
                  >
                    {address ||
                      "Tap a location on the map"}
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              disabled={
                !mapReady ||
                !address ||
                latitude === null ||
                longitude === null
              }
              onClick={
                handleConfirm
              }
              className="
                mt-5
                flex
                min-h-[56px]
                w-full
                items-center
                justify-between
                rounded-[18px]
                bg-[#FFD400]
                gap-2 px-3
                pl-4
                text-black
                shadow-[0_10px_24px_rgba(255,180,0,0.23)]
                disabled:opacity-50
              "
            >
              <div className="text-left">
                <p
                  className="
                    text-base
                    font-extrabold
                  "
                >
                  Confirm Location
                </p>

                <p
                  className="
                    mt-0.5
                    text-[12px]
                    font-semibold
                    text-black/55
                  "
                >
                  {confirmationHint}
                </p>
              </div>

              <div
                className="
                  flex
                  h-[40px]
                    shrink-0
                  w-[40px]
                  items-center
                  justify-center
                  rounded-[13px]
                  bg-black
                  text-white
                "
              >
                <Check
                  size={18}
                />
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default MapPicker;
