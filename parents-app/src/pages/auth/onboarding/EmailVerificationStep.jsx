import { useEffect, useRef, useState } from "react";
import { AlertCircle, ArrowLeft, Clock3, Loader2 } from "lucide-react";
import BrandLogo from "../../../components/BrandLogo";
import "./EmailVerificationStep.css";

const CODE_LENGTH = 6;
const RESEND_SECONDS = 60;

function maskEmail(email) {
  const normalized = String(email).trim().toLowerCase();
  const [name, domain] = normalized.split("@");
  if (!name || !domain) return normalized;
  return (name.length < 3 ? name[0] + "***" : name.slice(0, 2) + "***" + name.at(-1)) + "@" + domain;
}

function OtpArtwork() {
  return (
    <svg className="parent-otp__art" viewBox="0 0 340 250" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="parent-otp-halo" x2="0" y2="1" gradientUnits="objectBoundingBox">
          <stop stopColor="#fff3b8" /><stop offset="1" stopColor="#fff9e7" />
        </linearGradient>
        <linearGradient id="parent-otp-phone" x2="0" y2="1" gradientUnits="objectBoundingBox">
          <stop stopColor="#fffdf1" /><stop offset="1" stopColor="#ffe68c" />
        </linearGradient>
      </defs>
      <path fill="url(#parent-otp-halo)" d="M32 208v-21a138 138 0 0 1 276 0v21Z" />
      <g fill="#ffdf75" opacity=".68">
        <path d="M14 209v-49a10 10 0 0 1 10-10h24v59Zm41 0v-85h40v85Zm191 0v-76l37-8v84Zm42 0v-48h20a17 17 0 0 1 17 17v31Z" />
        <path fill="#fff5cd" d="M25 162h7v9h-7Zm12 0h7v9h-7Zm29-26h7v11h-7Zm13 0h7v11h-7Zm-13 19h7v11h-7Zm13 0h7v11h-7Zm177-10h7v10h-7Zm12 0h7v10h-7Zm-12 16h7v10h-7Zm12 0h7v10h-7Zm29 12h7v9h-7Zm13 0h7v9h-7Z" />
      </g>
      <ellipse cx="169" cy="228" rx="100" ry="11" fill="#f2ead5" />
      <rect x="108" y="25" width="128" height="199" rx="19" fill="url(#parent-otp-phone)" stroke="#1b1b1b" strokeWidth="6" />
      <path fill="#1b1b1b" d="M144 27h56v5a7 7 0 0 1-7 7h-42a7 7 0 0 1-7-7Z" />
      <path fill="none" stroke="#ffbd00" strokeWidth="6" d="M159 84v-7a13 13 0 0 1 26 0v7" />
      <rect x="150" y="81" width="44" height="34" rx="7" fill="#ffc500" />
      <path fill="#fff" d="M176 94a4 4 0 1 0-7 2.6l-1 7h7l-1-7a4 4 0 0 0 2-2.6Z" />
      <rect x="123" y="125" width="98" height="28" rx="14" fill="#fffdf7" />
      <g fill="#252525">
        {[139, 152, 165, 178, 191, 204].map((x) => <circle key={x} cx={x} cy="139" r="3" />)}
      </g>
      <path d="M232 16l7-12m6 24 13-9m-9 22h16" fill="none" stroke="#ffc500" strokeWidth="5" strokeLinecap="round" />
      <path d="M229 151c13 6 26 10 38 13 0 36-10 54-38 66-28-12-38-30-38-66 12-3 25-7 38-13Z" fill="#ffca09" stroke="#fff" strokeWidth="4" />
      <path d="m215 189 10 10 18-20" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function EmailVerificationStep({
  reviewAccess = false, email = "", onVerify, onResend, onBack, loading = false, error = "",
}) {
  const [otp, setOtp] = useState("");
  const [cursor, setCursor] = useState(0);
  const [localError, setLocalError] = useState("");
  const [resendLoading, setResendLoading] = useState(false);
  const [resendDeadline, setResendDeadline] = useState(() => Date.now() + RESEND_SECONDS * 1000);
  const [seconds, setSeconds] = useState(RESEND_SECONDS);
  const codeRef = useRef(null);
  const busy = loading || resendLoading;
  const message = localError || error;

  useEffect(() => {
    if (reviewAccess) return;
    const update = () => setSeconds(Math.max(0, Math.ceil((resendDeadline - Date.now()) / 1000)));
    const timer = window.setInterval(update, 250);
    return () => window.clearInterval(timer);
  }, [resendDeadline, reviewAccess]);

  function changeCode(event) {
    const { value, selectionStart } = event.currentTarget;
    const digits = value.replace(/\D/g, "").slice(0, CODE_LENGTH);
    setOtp(digits);
    setCursor(Math.min(value.slice(0, selectionStart ?? value.length).replace(/\D/g, "").length, CODE_LENGTH - 1));
    setLocalError("");
  }

  async function verify(event) {
    event.preventDefault();
    if (busy) return;
    if (!/^\d{6}$/.test(otp)) {
      setLocalError("Enter all 6 digits before verifying.");
      codeRef.current?.focus();
      return;
    }
    setLocalError("");
    try {
      if (typeof onVerify !== "function") throw new Error("OTP verification is unavailable.");
      await onVerify(otp);
    } catch (err) {
      setLocalError(err?.message || "We couldn’t verify the code. Try again.");
    }
  }

  async function resend() {
    if (reviewAccess || busy || seconds > 0) return;
    setLocalError("");
    setResendLoading(true);
    try {
      if (typeof onResend !== "function") throw new Error("OTP resend is unavailable.");
      await onResend();
      setOtp("");
      setCursor(0);
      setSeconds(RESEND_SECONDS);
      setResendDeadline(Date.now() + RESEND_SECONDS * 1000);
    } catch (err) {
      setLocalError(err?.response?.data?.message || err?.message || "We couldn’t resend the code. Try again.");
    } finally {
      setResendLoading(false);
    }
  }

  const time = String(Math.floor(seconds / 60)).padStart(2, "0") + ":" + String(seconds % 60).padStart(2, "0");

  return (
    <main className="parent-otp" aria-labelledby="parent-otp-title">
      <div className="parent-otp__body">
        <header className="parent-otp__header">
          <button className="parent-otp__back" type="button" aria-label="Back" disabled={busy} onClick={onBack}>
            <ArrowLeft size={23} aria-hidden="true" />
          </button>
          <BrandLogo className="parent-otp__logo" />
        </header>
        <OtpArtwork />
        <div className="parent-otp__intro">
          <h1 id="parent-otp-title">{reviewAccess ? "Review access" : "Verify OTP"}</h1>
          <p id="parent-otp-destination">
            {reviewAccess ? "Enter the 6-digit review code for" : "Enter the 6-digit code sent to"}
            <strong>{maskEmail(email)}</strong>
          </p>
        </div>
        <form className="parent-otp__form" onSubmit={verify} noValidate>
          <div className="parent-otp__code" data-invalid={Boolean(message)}>
            <div className="parent-otp__cells" aria-hidden="true">
              {Array.from({ length: CODE_LENGTH }, (_, index) => (
                <span key={index} data-active={index === cursor}>{otp[index] || ""}</span>
              ))}
            </div>
            <input
              ref={codeRef}
              className="parent-otp__input"
              type="text"
              name="otp"
              value={otp}
              inputMode="numeric"
              autoComplete="one-time-code"
              autoCapitalize="off"
              spellCheck={false}
              aria-label="6-digit verification code"
              aria-invalid={Boolean(message)}
              aria-describedby={message ? "parent-otp-destination parent-otp-error" : "parent-otp-destination"}
              disabled={busy}
              onChange={changeCode}
              onSelect={(event) => setCursor(Math.min(event.currentTarget.selectionStart ?? otp.length, CODE_LENGTH - 1))}
            />
          </div>
          {message && <p id="parent-otp-error" className="parent-otp__error" role="alert"><AlertCircle size={17} aria-hidden="true" />{message}</p>}
          {!reviewAccess && (
            <div className="parent-otp__resend">
              <Clock3 size={19} aria-hidden="true" />
              {seconds > 0 ? <span>Resend OTP in <strong>{time}</strong></span> :
                <button type="button" onClick={resend} disabled={busy}>{resendLoading ? "Sending…" : "Resend OTP"}</button>}
            </div>
          )}
          <button className="parent-otp__edit" type="button" disabled={busy} onClick={onBack}>Change email address</button>
          <button className="parent-otp__verify" type="submit" disabled={busy}>
            {loading && <Loader2 size={19} className="parent-otp__spinner" aria-hidden="true" />}
            {loading ? "Verifying…" : reviewAccess ? "Verify code" : "Verify OTP"}
          </button>
        </form>
      </div>
    </main>
  );
}
