import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { Bell, ChevronRight, Headphones, IdCard, LogOut, Mail, MapPin, Pencil, Phone, ShieldCheck, Trash2, User, X } from "lucide-react";
import MapPicker from "../../components/MapPicker";
import ParentAccountDeleteDialog from "../../components/ParentAccountDeleteDialog";
import { lockAppScroll } from "../../layout/appViewport";
import { consumeProfileMapBack } from "../../utils/profileDialogBehavior";
import { API, clearAccessToken } from "../../api/api";
import { getParentProfile, logoutParent, updateParentProfile } from "../../api/parentApi";
import { homeLocationPayload, mapLocation, parentHomePoint } from "../../utils/commuteDistance";
import { homeAreaLabel } from "../../utils/homeAreaLabel";
import { assignedChildrenForDriver, savedDriverLabels } from "../../utils/savedDriverLabels";
import "./ParentProfile.css";

const GMAIL = /^[a-z0-9._%+-]+@gmail\.com$/i;

function readParent() {
  try {
    const value = JSON.parse(localStorage.getItem("parent"));
    return value && typeof value === "object" ? value : {};
  } catch {
    return {};
  }
}

function cacheParent(parent) {
  try {
    localStorage.setItem("parent", JSON.stringify(parent));
    if (parent._id) localStorage.setItem("parentId", String(parent._id));
    if (parent.driverId) localStorage.setItem("driverId", String(parent.driverId));
    else localStorage.removeItem("driverId");
  } catch {
    // The server response is still usable when storage is unavailable.
  }
}

function clearLocalSession() {
  clearAccessToken();
  for (const key of ["parent", "parentId", "driverId", "push_token", "activeTab", "dashboardTrips"]) {
    localStorage.removeItem(key);
  }
  for (const key of ["phoneEmailUserJsonUrl", "verifiedParentPhone"]) sessionStorage.removeItem(key);
}

function formatPhone(phone) {
  const value = String(phone || "").trim();
  return /^\d{10}$/.test(value) ? "+91 " + value : value;
}

function savedDrivers(parent) {
  return [...new Set([...(Array.isArray(parent.driverIds) ? parent.driverIds : []), parent.driverId]
    .map((value) => String(value || "").trim().toUpperCase()).filter(Boolean))];
}

function messageFor(error, fallback) {
  return error?.response?.data?.message || fallback;
}

function Dialog({ title, onDismiss, busy = false, children }) {
  const ref = useRef(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => { if (dialog.open) dialog.close(); };
  }, []);

  useEffect(() => {
    const onBack = (event) => {
      event.preventDefault();
      event.detail?.handle?.();
      event.stopImmediatePropagation();
      if (!busy) onDismiss();
    };
    window.addEventListener("asan:android-back", onBack, true);
    return () => window.removeEventListener("asan:android-back", onBack, true);
  }, [busy, onDismiss]);

  return (
    <dialog ref={ref} className="parent-profile-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); if (!busy) onDismiss(); }}>
      <>
        <header className="parent-profile-dialog__header">
          <h2 id={titleId}>{title}</h2>
          <button className="parent-profile-dialog__close" aria-label="Close" type="button" onClick={onDismiss} disabled={busy}>
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        <div className="parent-profile-dialog__body">{children}</div>
      </>
    </dialog>
  );
}

// Full-screen location editing does not use HTMLDialogElement.showModal():
// Android WebView can dismiss a native dialog via its own Back/cancel watcher,
// then deliver the activity Back event after the map has already disappeared.
// A portal keeps the Profile tab mounted and gives only the explicit Back
// handler ownership of the map, including while Google Maps is loading.
function ProfileMapOverlay({ onDismiss, children }) {
  const overlay = useRef(null);
  const dismissRef = useRef(onDismiss);
  dismissRef.current = onDismiss;
  useLayoutEffect(() => {
    const previousFocus = document.activeElement;
    const appRoot = document.getElementById("root");
    const wasInert = appRoot?.hasAttribute("inert");
    const unlockScroll = lockAppScroll();
    appRoot?.setAttribute("inert", "");
    overlay.current?.focus({ preventScroll: true });
    const onBack = event => { consumeProfileMapBack(event, dismissRef.current); };
    window.addEventListener("asan:android-back", onBack, true);
    return () => {
      window.removeEventListener("asan:android-back", onBack, true);
      if (!wasInert) appRoot?.removeAttribute("inert");
      unlockScroll();
      if (previousFocus?.isConnected) previousFocus.focus?.({ preventScroll: true });
    };
  }, []);

  return createPortal(
    <div className="parent-profile-map-overlay" data-profile-home-map>
      <div className="parent-profile-dialog parent-profile-dialog--map" ref={overlay}
        role="dialog" aria-modal="true" aria-label="Choose home location" tabIndex={-1}
        onKeyDown={event => {
          if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            dismissRef.current();
          }
        }}>{children}</div>
    </div>,
    document.body
  );
}

function SettingsRow(props) {
  const { icon: Icon, label, detail, onClick, disabled = false } = props;
  return (
    <button className="parent-profile__row" type="button" onClick={onClick} disabled={disabled}>
      <span className="parent-profile__tile"><Icon size={19} aria-hidden="true" /></span>
      <span className="parent-profile__row-copy"><strong>{label}</strong>{detail && <span>{detail}</span>}</span>
      <ChevronRight className="parent-profile__chevron" size={17} aria-hidden="true" />
    </button>
  );
}

function Profile({ setTab }) {
  const navigate = useNavigate();
  const [parent, setParent] = useState(readParent);
  const [profileStatus, setProfileStatus] = useState("loading");
  const [retry, setRetry] = useState(0);
  const [driverRows, setDriverRows] = useState({ parentId: "", rows: [] });
  const [driverStatus, setDriverStatus] = useState("loading");
  const [driverRetry, setDriverRetry] = useState(0);
  const [selectedDriverId, setSelectedDriverId] = useState("");
  const [screen, setScreen] = useState(null);
  const [assignedChildren, setAssignedChildren] = useState({ parentId: "", driverId: "", status: "loading", rows: [] });
  const [assignedChildrenRetry, setAssignedChildrenRetry] = useState(0);
  const [draft, setDraft] = useState({ name: "", email: "" });
  const [pin, setPin] = useState(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState("");
  const inFlight = useRef(false);
  const [challenge, setChallenge] = useState(null);
  const [currentCode, setCurrentCode] = useState("");
  const [newCode, setNewCode] = useState("");
  const [resendIn, setResendIn] = useState(0);
  const otpRef = useRef(null);
  const nameRef = useRef(null);
  const busy = Boolean(pending);
  const canEdit = profileStatus === "ready";
  const instituteManaged = parent.accountSource === "institute";

  useEffect(() => {
    let active = true;
    getParentProfile().then((response) => {
      if (!active) return;
      if (!response?.data?._id) throw new Error("Profile not available");
      cacheParent(response.data);
      setParent(response.data);
      setProfileStatus("ready");
    }).catch((err) => {
      if (!active) return;
      if (err?.response?.status === 401) {
        clearLocalSession();
        navigate("/", { replace: true });
      } else {
        setProfileStatus("error");
      }
    });
    return () => { active = false; };
  }, [navigate, retry]);

  // The lookup is scoped server-side to this authenticated parent's saved drivers.
  // Do not request arbitrary ASAN IDs or use unverified profile fields as names.
  useEffect(() => {
    if (!canEdit || !parent._id || instituteManaged) return;
    let active = true;
    const controller = new AbortController();
    setDriverRows({ parentId: "", rows: [] });
    setDriverStatus("loading");
    API.get("/bookings/saved-drivers", { signal: controller.signal, timeout: 10000 })
      .then(({ data }) => {
        if (data?.success !== true || !Array.isArray(data.data)) throw new Error("Invalid saved driver response");
        if (active) { setDriverRows({ parentId: parent._id, rows: data.data }); setDriverStatus("ready"); }
      })
      .catch(() => { if (active) setDriverStatus("error"); });
    return () => { active = false; controller.abort(); };
  }, [canEdit, parent._id, instituteManaged, driverRetry]);

  // This route checks parent identity against the authenticated session and
  // returns only active child profiles. Read it fresh when a driver opens.
  useEffect(() => {
    if (screen !== "driver" || !canEdit || instituteManaged || !parent._id || !selectedDriverId) return;
    let active = true;
    const controller = new AbortController();
    const parentId = String(parent._id);
    const driverId = selectedDriverId;
    setAssignedChildren({ parentId, driverId, status: "loading", rows: [] });
    API.get(`/children/parent/${encodeURIComponent(parentId)}`, { signal: controller.signal, timeout: 10000 })
      .then(({ data }) => {
        if (data?.success !== true || !Array.isArray(data.data)) throw new Error("Invalid family response");
        if (active) setAssignedChildren({ parentId, driverId, status: "ready", rows: assignedChildrenForDriver(data.data, parentId, driverId) });
      })
      .catch(() => { if (active) setAssignedChildren({ parentId, driverId, status: "error", rows: [] }); });
    return () => { active = false; controller.abort(); };
  }, [screen, canEdit, instituteManaged, parent._id, selectedDriverId, assignedChildrenRetry]);

  useEffect(() => {
    if (screen !== "otp" || !challenge) return;
    const tick = () => setResendIn(Math.max(0, Math.ceil((challenge.resendAt - Date.now()) / 1000)));
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [screen, challenge]);

  useEffect(() => {
    if (screen === "otp") otpRef.current?.focus();
    if (screen === "edit") nameRef.current?.focus();
  }, [screen]);

  function open(next) {
    setNotice("");
    setError("");
    setScreen(next);
  }

  function dismiss() {
    if (inFlight.current) return;
    setError("");
    if (screen === "otp") {
      setChallenge(null);
      setCurrentCode("");
      setNewCode("");
      setScreen("edit");
    } else {
      setScreen(null);
      setPin(null);
      setSelectedDriverId("");
    }
  }

  function signedOut() {
    clearLocalSession();
    window.dispatchEvent(new CustomEvent("asan:parent-logged-out"));
    navigate("/", { replace: true });
  }

  async function run(action, task, fallback) {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(action);
    setError("");
    try {
      await task();
    } catch (err) {
      setError(messageFor(err, fallback));
    } finally {
      inFlight.current = false;
      setPending("");
    }
  }

  async function persist(updates, success, valid = () => true) {
    const { data } = await updateParentProfile(updates);
    if (!data?._id || !valid(data)) throw new Error("Update did not return a saved profile");
    cacheParent(data);
    setParent(data);
    setScreen(null);
    setPin(null);
    setNotice(success);
  }

  const name = draft.name.trim();
  const email = draft.email.trim().toLowerCase();
  const nameChanged = name !== (parent.name || "").trim();
  const emailChanged = email !== (parent.email || "").trim().toLowerCase();

  function sendCodes() {
    return run("send", async () => {
      const { data } = await API.post("/parent/email/send-otp", { email });
      if (!data?.challengeId) throw new Error("Missing verification challenge");
      setCurrentCode("");
      setNewCode("");
      setResendIn(60);
      setChallenge({ id: data.challengeId, resendAt: Date.now() + 60000 });
      setScreen("otp");
    }, "Couldn't send the codes. Your email has not changed.");
  }

  function saveProfile(event) {
    event.preventDefault();
    if (!name) return setError("Enter your full name.");
    if (emailChanged && !GMAIL.test(email)) return setError("Enter a valid Gmail address.");
    if (emailChanged) return sendCodes();
    if (nameChanged) return run("profile", () => persist({ name }, "Profile saved."), "Couldn't save your profile. Try again.");
  }

  function verifyCodes(event) {
    event.preventDefault();
    if (!challenge || !/^\d{6}$/.test(currentCode) || !/^\d{6}$/.test(newCode)) {
      return setError("Enter both 6-digit codes.");
    }
    return run("verify", async () => {
      const { data } = await API.post("/parent/email/verify-otp", {
        email, otp: newCode, currentOtp: currentCode, challengeId: challenge.id,
        profileUpdates: nameChanged ? { name } : {},
      });
      if (!data?.success) throw new Error("Email change was not confirmed");
      signedOut();
      window.alert("Email changed. Sign in with your new email.");
    }, "Couldn't verify the codes. Check them and try again.");
  }

  function confirmLocation(place) {
    const selected = mapLocation(place);
    if (!selected) {
      setError("Choose a location with a valid address.");
      setScreen("location");
      return;
    }
    setPin(selected);
    setError("");
    setScreen("location");
  }

  function saveLocation() {
    if (!pin) return;
    return run("location", () => persist(homeLocationPayload(pin), "Home location saved.", (data) => Boolean(data.address)),
      "Couldn't save your location. Try again.");
  }

  function signOut() {
    return run("logout", async () => {
      try { await logoutParent(localStorage.getItem("push_token") || undefined); }
      finally { signedOut(); }
    }, "Couldn't sign out. Try again.");
  }

  const verifiedRows = canEdit && !instituteManaged && driverRows.parentId === parent._id ? driverRows.rows : [];
  const drivers = savedDriverLabels(savedDrivers(parent), verifiedRows);
  const selectedDriver = drivers.find(({ id }) => id === selectedDriverId);
  const currentAssignments = canEdit && !instituteManaged && assignedChildren.parentId === String(parent._id) &&
    assignedChildren.driverId === selectedDriverId ? assignedChildren : { status: "loading", rows: [] };
  const center = pin?.point || parentHomePoint(parent);
  const edit = screen === "edit";
  const otp = screen === "otp";
  const phone = formatPhone(parent.phone);
  const problem = error && <p className="parent-profile__error" role="alert">{error}</p>;

  return (
    <main className="parent-profile">
      <div className="parent-profile__shell">
        <header className="parent-profile__header">
          <h1>Profile</h1>
        </header>

        <section className="parent-profile__card parent-profile__identity" aria-label="Your account">
          <div className="parent-profile__identity-head">
            <span className="parent-profile__avatar">
              {parent.profilePhoto ? <img src={parent.profilePhoto} alt="" /> : <User size={28} aria-hidden="true" />}
            </span>
            <div className="parent-profile__identity-copy">
              <h2>{parent.name || "Parent account"}</h2>
              {parent.email && <p><Mail size={15} aria-hidden="true" /> <span>{parent.email}</span></p>}
              {phone && <p><Phone size={15} aria-hidden="true" /> <span>{phone}</span></p>}
            </div>
          </div>
          {profileStatus === "loading" && <p className="parent-profile__muted" role="status">Checking account details…</p>}
          {profileStatus === "error" && <div className="parent-profile__error" role="alert">
            Couldn't refresh your account. <button type="button" className="parent-profile__retry"
              onClick={() => { setProfileStatus("loading"); setRetry((count) => count + 1); }}>Try again</button>
          </div>}
          <button className="parent-profile__primary" type="button" disabled={!canEdit} onClick={() => {
            setDraft({ name: parent.name || "", email: parent.email || "" });
            open("edit");
          }}><Pencil size={17} aria-hidden="true" /> Edit profile</button>
        </section>

        {notice && <p className="parent-profile__notice" role="status">{notice}</p>}

        <section className="parent-profile__section" aria-labelledby="profile-ride-preferences">
          <h2 id="profile-ride-preferences">Ride preferences</h2>
          <div className="parent-profile__card parent-profile__list">
            <SettingsRow icon={MapPin} label="Home location" detail={homeAreaLabel(parent.address)} disabled={!canEdit} onClick={() => {
              setPin(null);
              open(import.meta.env.VITE_GOOGLE_MAPS_API_KEY ? "map" : "location");
            }} />
            <SettingsRow icon={Bell} label="Notifications" detail="Ride and account updates" onClick={() => setTab?.("notifications")} />
          </div>
          <details className="parent-profile__card parent-profile__drivers">
            <summary><span className="parent-profile__tile"><IdCard size={19} aria-hidden="true" /></span>
              <span>Saved drivers</span><span className="parent-profile__count">{drivers.length}</span>
              <ChevronRight className="parent-profile__chevron" size={17} aria-hidden="true" /></summary>
            {profileStatus === "loading" || (canEdit && !instituteManaged && driverStatus === "loading") ? (
              <p className="parent-profile__driver-note parent-profile__muted" role="status">Checking saved drivers.</p>
            ) : null}
            {canEdit && !instituteManaged && driverStatus === "error" && <p className="parent-profile__driver-note parent-profile__muted" role="status">
              Couldn't refresh driver names. <button className="parent-profile__retry" type="button" onClick={() => setDriverRetry((count) => count + 1)}>Try again</button>
            </p>}
            {drivers.length > 0 && <ul aria-label="Saved drivers">{drivers.map(({ id, name: driverName }) => (
              <li key={id}><button type="button" className="parent-profile__saved-driver" aria-haspopup="dialog"
                onClick={() => { setAssignedChildren({ parentId: "", driverId: "", status: "loading", rows: [] }); setSelectedDriverId(id); open("driver"); }}>
                <span className="parent-profile__saved-driver-copy">
                  <strong>{driverName || "Name unavailable"}</strong><span>{id}</span>
                </span>
                <ChevronRight className="parent-profile__chevron" size={16} aria-hidden="true" />
              </button></li>
            ))}</ul>}
            {canEdit && instituteManaged && <p className="parent-profile__driver-note parent-profile__muted">Your institute manages assigned driver details.</p>}
            {canEdit && !instituteManaged && driverStatus === "ready" && drivers.length === 0 &&
              <p className="parent-profile__driver-note parent-profile__muted">No saved drivers yet.</p>}
          </details>
        </section>

        <section className="parent-profile__section" aria-labelledby="profile-privacy-help">
          <h2 id="profile-privacy-help">Privacy &amp; help</h2>
          <div className="parent-profile__card parent-profile__list">
            <SettingsRow icon={ShieldCheck} label="Privacy & security" detail="Manage your data" onClick={() => setTab?.("privacy")} />
            <SettingsRow icon={Headphones} label="Help & support" detail="Get help with rides or payments" onClick={() => setTab?.("support")} />
          </div>
        </section>

        <section className="parent-profile__section" aria-labelledby="profile-account-actions">
          <h2 id="profile-account-actions">Account actions</h2>
          <div className="parent-profile__card parent-profile__account-actions">
            <div className="parent-profile__actions-main">
              <button type="button" className="parent-profile__sign-out" onClick={() => open("logout")}>
                <LogOut size={18} aria-hidden="true" /> Sign out
              </button>
            </div>
            <div className="parent-profile__actions-danger">
              <button type="button" className="parent-profile__delete-account" onClick={() => open("delete")} aria-haspopup="dialog" disabled={busy}>
                <Trash2 size={17} aria-hidden="true" /> Delete account
              </button>
            </div>
          </div>
        </section>
      </div>

      {(edit || otp) && (
        <Dialog title={edit ? "Edit profile" : "Verify both email addresses"} onDismiss={dismiss} busy={busy}>
          <form onSubmit={edit ? saveProfile : verifyCodes} noValidate>
            {edit ? <>
              <label>Full name<input ref={nameRef} type="text" autoComplete="name" required disabled={busy}
                value={draft.name} onChange={(event) => { setDraft({ ...draft, name: event.target.value }); setError(""); }} /></label>
              <label>Email address<input type="email" autoComplete="email" required disabled={busy} aria-describedby="profile-email-hint"
                value={draft.email} onChange={(event) => { setDraft({ ...draft, email: event.target.value }); setError(""); }} /></label>
              <p id="profile-email-hint" className="parent-profile__muted">A new Gmail address needs a code from both inboxes.</p>
              {phone && <p className="parent-profile__verified"><Phone size={17} aria-hidden="true" />
                <span><strong>Verified phone</strong><br />{phone}<br /><span className="parent-profile__muted">Your verified number can’t be edited here.</span></span></p>}
            </> : <>
              <p>Enter the separate codes sent to your current email and to <strong>{email}</strong>.</p>
              <label>Code from current email<input ref={otpRef} inputMode="numeric" autoComplete="off" maxLength={6} required disabled={busy}
                value={currentCode} onChange={(event) => { setCurrentCode(event.target.value.replace(/\D/g, "").slice(0, 6)); setError(""); }} /></label>
              <label>Code from new email<input inputMode="numeric" autoComplete="one-time-code" maxLength={6} required disabled={busy}
                value={newCode} onChange={(event) => { setNewCode(event.target.value.replace(/\D/g, "").slice(0, 6)); setError(""); }} /></label>
            </>}
            {problem}
            <button className="parent-profile__primary" type="submit" disabled={busy || (edit && !nameChanged && !emailChanged)}>
              {pending === "send" ? "Sending codes…" : pending === "verify" ? "Verifying…" : pending === "profile" ? "Saving…" :
                otp ? "Verify and change email" : emailChanged ? "Send verification codes" : "Save changes"}
            </button>
            {otp && <button className="parent-profile__secondary" type="button" disabled={busy || resendIn > 0} onClick={sendCodes}>
              {resendIn ? "Resend codes in " + resendIn + "s" : "Resend codes"}</button>}
          </form>
        </Dialog>
      )}

      {screen === "map" && <ProfileMapOverlay onDismiss={dismiss}>
        <MapPicker title="Choose home location" confirmationHint="Review this address before saving" preferInitialLocation={Boolean(center)}
            initialLatitude={center?.lat} initialLongitude={center?.lng} initialAddress={pin?.address || parent.address} onBack={dismiss} onConfirm={confirmLocation} />
      </ProfileMapOverlay>}

      {screen === "location" && <Dialog key="location" title="Home location" onDismiss={dismiss} busy={busy}>
        {pin ? <p>{pin.address}</p> : <p>{import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?
          "No address was selected." : "The map is unavailable right now. Your address hasn’t changed."}</p>}
        {problem}
        {pin && <button className="parent-profile__primary" type="button" onClick={saveLocation} disabled={busy}>
          {busy ? "Saving…" : "Save home location"}</button>}
        {import.meta.env.VITE_GOOGLE_MAPS_API_KEY && <button className="parent-profile__secondary" type="button" disabled={busy}
          onClick={() => open("map")}>{pin ? "Choose a different location" : "Try the map again"}</button>}
      </Dialog>}

      {screen === "driver" && selectedDriver && <Dialog key="driver" title="Saved driver details" onDismiss={dismiss}>
        <dl className="parent-profile__driver-details">
          <div><dt>Driver name</dt><dd>{selectedDriver.name || "Name unavailable"}</dd></div>
          <div><dt>Driver ASAN ID</dt><dd>{selectedDriver.id}</dd></div>
          {canEdit && !instituteManaged && <div><dt>Assigned children</dt><dd>
            {currentAssignments.status === "loading" ? <span className="parent-profile__muted" role="status">Checking assigned children...</span> :
              currentAssignments.status === "error" ? <span className="parent-profile__muted" role="status">Couldn't load assigned children. <button type="button" className="parent-profile__retry" onClick={() => setAssignedChildrenRetry(count => count + 1)}>Try again</button></span> :
              currentAssignments.rows.length ? <ul className="parent-profile__assigned-children">{currentAssignments.rows.map(child => <li key={child.id}><User size={16} aria-hidden="true"/><span>{child.name}</span></li>)}</ul> :
              <span className="parent-profile__muted">No children assigned.</span>}
          </dd></div>}
        </dl>
        {!selectedDriver.name && <p className="parent-profile__muted">Driver name could not be verified at this time.</p>}
        <button type="button" className="parent-profile__secondary" onClick={dismiss}>Close</button>
      </Dialog>}

      {screen === "delete" && <ParentAccountDeleteDialog onClose={dismiss} />}

      {screen === "logout" && <Dialog key="logout" title="Sign out?" onDismiss={dismiss} busy={busy}>
        <p>You’ll need to sign in again to see your rides and account.</p>
        {problem}
        <div className="parent-profile-dialog__actions">
          <button className="parent-profile__secondary" type="button" onClick={dismiss} disabled={busy}>Cancel</button>
          <button className="parent-profile__primary" type="button" onClick={signOut} disabled={busy}>{busy ? "Signing out…" : "Sign out"}</button>
        </div>
      </Dialog>}
    </main>
  );
}

export default Profile;
