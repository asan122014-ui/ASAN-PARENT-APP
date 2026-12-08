import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  User,
  ArrowLeft,
  ChevronRight,
  MapPin,
  Loader2,
  CheckCircle2,
  Search,
  Navigation,
  X,
  AlertCircle,
} from "lucide-react";

import {
  GoogleMap,
  Marker,
  Autocomplete,
  useJsApiLoader,
} from "@react-google-maps/api";

import BrandLogo from "../../../components/BrandLogo";
import "./ParentRegistrationStep.css";

/* =========================================================
   GOOGLE MAPS
========================================================= */

const GOOGLE_MAPS_API_KEY =
  import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

const GOOGLE_MAP_LIBRARIES = [
  "places",
];

/* =========================================================
   FALLBACK LOCATION

   Used ONLY when:
   - GPS permission is denied
   - GPS is unavailable
   - GPS times out
   - Browser/device does not support location

   Hyderabad, Telangana
========================================================= */

const FALLBACK_LOCATION = {
  lat: 17.385044,
  lng: 78.486671,
};

const mapContainerStyle = {
  width: "100%",
  height: "100%",
};

/* =========================================================
   COORDINATE HELPERS
========================================================= */

/*
  IMPORTANT:

  Number(null) === 0
  Number("") === 0

  So never use Number(value) directly to decide
  whether an optional coordinate exists.
*/

const parseCoordinate = (
  value
) => {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return null;
  }

  const number =
    Number(value);

  if (
    !Number.isFinite(
      number
    )
  ) {
    return null;
  }

  return number;
};

const getValidCoordinates = (
  latitude,
  longitude
) => {
  const lat =
    parseCoordinate(
      latitude
    );

  const lng =
    parseCoordinate(
      longitude
    );

  if (
    lat === null ||
    lng === null
  ) {
    return null;
  }

  if (
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return null;
  }

  /*
    0,0 is technically a valid coordinate,
    but in this application it should never
    represent a Parent's selected home address.

    Reject it explicitly.
  */

  if (
    lat === 0 &&
    lng === 0
  ) {
    return null;
  }

  return {
    lat,
    lng,
  };
};

/* =========================================================
   PARENT REGISTRATION STEP
========================================================= */

function SignupField({ id, label, prefix, error, children }) {
  return (
    <div>
      <label className="parent-signup__label" htmlFor={id}>{label}</label>
      <div className={error ? "parent-signup__field parent-signup__field--error" : "parent-signup__field"}>
        {prefix && <span className="parent-signup__prefix" aria-hidden="true"><svg width="20" height="14" viewBox="0 0 30 20" focusable="false"><path fill="#ff9933" d="M0 0h30v20H0z"/><path fill="#fff" d="M0 6.67h30v6.66H0z"/><path fill="#138808" d="M0 13.33h30V20H0z"/><circle cx="15" cy="10" r="2.55" fill="none" stroke="#06038d" strokeWidth=".75"/><path d="M15 7.7v4.6m-2.3-2.3h4.6m-3.9-1.6 3.2 3.2m0-3.2-3.2 3.2" fill="none" stroke="#06038d" strokeWidth=".45"/></svg>{prefix}</span>}
        {children}
      </div>
      {error && <p className="parent-signup__field-error" id={id + "-error"}>{error}</p>}
    </div>
  );
}


function ParentRegistrationStep({
  form,
  setForm,

  onContinue,
  onSignIn,
  onBack,

  loading = false,
  error = "",
}) {
  /* =======================================================
     GOOGLE MAPS
  ======================================================= */

  const {
    isLoaded: googleMapsLoaded,

    loadError:
      googleMapsLoadError,
  } = useJsApiLoader({
    id:
      "asan-parent-google-map",

    googleMapsApiKey:
      GOOGLE_MAPS_API_KEY ||
      "",

    libraries:
      GOOGLE_MAP_LIBRARIES,
  });

  /* =======================================================
     EXISTING SAVED LOCATION
  ======================================================= */

  const existingLocation =
    getValidCoordinates(
      form?.latitude,
      form?.longitude
    );

  /* =======================================================
     MAP STATE
  ======================================================= */

  const [
    showMapPicker,
    setShowMapPicker,
  ] = useState(false);

  /*
    Never initialize to 0,0.

    Existing saved location first.
    Otherwise Hyderabad fallback temporarily.

    GPS will replace this as soon as
    current location is obtained.
  */

  const [
    mapLocation,
    setMapLocation,
  ] = useState(
    existingLocation ||
      FALLBACK_LOCATION
  );

  const [
    mapAddress,
    setMapAddress,
  ] = useState(
    form?.address || ""
  );

  const [
    searchValue,
    setSearchValue,
  ] = useState("");

  const [
    locating,
    setLocating,
  ] = useState(false);

  const [
    geocoding,
    setGeocoding,
  ] = useState(false);

  const [
    initialLocationChecked,
    setInitialLocationChecked,
  ] = useState(
    Boolean(
      existingLocation
    )
  );

  const [
    usingFallback,
    setUsingFallback,
  ] = useState(false);

  const [pickerError, setPickerError] = useState("");
  const locationRequest = useRef(0);
  const beginManualSelection = () => {
    const request = ++locationRequest.current;
    setLocating(false);
    setGeocoding(false);
    return request;
  };

  /* =======================================================
     REFS
  ======================================================= */

  const mapRef =
    useRef(null);

  const autocompleteRef =
    useRef(null);

  const initialLocationStartedRef =
    useRef(false);

  /* =======================================================
     FIELD UPDATE
  ======================================================= */

  const updateField = (
    field,
    value
  ) => {
    setForm(
      (
        previous
      ) => ({
        ...previous,

        [field]:
          value,
      })
    );
  };

  /* =======================================================
     PHONE
  ======================================================= */

  const normalizePhone = (
    value
  ) => {
    return String(
      value || ""
    )
      .replace(
        /\D/g,
        ""
      )
      .slice(
        0,
        10
      );
  };

  /* =======================================================
     EMAIL
  ======================================================= */

  const normalizeEmail = (
    value
  ) => {
    return String(
      value || ""
    ).trimStart();
  };

  /* =======================================================
     VALIDATION
  ======================================================= */

  const validName =
    String(
      form?.name || ""
    )
      .trim()
      .length >= 2;

  const validPhone =
    /^[6-9]\d{9}$/.test(
      normalizePhone(
        form?.phone
      )
    );

  const validEmail =
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
      String(
        form?.email || ""
      )
        .trim()
        .toLowerCase()
    );

  const validAddress =
    Boolean(
      String(
        form?.address || ""
      ).trim()
    );

  const validFormLocation =
    getValidCoordinates(
      form?.latitude,
      form?.longitude
    );

  const validLocation =
    Boolean(
      validFormLocation
    );

  const canContinue =
    validName &&
    validPhone &&
    validEmail &&
    validAddress &&
    validLocation;

  /* =======================================================
     PHONE CHANGE
  ======================================================= */

  const handlePhoneChange = (
    event
  ) => {
    updateField(
      "phone",

      normalizePhone(
        event.target.value
      )
    );
  };

  /* =======================================================
     EMAIL CHANGE
  ======================================================= */

  const handleEmailChange = (
    event
  ) => {
    updateField(
      "email",

      normalizeEmail(
        event.target.value
      )
    );
  };

  /* =======================================================
     REVERSE GEOCODING
  ======================================================= */

  const reverseGeocode =
    async (
      lat,
      lng,
      request = locationRequest.current
    ) => {
      if (
        !googleMapsLoaded ||
        !window.google?.maps
      ) {
        return "";
      }

      try {
        setGeocoding(
          true
        );

        const geocoder =
          new window.google.maps
            .Geocoder();

        const response =
          await geocoder.geocode({
            location: {
              lat:
                Number(lat),

              lng:
                Number(lng),
            },
          });

        return (
          response
            ?.results?.[0]
            ?.formatted_address ||
          ""
        );
      } catch (
        geocodeError
      ) {
        console.error(
          "Reverse geocoding failed:",
          geocodeError
        );

        return "";
      } finally {
        if (request === locationRequest.current) setGeocoding(false);
      }
    };

  /* =======================================================
     APPLY FALLBACK
  ======================================================= */

  const applyFallbackLocation =
    async (
      message = ""
    ) => {
      setMapLocation(
        FALLBACK_LOCATION
      );

      setUsingFallback(
        true
      );

      setMapAddress("");
      setPickerError(message || "We couldn't find your location. Search for your address or tap the map.");

      if (
        mapRef.current
      ) {
        mapRef.current.panTo(
          FALLBACK_LOCATION
        );

        mapRef.current.setZoom(
          13
        );
      }

      /*
        We don't automatically set Hyderabad
        as the Parent's home address.

        It is only the map fallback.
      */

      setInitialLocationChecked(
        true
      );
    };

  /* =======================================================
     GET CURRENT LOCATION
  ======================================================= */

  const fetchCurrentLocation =
    async () => {
      const request = ++locationRequest.current;
      setGeocoding(false);
      if (
        !navigator.geolocation
      ) {
        await applyFallbackLocation(
          "Location services aren't available. Search for your address or tap the map."
        );

        return;
      }

      setLocating(
        true
      );

      setPickerError("");

      navigator.geolocation.getCurrentPosition(
        async (
          position
        ) => {
          if (request !== locationRequest.current) return;
          try {
            const lat =
              position.coords
                .latitude;

            const lng =
              position.coords
                .longitude;

            const location =
              getValidCoordinates(
                lat,
                lng
              );

            if (
              !location
            ) {
              await applyFallbackLocation(
                "We couldn't find your location. Search for your address or tap the map."
              );

              return;
            }

            setMapLocation(
              location
            );

            setUsingFallback(
              false
            );

            setPickerError("");
            setMapAddress("");

            if (
              mapRef.current
            ) {
              mapRef.current.panTo(
                location
              );

              mapRef.current.setZoom(
                17
              );
            }

            /*
              Geocoder may not yet be available
              during the earliest location request.

              If Maps is already loaded, resolve
              the address now.
            */

            if (
              googleMapsLoaded &&
              window.google
                ?.maps
            ) {
              const address =
                await reverseGeocode(
                  location.lat,
                  location.lng
                );
              if (request !== locationRequest.current) return;

              if (
                address
              ) {
                setMapAddress(
                  address
                );

                setSearchValue(
                  address
                );
              } else {
                setPickerError("We found your pin but couldn't find its address. Search for your address or move the pin.");
              }
            }

            setInitialLocationChecked(
              true
            );
          } finally {
            if (request === locationRequest.current) setLocating(false);
          }
        },

        async (
          geoError
        ) => {
          if (request !== locationRequest.current) return;
          console.warn(
            "Current location failed:",
            geoError
          );

          setLocating(
            false
          );

          let message =
            "We couldn't find your location. Search for your address or tap the map.";

          if (
            geoError.code === 1
          ) {
            message =
              "Location access is off. Allow it in your settings, or search for your address.";
          } else if (
            geoError.code === 2
          ) {
            message =
              "We couldn't find your location. Search for your address or tap the map.";
          } else if (
            geoError.code === 3
          ) {
            message =
              "Finding your location took too long. Try My Location again or search for your address.";
          }

          await applyFallbackLocation(
            message
          );
        },

        {
          enableHighAccuracy:
            true,

          timeout:
            20000,

          maximumAge:
            5000,
        }
      );
    };

  /* =======================================================
     FETCH CURRENT LOCATION AT SCREEN START
  ======================================================= */

  useEffect(() => {
    /*
      If the Parent already selected a location
      before navigating away/back, preserve it.

      Otherwise fetch GPS automatically.
    */

    const savedLocation =
      getValidCoordinates(
        form?.latitude,
        form?.longitude
      );

    if (
      savedLocation
    ) {
      setMapLocation(
        savedLocation
      );

      setMapAddress(
        form?.address || ""
      );

      setInitialLocationChecked(
        true
      );

      setUsingFallback(
        false
      );

      return;
    }

    if (
      initialLocationStartedRef
        .current
    ) {
      return;
    }

    initialLocationStartedRef.current =
      true;

    fetchCurrentLocation();
  }, []);

  /* =======================================================
     WHEN GOOGLE MAPS FINISHES LOADING

     GPS may have been obtained before Google
     Maps was ready. Resolve its address here.
  ======================================================= */

  useEffect(() => {
    if (
      !googleMapsLoaded ||
      !window.google?.maps ||
      !initialLocationChecked
    ) {
      return;
    }

    /*
      Don't overwrite an existing address.
    */

    if (
      mapAddress?.trim()
    ) {
      return;
    }

    if (
      usingFallback
    ) {
      return;
    }

    const resolveInitialAddress =
      async () => {
        const request = locationRequest.current;
        const location =
          getValidCoordinates(
            mapLocation?.lat,
            mapLocation?.lng
          );

        if (
          !location
        ) {
          return;
        }

        const address =
          await reverseGeocode(
            location.lat,
            location.lng
          );
        if (request !== locationRequest.current) return;

        if (
          address
        ) {
          setMapAddress(
            address
          );

          setSearchValue(
            address
          );
        } else {
          setPickerError("We found your pin but couldn't find its address. Search for your address or move the pin.");
        }
      };

    resolveInitialAddress();
  }, [
    googleMapsLoaded,
    initialLocationChecked,
  ]);

  /* =======================================================
     OPEN MAP PICKER
  ======================================================= */

  const openMapPicker =
    async () => {
      const savedLocation =
        getValidCoordinates(
          form?.latitude,
          form?.longitude
        );

      /*
        Existing manually selected location
        has highest priority.
      */

      if (
        savedLocation
      ) {
        beginManualSelection();
        setMapLocation(
          savedLocation
        );

        setMapAddress(
          form?.address || ""
        );

        setSearchValue(
          form?.address || ""
        );

        setUsingFallback(
          false
        );
      }

      if (savedLocation) setPickerError("");

      setShowMapPicker(
        true
      );

      /*
        If location was never checked,
        attempt GPS now as well.
      */

      if (
        !savedLocation &&
        !initialLocationChecked
      ) {
        await fetchCurrentLocation();
      }
    };

  /* =======================================================
     AUTOCOMPLETE
  ======================================================= */

  const handleAutocompleteLoad =
    (
      autocomplete
    ) => {
      autocompleteRef.current =
        autocomplete;
    };

  const handleAutocompleteUnmount =
    () => {
      autocompleteRef.current =
        null;
    };

  /* =======================================================
     PLACE SELECTED
  ======================================================= */

  const handlePlaceChanged =
    () => {
      if (
        !autocompleteRef.current
      ) {
        return;
      }

      const place =
        autocompleteRef.current
          .getPlace();

      const location =
        place?.geometry
          ?.location;

      if (
        !location
      ) {
        setPickerError("Choose an address from the search suggestions, or tap the map.");

        return;
      }

      const selectedLocation =
        getValidCoordinates(
          location.lat(),
          location.lng()
        );

      if (
        !selectedLocation
      ) {
        setPickerError("We couldn't locate that result. Try a nearby landmark or tap the map.");

        return;
      }

      const selectedAddress =
        place.formatted_address ||
        place.name ||
        searchValue ||
        "";

      beginManualSelection();
      setMapLocation(
        selectedLocation
      );

      setMapAddress(
        selectedAddress
      );

      setSearchValue(
        selectedAddress
      );

      setUsingFallback(
        false
      );

      setPickerError("");

      if (
        mapRef.current
      ) {
        mapRef.current.panTo(
          selectedLocation
        );

        mapRef.current.setZoom(
          17
        );
      }
    };

  /* =======================================================
     MAP CLICK
  ======================================================= */

  const handleMapClick =
    async (
      event
    ) => {
      if (
        !event?.latLng
      ) {
        return;
      }

      const location =
        getValidCoordinates(
          event.latLng.lat(),
          event.latLng.lng()
        );

      if (
        !location
      ) {
        return;
      }

      const request = beginManualSelection();
      setMapLocation(
        location
      );

      setUsingFallback(
        false
      );

      setPickerError("");
      setMapAddress("");

      const address =
        await reverseGeocode(
          location.lat,
          location.lng
        );
      if (request !== locationRequest.current) return;

      if (
        address
      ) {
        setMapAddress(
          address
        );

        setSearchValue(
          address
        );
      } else {
        setPickerError("We couldn't find an address for that pin. Move it slightly or search for a nearby landmark.");
      }
    };

  /* =======================================================
     MARKER DRAG
  ======================================================= */

  const handleMarkerDragEnd =
    async (
      event
    ) => {
      if (
        !event?.latLng
      ) {
        return;
      }

      const location =
        getValidCoordinates(
          event.latLng.lat(),
          event.latLng.lng()
        );

      if (
        !location
      ) {
        return;
      }

      const request = beginManualSelection();
      setMapLocation(
        location
      );

      setUsingFallback(
        false
      );

      setPickerError("");
      setMapAddress("");

      const address =
        await reverseGeocode(
          location.lat,
          location.lng
        );
      if (request !== locationRequest.current) return;

      if (
        address
      ) {
        setMapAddress(
          address
        );

        setSearchValue(
          address
        );
      } else {
        setPickerError("We couldn't find an address for that pin. Move it slightly or search for a nearby landmark.");
      }
    };

  /* =======================================================
     CURRENT LOCATION BUTTON
  ======================================================= */

  const useCurrentLocation =
    async () => {
      await fetchCurrentLocation();
    };

  /* =======================================================
     CONFIRM LOCATION
  ======================================================= */

  const confirmMapLocation =
    () => {
      const location =
        getValidCoordinates(
          mapLocation?.lat,
          mapLocation?.lng
        );

      if (
        !location
      ) {
        setPickerError("Choose an address from search or tap the map.");

        return;
      }

      /*
        Prevent fallback Hyderabad from being saved
        accidentally unless the user actually interacted
        with it / selected an address.

        Most importantly, fallback alone is not treated
        as the Parent's home address.
      */

      if (
        usingFallback
      ) {
        setPickerError("Search for your home address or tap the map before confirming.");

        return;
      }

      const address =
        String(
          mapAddress || ""
        ).trim();

      if (
        !address
      ) {
        setPickerError("Search for your home address or tap the map before confirming.");

        return;
      }

      setForm(
        (
          previous
        ) => ({
          ...previous,

          address,

          latitude:
            location.lat,

          longitude:
            location.lng,
        })
      );

      setUsingFallback(
        false
      );

      setShowMapPicker(
        false
      );
    };

  /* =======================================================
     SUBMIT
  ======================================================= */

  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (
    event
  ) => {
    event.preventDefault();
    setSubmitted(true);

    if (
      !canContinue ||
      loading
    ) {
      return;
    }

    if (
      typeof onContinue ===
      "function"
    ) {
      onContinue();
    }
  };

  return (
    <>
      <main className="parent-signup" aria-labelledby="parent-signup-title">
        <div className="parent-signup__body">
          <header className="parent-signup__header">
            <button type="button" className="parent-signup__back" onClick={onBack} disabled={loading} aria-label="Go back">
              <ArrowLeft size={20} aria-hidden="true" />
            </button>
            <BrandLogo className="parent-signup__logo" />
            <h1 id="parent-signup-title">Create your account</h1>
            <p>Enter your details to get started.</p>
          </header>
          <form className="parent-signup__form" onSubmit={handleSubmit} noValidate>
            <SignupField id="parent-name" label="Full name" error={submitted && !validName ? "Enter your full name." : ""}>
              <input id="parent-name" name="name" type="text" autoComplete="name" placeholder="Enter your full name" value={form?.name || ""} disabled={loading} onChange={(event) => updateField("name", event.target.value)} aria-invalid={submitted && !validName} aria-describedby={submitted && !validName ? "parent-name-error" : undefined} />
            </SignupField>
            <SignupField id="parent-email" label="Email address" error={submitted && !validEmail ? "Enter a valid email address, like name@example.com." : ""}>
              <input id="parent-email" name="email" type="email" autoComplete="email" inputMode="email" placeholder="Enter email address" value={form?.email || ""} disabled={loading} onChange={handleEmailChange} aria-invalid={submitted && !validEmail} aria-describedby={submitted && !validEmail ? "parent-email-error" : "parent-email-hint"} />
            </SignupField>
            <SignupField id="parent-phone" label="Mobile number" prefix="+91" error={submitted && !validPhone ? "Enter a valid 10-digit mobile number." : ""}>
              <input id="parent-phone" name="phone" type="tel" autoComplete="tel-national" inputMode="numeric" placeholder="Enter mobile number" value={form?.phone || ""} maxLength={10} disabled={loading} onChange={handlePhoneChange} aria-invalid={submitted && !validPhone} aria-describedby={submitted && !validPhone ? "parent-phone-error" : undefined} />
            </SignupField>
            <div>
              <div className="parent-signup__location-label">
                <span id="parent-signup-location-label">Home location</span>
                {validLocation && <span className="parent-signup__selected"><CheckCircle2 size={14} aria-hidden="true" /> Selected</span>}
              </div>
              <button type="button" className="parent-signup__location" onClick={openMapPicker} disabled={loading} aria-labelledby="parent-signup-location-label parent-signup-address" aria-describedby={submitted && (!validAddress || !validLocation) ? "parent-signup-location-error" : undefined}>
                <span className="parent-signup__map-icon" aria-hidden="true"><MapPin size={19} /></span>
                <span id="parent-signup-address">{form?.address || (locating ? "Detecting your current location..." : "Choose home location")}</span>
                <ChevronRight size={17} className="parent-signup__chevron" aria-hidden="true" />
              </button>
              {submitted && (!validAddress || !validLocation) && <p className="parent-signup__field-error" id="parent-signup-location-error">Choose your home location on the map.</p>}
            </div>
            {submitted && !canContinue && <p className="parent-signup__alert" role="alert"><AlertCircle size={17} aria-hidden="true" /> Check the highlighted details above.</p>}
            {error && <p className="parent-signup__alert" role="alert"><AlertCircle size={17} aria-hidden="true" /> {error}</p>}
            <div className="parent-signup__actions">
              <button type="submit" className="parent-signup__submit" disabled={loading}>{loading ? "Sending OTP..." : "Send OTP"}</button>
              <p id="parent-email-hint">We’ll send a 6-digit code to your email.</p>
            </div>
          </form>
          <p className="parent-signup__signin">Already registered? <button type="button" onClick={onSignIn} disabled={loading}>Sign in</button></p>
        </div>
      </main>


      {/* =====================================================
          MAP PICKER
      ===================================================== */}

      {showMapPicker && (
        <div
          className="parent-home-picker"
        >
          <div
            className="parent-home-picker__panel" role="dialog" aria-modal="true" aria-labelledby="parent-home-picker-title"
          >
            {/* =================================================
                HEADER
            ================================================= */}

            <div
              className="parent-home-picker__header"
            >
              <div
                className="
                  flex
                  items-center
                  justify-between
                  gap-3
                "
              >
                <div>
                  

                  <h2
                    className="parent-home-picker__heading" id="parent-home-picker-title"
                  >
                    Choose home location
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setShowMapPicker(
                      false
                    )
                  }
                  className="parent-home-picker__close" aria-label="Close home location picker"
                >
                  <X
                    size={18}
                  />
                </button>
              </div>

              {/* ===============================================
                  SEARCH
              =============================================== */}

              <div className="mt-4">
                {!GOOGLE_MAPS_API_KEY ? (
                  <MapErrorCard
                    message="The map is unavailable right now. Close this screen and try again later."
                  />
                ) : googleMapsLoadError ? (
                  <MapErrorCard
                    message="The map didn't load. Check your connection and reopen this screen."
                  />
                ) : !googleMapsLoaded ? (
                  <div
                    className="
                      flex
                      h-[54px]
                      items-center
                      justify-center
                      gap-2
                      rounded-[16px]
                      border
                      border-[#E7D79F]
                      bg-white
                    "
                  >
                    <Loader2
                      size={17}
                      className="
                        animate-spin
                        text-[#B77D00]
                      "
                    />

                    <span
                      className="
                        text-[10px]
                        font-semibold
                        text-zinc-500
                      "
                    >
                      Loading Google Maps...
                    </span>
                  </div>
                ) : (
                  <Autocomplete
                    onLoad={
                      handleAutocompleteLoad
                    }
                    onUnmount={
                      handleAutocompleteUnmount
                    }
                    onPlaceChanged={
                      handlePlaceChanged
                    }
                    options={{
                      componentRestrictions:
                        {
                          country:
                            "in",
                        },

                      fields: [
                        "formatted_address",
                        "geometry",
                        "name",
                        "place_id",
                      ],
                    }}
                  >
                    <div
                      className="parent-home-picker__search"
                    >
                      <Search
                        size={18}
                        className="
                          shrink-0
                          text-[#B77D00]
                        "
                      />

                      <input
                        type="text"
                        value={
                          searchValue
                        }
                        onChange={(
                          event
                        ) =>
                          setSearchValue(
                            event
                              .target
                              .value
                          )
                        }
                        aria-label="Search area, landmark or address" placeholder="Search area, landmark or address"
                        className="parent-home-picker__input"
                      />

                      {searchValue && (
                        <button
                          type="button"
                          onClick={() =>
                            setSearchValue(
                              ""
                            )
                          }
                          className="parent-home-picker__clear" aria-label="Clear address search"
                        >
                          <X
                            size={14}
                          />
                        </button>
                      )}
                    </div>
                  </Autocomplete>
                )}
              </div>

              <p
                className="parent-home-picker__hint">Search, tap the map, or use My Location.
              </p>
            </div>

            {/* =================================================
                MAP
            ================================================= */}

            <div
              className="parent-home-picker__map relative min-h-0 flex-1 bg-[#EEE8DD]"
            >
              {!GOOGLE_MAPS_API_KEY ? (
                <MapUnavailable
                  message="Try again later."
                />
              ) : googleMapsLoadError ? (
                <MapUnavailable
                  message="Check your internet connection."
                />
              ) : !googleMapsLoaded ? (
                <div
                  className="
                    flex
                    h-full
                    w-full
                    items-center
                    justify-center
                  "
                >
                  <div className="text-center">
                    <Loader2
                      size={28}
                      className="
                        mx-auto
                        animate-spin
                        text-[#B77D00]
                      "
                    />

                    <p
                      className="
                        mt-3
                        text-[10px]
                        font-semibold
                        text-zinc-500
                      "
                    >
                      Loading map...
                    </p>
                  </div>
                </div>
              ) : (
                <GoogleMap
                  mapContainerStyle={
                    mapContainerStyle
                  }
                  center={
                    mapLocation
                  }
                  zoom={
                    usingFallback
                      ? 13
                      : 16
                  }
                  onLoad={(
                    map
                  ) => {
                    mapRef.current =
                      map;

                    /*
                      Ensure map moves to the
                      latest GPS coordinates.
                    */

                    if (
                      mapLocation
                    ) {
                      map.panTo(
                        mapLocation
                      );
                    }
                  }}
                  onUnmount={() => {
                    mapRef.current =
                      null;
                  }}
                  onClick={
                    handleMapClick
                  }
                  options={{
                    streetViewControl:
                      false,

                    mapTypeControl:
                      false,

                    fullscreenControl:
                      false,

                    clickableIcons:
                      true,

                    gestureHandling:
                      "greedy",
                  }}
                >
                  {/*
                    Don't present fallback as an
                    automatically selected home marker.

                    Show a marker when:
                    - real GPS location exists
                    - user chose an address/map position
                  */}

                  {!usingFallback && (
                    <Marker
                      position={
                        mapLocation
                      }
                      draggable
                      onDragEnd={
                        handleMarkerDragEnd
                      }
                    />
                  )}
                </GoogleMap>
              )}


              {/* ===============================================
                  MY LOCATION
              =============================================== */}

              {googleMapsLoaded &&
                !googleMapsLoadError && (
                  <button
                    type="button"
                    disabled={
                      locating ||
                      geocoding
                    }
                    onClick={
                      useCurrentLocation
                    }
                    className="
                      absolute
                      bottom-4
                      right-4
                      z-20
                      flex
                      h-[46px]
                      items-center
                      gap-2
                      rounded-[15px]
                      border
                      border-[#E9D7A0]
                      bg-white
                      px-4
                      text-[9px]
                      font-extrabold
                      text-black
                      shadow-[0_8px_25px_rgba(45,32,7,0.14)]
                      disabled:opacity-60
                    "
                  >
                    {locating ? (
                      <Loader2
                        size={16}
                        className="animate-spin"
                      />
                    ) : (
                      <Navigation
                        size={16}
                        className="text-[#B77D00]"
                      />
                    )}

                    {locating
                      ? "Locating..."
                      : "My Location"}
                  </button>
                )}
            </div>

            {/* =================================================
                SELECTED ADDRESS
            ================================================= */}

            <div
              className="parent-home-picker__footer"
            >
              {googleMapsLoaded && !googleMapsLoadError && pickerError && (
                <MapErrorCard message={pickerError} />
              )}
              <div
                className="parent-home-picker__address"
              >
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
                      h-10
                      w-10
                      shrink-0
                      items-center
                      justify-center
                      rounded-[13px]
                      bg-[#FFF0B8]
                      text-[#B77D00]
                    "
                  >
                    {geocoding ||
                    locating ? (
                      <Loader2
                        size={17}
                        className="animate-spin"
                      />
                    ) : (
                      <MapPin
                        size={18}
                      />
                    )}
                  </div>

                  <div
                    className="
                      min-w-0
                      flex-1
                    "
                  >
                    <p className="parent-home-picker__address-label">
                      Selected address
                    </p>

                    <p className="parent-home-picker__address-text" role="status">
                      {locating
                        ? "Finding your current location..."
                        : geocoding
                        ? "Detecting address..."
                        : mapAddress || "No address selected yet."}
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={
                  !googleMapsLoaded ||
                  Boolean(
                    googleMapsLoadError
                  ) ||
                  locating ||
                  geocoding ||
                  usingFallback ||
                  !mapAddress?.trim()
                }
                onClick={
                  confirmMapLocation
                }
                className="parent-home-picker__confirm"
              >
                <CheckCircle2
                  size={18}
                />

                Use This Location
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/* =========================================================
   MAP ERROR
========================================================= */

function MapErrorCard({ message }) {
  return (
    <div className="parent-home-picker__error" role="alert">
      <AlertCircle size={18} aria-hidden="true" />
      <p>{message}</p>
    </div>
  );
}
/* =========================================================
   MAP UNAVAILABLE
========================================================= */

function MapUnavailable({
  message,
}) {
  return (
    <div
      className="
        flex
        h-full
        w-full
        items-center
        justify-center
        px-6
      "
    >
      <div className="text-center">
        <div
          className="
            mx-auto
            flex
            h-12
            w-12
            items-center
            justify-center
            rounded-[16px]
            bg-red-50
            text-red-500
          "
        >
          <AlertCircle
            size={21}
          />
        </div>

        <p
          className="
            mt-3
            text-[11px]
            font-extrabold
            text-black
          "
        >
          Map unavailable
        </p>

        <p
          className="
            mt-1
            text-[9px]
            leading-4
            text-zinc-500
          "
        >
          {message}
        </p>
      </div>
    </div>
  );
}

export default ParentRegistrationStep;