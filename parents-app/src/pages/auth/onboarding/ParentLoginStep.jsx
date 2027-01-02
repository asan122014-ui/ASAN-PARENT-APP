import { useRef, useState } from "react";
import { CircleAlert } from "lucide-react";
import BrandLogo from "../../../components/BrandLogo";
import ParentLegalModal from "../../../components/ParentLegalModal";
import { privacyPolicyUrl } from "../../../utils/parentLegalDocuments";
import "./ParentLoginStep.css";

export default function ParentLoginStep({
  email = "",
  setEmail,
  onGetOtp,
  onRegister,
  loading = false,
  error = "",
  accepted = false,
  onAcceptAgreement,
  permissionPending = false,
  agreementError = "",
}) {
  const [showTerms, setShowTerms] = useState(false);
  const [showRefund, setShowRefund] = useState(false);
  const [localError, setLocalError] = useState("");
  const emailRef = useRef(null);
  const message = localError || error;

  function handleSubmit(event) {
    event.preventDefault();
    if (loading || !accepted || permissionPending) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setLocalError(email.trim() ? "Enter a valid email address, like name@example.com." : "Enter your email address to get a sign-in code.");
      return;
    }
    onGetOtp();
  }

  return (
    <main className="parent-auth-entry" aria-labelledby="parent-auth-title">
      <div className="parent-auth-entry__content">
        <BrandLogo className="parent-auth-entry__logo" />
        <header>
          <h1 id="parent-auth-title">Welcome to<br />Asan<span>rides</span></h1>
          <p>Your everyday rides,<br />made simple.</p>
        </header>
        <img
          className="parent-auth-entry__art"
          src="/onboarding/auth-rickshaw.png"
          alt=""
          width={585}
          height={341}
          draggable={false}
        />
        <div className="parent-auth-entry__modes" role="group" aria-label="Account action">
          <button type="button" aria-pressed="true" onClick={() => emailRef.current?.focus()}>Sign in</button>
          <button type="button" onClick={onRegister} disabled={loading || !accepted || permissionPending}>Sign up</button>
        </div>
        <form onSubmit={handleSubmit} noValidate>
          <div className={message ? "parent-auth-entry__field parent-auth-entry__field--error" : "parent-auth-entry__field"}>
            <input

              ref={emailRef}
              type="email"
              aria-label="Email address"
              aria-invalid={Boolean(message)}
              aria-describedby={message ? "parent-auth-error" : undefined}
              autoComplete="email"
              inputMode="email"
              placeholder="Enter email address"
              value={email}
              disabled={loading}
              onChange={(event) => {
                setEmail(event.target.value.trimStart());
                setLocalError("");
              }}
            />
          </div>
          {message && <p className="parent-auth-entry__error" id="parent-auth-error" role="alert"><CircleAlert size={18} aria-hidden="true" /><span>{message}</span></p>}
          <button type="submit" className="parent-auth-entry__continue" disabled={loading || !accepted || permissionPending}>
            {loading ? "Sending code…" : "Send OTP"}
          </button>
        </form>
        <div className="parent-auth-entry__agreement">
          <input type="checkbox" checked={accepted} disabled={accepted || permissionPending} aria-labelledby="parent-auth-agreement-text" onChange={event => onAcceptAgreement(event.target.checked)} />
          <span id="parent-auth-agreement-text">I have read and agree to the <button className="parent-auth-entry__legal-link" type="button" onClick={() => setShowTerms(true)}>Terms &amp; Conditions</button> and <a className="parent-auth-entry__legal-link" href={privacyPolicyUrl} target="_blank" rel="noopener noreferrer">Privacy Policy</a>.</span>
        </div>
        <button type="button" className="parent-auth-entry__legal-link parent-refund-login-link" onClick={() => setShowRefund(true)}>Refund &amp; Cancellation Policy</button>
        {agreementError && <p className="parent-auth-entry__error" role="alert">{agreementError}</p>}
        {permissionPending && <p className="parent-auth-entry__permission-note" role="status">Please respond to the optional Android permission prompts.</p>}
        {showTerms && <ParentLegalModal requireAgreement={false} onClose={() => setShowTerms(false)} />}
        {showRefund && <ParentLegalModal initialDocument="refund" requireAgreement={false} onClose={() => setShowRefund(false)} />}
      </div>
    </main>
  );
}
