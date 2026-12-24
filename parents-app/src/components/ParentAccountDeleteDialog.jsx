import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle } from "lucide-react";
import { API, clearAccessToken } from "../api/api";
import "../pages/main/ParentPrivacy.css";
import { accountDeleteAction } from "../utils/profileDialogBehavior";

const AWS_ACCOUNT_ACTIONS = import.meta.env.VITE_AWS_ACCOUNT_ACTIONS === "true";

function getParent() {
  try { return JSON.parse(localStorage.getItem("parent")); }
  catch { return null; }
}

function clearParentSession() {
  clearAccessToken();
  for (const key of ["parent", "parentId", "driverId", "push_token", "activeTab", "dashboardTrips"]) {
    localStorage.removeItem(key);
  }
  for (const key of ["phoneEmailUserJsonUrl", "verifiedParentPhone"]) sessionStorage.removeItem(key);
}

// Both Profile and Privacy mount this same dialog over their own unchanged
// background. Confirmation and verification logic are intentionally shared.
export default function ParentAccountDeleteDialog({ onClose }) {
  const navigate = useNavigate();
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState("");
  const [deleteChallenge, setDeleteChallenge] = useState(null);
  const [deleteCode, setDeleteCode] = useState("");
  const [deleteExpiresAt, setDeleteExpiresAt] = useState(0);
  const [deleteNow, setDeleteNow] = useState(Date.now());
  const inFlight = useRef(false);
  const parentId = useRef(String(getParent()?._id || ""));
  const deleteSeconds = Math.max(0, Math.ceil((deleteExpiresAt - deleteNow) / 1000));

  useEffect(() => {
    if (!deleteExpiresAt) return;
    const tick = window.setInterval(() => setDeleteNow(Date.now()), 1000);
    return () => window.clearInterval(tick);
  }, [deleteExpiresAt]);

  const closeDeleteModal = () => {
    if (inFlight.current) return;
    onClose();
  };

  function signOut() {
    clearParentSession();
    window.dispatchEvent(new CustomEvent("asan:parent-logged-out"));
    navigate("/", { replace: true });
  }

  const run = async (task, fallback) => {
    if (inFlight.current) return;
    if (!localStorage.getItem("accessToken")) { signOut(); return; }
    if (!parentId.current || String(getParent()?._id || "") !== parentId.current) {
      setActionError("Your account changed. Close this window and try again.");
      return;
    }
    inFlight.current = true;
    setDeleting(true);
    setActionError("");
    try { await task(); }
    catch (err) {
      setActionError(err?.response?.data?.message || fallback);
      if (err?.response?.status === 401) signOut();
    } finally {
      inFlight.current = false;
      setDeleting(false);
    }
  };

  const sendDeleteCode = () => run(async () => {
    const response = await API.post("/parent/send-delete-otp");
    if (!response.data?.challengeId) throw new Error("Verification could not be started.");
    setDeleteChallenge(response.data.challengeId);
    setDeleteCode("");
    const now = Date.now();
    setDeleteNow(now);
    setDeleteExpiresAt(now + (response.data.expiresIn || 300) * 1000);
  }, "Could not send your verification code. Please try again.");

  const handleDeleteAccount = async () => {
    const action = accountDeleteAction({
      aws: AWS_ACCOUNT_ACTIONS, challenge: deleteChallenge, code: deleteCode, expiresAt: deleteExpiresAt,
    });
    if (action === "request-code") { await sendDeleteCode(); return; }
    if (action === "blocked") return;
    return run(async () => {
      if (action === "verify-delete") {
        await API.delete("/parent/me", {data: {confirm:true, otp:deleteCode, challengeId:deleteChallenge}});
      } else {
        await API.delete(`/parent/${parentId.current}`);
      }
      signOut();
      onClose();
    }, "Your account could not be closed. Please try again or contact support.");
  };

  return <DeleteDialog deleting={deleting} onCancel={closeDeleteModal} onConfirm={handleDeleteAccount}
    aws={AWS_ACCOUNT_ACTIONS} challenge={deleteChallenge} code={deleteCode} onCode={setDeleteCode}
    seconds={deleteSeconds} error={actionError} onResend={sendDeleteCode} />;
}

function DeleteDialog({ deleting, onCancel, onConfirm, aws, challenge, code, onCode, seconds, error, onResend }) {
  const dialogRef = useRef(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => { if (dialog.open) dialog.close(); };
  }, []);

  useEffect(() => {
    function handleBack(event) {
      event.preventDefault();
      event.detail?.handle?.();
      event.stopImmediatePropagation();
      if (!deleting) onCancel();
    }
    window.addEventListener("asan:android-back", handleBack, true);
    return () => window.removeEventListener("asan:android-back", handleBack, true);
  }, [deleting, onCancel]);

  return (
    <dialog className="parent-privacy-dialog" ref={dialogRef} aria-labelledby="privacy-delete-title" aria-describedby="privacy-delete-description"
      onCancel={(event) => { event.preventDefault(); if (!deleting) onCancel(); }}>
      <div className="parent-privacy-dialog__header">
        <span className="parent-privacy__tile"><AlertTriangle size={21} aria-hidden="true" /></span>
        <h2 id="privacy-delete-title">{aws ? "Close account?" : "Delete account?"}</h2>
      </div>
      <div className="parent-privacy-dialog__body">
        <p id="privacy-delete-description">{aws ? "Email verification is required to close your account. Your profile is disabled and personal details are removed. Necessary trip and payment history is retained. Resolve active rides, payments and deposits first." : "This permanently removes your Parent account and related transportation data. It cannot be undone."}</p>
        {!aws && <ul>
          <li>Parent profile information</li>
          <li>Child details</li>
          <li>Trip history</li>
          <li>Notifications and related records</li>
        </ul>}
        {aws && challenge && <div className="parent-privacy-dialog__verification">
          <label htmlFor="privacy-close-code">Email verification code</label>
          <input id="privacy-close-code" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={event => onCode(event.target.value.replace(/\D/g, "").slice(0,6))} disabled={deleting} aria-describedby="privacy-close-expiry" />
          <p id="privacy-close-expiry" role="status">{seconds > 0 ? `Code expires in ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2,"0")}.` : "Code expired. Request another code."}</p>
          <button type="button" onClick={onResend} disabled={deleting}>Send another code</button>
        </div>}
        {error && <p role="alert" className="parent-privacy__action-error">{error}</p>}
        <div className="parent-privacy-dialog__actions">
          <button type="button" onClick={onCancel} disabled={deleting}>Cancel</button>
          <button type="button" className="parent-privacy-dialog__confirm" onClick={onConfirm} disabled={deleting || (aws && challenge && (!/^\d{6}$/.test(code) || seconds === 0))} aria-busy={deleting}>
            {deleting ? "Please wait..." : aws ? challenge ? "Verify and close account" : "Send verification code" : "Delete account"}
          </button>
        </div>
      </div>
    </dialog>
  );
}
