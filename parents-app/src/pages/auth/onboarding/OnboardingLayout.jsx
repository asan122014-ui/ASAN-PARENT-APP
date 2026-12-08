import { ArrowLeft } from "lucide-react";
import BrandLogo from "../../../components/BrandLogo";

function OnboardingLayout({
  children,
  title = "",
  subtitle = "",
  eyebrow = "ASANRIDES PARENT",
  showBack = false,
  onBack,
  showBrand = true,
  compactBrand = false,
  className = "",
}) {
  const handleBack = () => {
    if (typeof onBack === "function") onBack();
    else window.history.back();
  };

  return (
    <main className={"parent-secondary " + className}>
      <div className="parent-shell">
        {(showBack || showBrand) && (
          <div className="flex min-h-11 items-center gap-3">
            {showBack && <button type="button" onClick={handleBack} aria-label="Go back" className="parent-back"><ArrowLeft size={20} aria-hidden="true" /></button>}
            {showBrand && <BrandLogo className="mx-auto w-[min(50vw,182px)] object-contain" />}
            {showBack && showBrand && <span aria-hidden="true" className="w-11 shrink-0" />}
          </div>
        )}
        {(title || subtitle || eyebrow) && (
          <header className={compactBrand ? "mt-4" : "mt-6"}>
            {eyebrow && <p className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[#6b5418]">{eyebrow}</p>}
            {title && <h1 className="parent-page-heading">{title}</h1>}
            {subtitle && <p className="parent-reading mt-2">{subtitle}</p>}
          </header>
        )}
        <section className="parent-card mt-5 p-[clamp(14px,4vw,20px)]">
          {children}
        </section>
      </div>
    </main>
  );
}

export default OnboardingLayout;
