import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import BrandLogo from "./BrandLogo";
import ParentLegalModal from "./ParentLegalModal";
import OnboardingPermissions from "./OnboardingPermissions";
import { Capacitor } from "@capacitor/core";
import "./Onboarding.css";

const slides = [
  { id: "rides", title: ["Safe & reliable", "monthly rides"], line: "for your child." },
  { id: "tracking", preview: "/onboarding/tracking-preview.svg", title: ["Follow their ride", "in real time"], line: "from pickup to school." },
  { id: "booking", title: ["Book school rides", "by the month"], line: "all in one place." },
  { id: "updates", preview: "/onboarding/updates-preview.svg", title: ["Pickup and", "drop-off updates"], line: "right on your phone." },
];

export default function Onboarding({ onComplete }) {
  const railRef = useRef(null);
  const dotsRef = useRef(null);
  const [current, setCurrent] = useState(0);
  const [showLegal, setShowLegal] = useState(false);
  const [showPermissions, setShowPermissions] = useState(false);
  function afterAgreement() {
    if (Capacitor.getPlatform() === "android") {
      setShowLegal(false);
      setShowPermissions(true);
    } else onComplete();
  }
  const last = slides.length - 1;
  const clamp = (index) => Math.max(0, Math.min(index, last));

  function goTo(index) {
    const rail = railRef.current;
    if (!rail) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    rail.scrollTo({ left: clamp(index) * rail.clientWidth, behavior: reduceMotion ? "auto" : "smooth" });
  }

  function syncSlide({ currentTarget: rail }) {
    if (!rail.clientWidth) return;
    const progress = clamp(rail.scrollLeft / rail.clientWidth);
    const fraction = progress - Math.floor(progress);
    const indicator = dotsRef.current;
    indicator?.style.setProperty("--intro-dot-progress", progress.toFixed(5));
    indicator?.style.setProperty("--intro-dot-stretch", (1 + Math.sin(Math.PI * fraction) * 0.35).toFixed(4));
    setCurrent(Math.round(progress));
  }

  useEffect(() => {
    const onBack = event => {
      if (showLegal || showPermissions || current === 0) return;
      event.preventDefault();
      event.detail?.handle?.();
      event.stopImmediatePropagation();
      goTo(current - 1);
    };
    window.addEventListener("asan:android-back", onBack, true);
    return () => window.removeEventListener("asan:android-back", onBack, true);
  }, [current, showLegal, showPermissions]);

  function handleKeys(event) {
    const actions = { ArrowRight: current + 1, ArrowLeft: current - 1, Home: 0, End: last };
    if (!Object.hasOwn(actions, event.key)) return;
    event.preventDefault();
    goTo(actions[event.key]);
  }

  if (showPermissions) {
    return createPortal(
      <main className="parent-intro" aria-label="ASAN Rides permission review">
        <OnboardingPermissions onComplete={onComplete} />
      </main>,
      document.getElementById("root")
    );
  }

  return createPortal(
    <main className="parent-intro" aria-label="ASAN Rides introduction">
      <div
        className="parent-intro__rail"
        ref={railRef}
        onScroll={syncSlide}
        onKeyDown={handleKeys}
        tabIndex={0}
        aria-label="Onboarding slides. Swipe or use the left and right arrow keys."
      >
        {slides.map((slide, index) => (
          <section
            key={slide.id}
            className="parent-intro__slide"
            aria-label={`Slide ${index + 1} of ${slides.length}`}
            aria-hidden={current !== index}
          >
            <BrandLogo className="parent-intro__logo" />
            <img
              className="parent-intro__art"
              src={slide.preview ?? `/onboarding/${slide.id}-editorial.webp`}
              alt=""
              width={600}
              height={400}
              decoding="async"
              draggable={false}
            />
            <div className="parent-intro__copy">
              <h1>{slide.title[0]}<br />{slide.title[1]}</h1>
              <p>{slide.line}</p>
            </div>
          </section>
        ))}
      </div>

      <nav ref={dotsRef} className="parent-intro__dots" aria-label="Introduction slide selection">
        <span className="parent-intro__dot-thumb" aria-hidden="true" />
        {slides.map((slide, index) => (
          <button
            key={slide.id}
            className="parent-intro__dot"
            type="button"
            aria-label={`Slide ${index + 1}: ${slide.title.join(" ")}`}
            aria-current={current === index ? "step" : undefined}
            onClick={() => goTo(index)}
          ><span /></button>
        ))}
      </nav>

      <footer className="parent-intro__action">
        {current === last && (
          <button type="button" className="parent-intro__start" onClick={() => setShowLegal(true)}>Get started</button>
        )}
      </footer>
      {showLegal && <ParentLegalModal requireAgreement onClose={() => setShowLegal(false)} onAgree={afterAgreement} />}
    </main>,
    document.getElementById("root")
  );
}
