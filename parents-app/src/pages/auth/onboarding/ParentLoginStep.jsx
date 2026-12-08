import { useRef, useState } from "react";
import { CircleAlert } from "lucide-react";
import BrandLogo from "../../../components/BrandLogo";
import "./ParentLoginStep.css";

export default function ParentLoginStep({
  email = "",
  setEmail,
  onGetOtp,
  onRegister,
  loading = false,
  error = "",
}) {
  const [localError, setLocalError] = useState("");
  const emailRef = useRef(null);
  const message = localError || error;

  function handleSubmit(event) {
    event.preventDefault();
    if (loading) return;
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
          <button type="button" onClick={onRegister} disabled={loading}>Sign up</button>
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
          <button type="submit" className="parent-auth-entry__continue" disabled={loading}>
            {loading ? "Sending code…" : "Send OTP"}
          </button>
        </form>
        <p className="parent-auth-entry__legal">
          Read our <a href="https://privacypolicy.asanrides.com/" target="_blank" rel="noreferrer">Privacy Policy</a>.
        </p>
      </div>
    </main>
  );
}
