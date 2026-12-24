import { useEffect, useRef, useState } from "react";
import { registerPlugin } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import { Bell, MapPin } from "lucide-react";
import { hasReviewedParentPermissions, recordParentPermissionReview, requestAutomaticParentPermissions } from "../utils/parentPermissionReview";
import "./OnboardingPermissions.css";

const permissions = registerPlugin("ParentPermissions");

export default function OnboardingPermissions({ onComplete }) {
  const [saveError, setSaveError] = useState(false);
  const completeRef = useRef(onComplete);
  completeRef.current = onComplete;

  function finish() {
    if (!recordParentPermissionReview(localStorage)) { setSaveError(true); return; }
    completeRef.current();
  }

  useEffect(() => {
    let active = true;
    // Defer one microtask so React StrictMode's discarded first effect cannot
    // request a second native permission dialog.
    void Promise.resolve().then(async () => {
      if (!active) return;
      if (!hasReviewedParentPermissions(localStorage)) {
        await requestAutomaticParentPermissions({ location: permissions, push: PushNotifications, isActive: () => active });
      }
      if (active) finish();
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const onBack = event => {
      event.preventDefault(); event.detail?.handle?.(); event.stopImmediatePropagation();
    };
    window.addEventListener("asan:android-back", onBack, true);
    return () => window.removeEventListener("asan:android-back", onBack, true);
  }, []);

  return <section className="parent-permissions" aria-labelledby="parent-permissions-title">
    <div className="parent-permissions__body">
      <h1 id="parent-permissions-title">App permissions</h1>
      <p>Android will ask for optional permissions. You can allow or decline either one.</p>
      <div className="parent-permissions__list">
        <article><span className="parent-permissions__icon"><MapPin size={22}/></span><div><h2>Location</h2><p>Choose nearby pickup and drop-off points while using the app.</p></div></article>
        <article><span className="parent-permissions__icon"><Bell size={22}/></span><div><h2>Notifications</h2><p>Receive booking responses, pickup and drop-off updates.</p></div></article>
      </div>
      <p>Contacts are only accessed when you select a contact while booking a ride for someone else.</p>
      {saveError ? <><p role="alert" className="parent-permissions__notice">Couldn't save your preference. Please try again.</p><button className="parent-intro__start" onClick={finish} type="button">Continue to sign in</button></> : <p role="status" className="parent-permissions__note">Continuing to sign in after your choices.</p>}
    </div>
  </section>;
}
