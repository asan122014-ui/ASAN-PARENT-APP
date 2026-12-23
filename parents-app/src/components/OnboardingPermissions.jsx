import { useEffect, useRef, useState } from "react";
import { registerPlugin } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import { MapPin, ContactRound, Bell, Check } from "lucide-react";
import { recordParentPermissionReview } from "../utils/parentPermissionReview";
import "./OnboardingPermissions.css";

const permissions = registerPlugin("ParentPermissions");

export default function OnboardingPermissions({ onComplete }) {
  const [locationAllowed, setLocationAllowed] = useState(false);
  const [notificationsAllowed, setNotificationsAllowed] = useState(false);
  const [contactsReady, setContactsReady] = useState(false);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const busyRef = useRef(false);

  useEffect(() => {
    let active = true;
    permissions.checkLocation().then(result => { if (active) setLocationAllowed(result.granted === true); }).catch(() => {});
    PushNotifications.checkPermissions().then(result => { if (active) setNotificationsAllowed(result.receive === "granted"); }).catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const onBack = event => {
      event.preventDefault();
      event.detail?.handle?.();
      event.stopImmediatePropagation();
      if (!busyRef.current) setNotice("You can continue without granting permissions.");
    };
    window.addEventListener("asan:android-back", onBack, true);
    return () => window.removeEventListener("asan:android-back", onBack, true);
  }, []);

  async function enable(kind) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(kind);
    setNotice("");
    try {
      if (kind === "location") {
        const result = await permissions.requestLocation();
        setLocationAllowed(result.granted === true);
        if (!result.granted) setNotice("Location was not enabled. You can choose pickup points manually.");
      } else if (kind === "notifications") {
        const result = await PushNotifications.requestPermissions();
        setNotificationsAllowed(result.receive === "granted");
        if (result.receive !== "granted") setNotice("Notifications were not enabled. You can enable them later in device settings.");
      }
    } catch { setNotice("Couldn't enable this permission. You can continue or try again."); }
    finally { setBusy(""); busyRef.current = false; }
  }

  function finish() {
    if (busyRef.current) return;
    if (!recordParentPermissionReview(localStorage)) {
      setNotice("Couldn't save your preference. Please try again.");
      return;
    }
    onComplete();
  }

  return <section className="parent-permissions" aria-labelledby="parent-permissions-title">
    <div className="parent-permissions__body">
      <h1 id="parent-permissions-title">App permissions</h1>
      <p>Enable these optional features for a smoother ride experience. You're in control.</p>
      <div className="parent-permissions__list">
        <article><span className="parent-permissions__icon"><MapPin size={22}/></span><div><h2>Location</h2><p>Choose nearby pickup and drop-off points. Only while using the app.</p></div>
          <button type="button" disabled={!!busy || locationAllowed} onClick={() => enable("location")}>{locationAllowed ? <><Check size={14}/> Enabled</> : busy === "location" ? "Waiting." : "Enable"}</button></article>
        <article><span className="parent-permissions__icon"><ContactRound size={22}/></span><div><h2>Contacts</h2><p>Choose a rider from your contacts when booking for someone else. Only the contact you select is shared.</p></div>
          <button type="button" disabled={!!busy || contactsReady} onClick={() => { setContactsReady(true); setNotice(""); }}>{contactsReady ? <><Check size={14}/> Ready</> : "Use when booking"}</button></article>
        <article><span className="parent-permissions__icon"><Bell size={22}/></span><div><h2>Notifications</h2><p>Receive booking responses, pickup and drop-off updates.</p></div>
          <button type="button" disabled={!!busy || notificationsAllowed} onClick={() => enable("notifications")}>{notificationsAllowed ? <><Check size={14}/> Enabled</> : busy === "notifications" ? "Waiting." : "Enable"}</button></article>
      </div>
      {notice && <p role="status" className="parent-permissions__notice">{notice}</p>}
      <p className="parent-permissions__note">You can continue without enabling these features.</p>
      <button className="parent-intro__start" type="button" onClick={finish} disabled={!!busy}>Continue to sign in</button>
    </div>
  </section>;
}
