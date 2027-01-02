import {useEffect, useRef, useState} from "react";
import {parentTerms, privacyPolicyUrl, recordParentLegalAgreement, termsApproved} from "../utils/parentLegalDocuments";
import RefundPolicyContent from "./RefundPolicyContent";
import "./ParentLegalModal.css";

export default function ParentLegalModal({onClose, onAgree, initialDocument = "terms", requireAgreement = false}) {
  const dialogRef = useRef(null);
  const documentName = requireAgreement ? "terms" : initialDocument;
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState("");
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => { if (dialog.open) dialog.close(); };
  }, []);

  const back = () => {
    onCloseRef.current?.();
  };
  useEffect(() => {
    const onAndroidBack = (event) => {
      event.preventDefault();
      event.detail?.handle?.();
      event.stopImmediatePropagation();
      onCloseRef.current?.();
    };
    window.addEventListener("asan:android-back", onAndroidBack, true);
    return () => window.removeEventListener("asan:android-back", onAndroidBack, true);
  }, [documentName, requireAgreement]);

  const agree = () => {
    if (!requireAgreement) return;
    try {
      if (!recordParentLegalAgreement(localStorage, checked)) return;
      onAgree?.();
    } catch {
      setError("Couldn't save your agreement. Please try again.");
    }
  };

  return <dialog ref={dialogRef} className="parent-legal" aria-labelledby="parent-legal-title" onCancel={event=>{event.preventDefault();back();}}>
    <header className="parent-legal__header">
      <h2 id="parent-legal-title">{documentName === "terms" ? "Terms & Conditions" : documentName === "refund" ? "Refund & Cancellation Policy" : "Privacy Policy"}</h2>
      <button type="button" className="parent-legal__close" aria-label="Close" onClick={back}>Close</button>
    </header>
    {documentName === "terms" ? <div className="parent-legal__content" tabIndex={0}>
      {!termsApproved && <p className="parent-legal__notice">Draft for operator review. Not effective yet.</p>}
      {parentTerms.map(([title, body])=><section key={title}><h3>{title}</h3><p>{body}</p>{title.startsWith("6. Privacy") && <a className="parent-legal__text-link" href={privacyPolicyUrl} target="_blank" rel="noopener noreferrer">Read the official Privacy Policy</a>}</section>)}
    </div> : documentName === "refund" ? <div className="parent-legal__content" tabIndex={0}><RefundPolicyContent /></div> : <div className="parent-legal__privacy">
      <iframe title="ASAN Rides published Privacy Policy" src={privacyPolicyUrl} referrerPolicy="no-referrer" sandbox="" />
      <a href={privacyPolicyUrl} target="_blank" rel="noopener noreferrer">Open the official Privacy Policy</a>
    </div>}
    {requireAgreement && <footer className="parent-legal__footer">
      <label><input type="checkbox" checked={checked} onChange={event=>setChecked(event.target.checked)} /> <span>I have read and agree to the Terms & Conditions and acknowledge the Privacy Policy.</span></label>
      {error && <p role="alert">{error}</p>}
      <div className="parent-legal__actions">
        <button type="button" onClick={onClose}>Not now</button>
        <button type="button" disabled={!termsApproved || !checked} onClick={agree}>Agree & continue</button>
      </div>
    </footer>}
  </dialog>;
}
