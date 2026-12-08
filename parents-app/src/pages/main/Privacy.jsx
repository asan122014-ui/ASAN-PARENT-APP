import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  useNavigate,
} from "react-router-dom";

import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Download,
  Eye,
  Info,
  Lock,
  MapPin,
  ShieldCheck,
  Trash2,
  UserCheck,
} from "lucide-react";

import BrandLogo from "../../components/BrandLogo";
import "./ParentPrivacy.css";

import {
  API,
  clearAccessToken,
} from "../../api/api";

/* =========================================================
   PRIVACY
========================================================= */

const privacyItems = [
  { id: "location", icon: MapPin, title: "Location Access", description: "Live trip tracking and route progress",
    details: "Location data is used during transportation features to display vehicle movement, route information and trip progress." },
  { id: "protection", icon: ShieldCheck, title: "Data Protection", description: "Who can access Parent account data",
    details: "Sensitive Parent routes require authenticated access, and protected operations are restricted to the authenticated account." },
  { id: "security", icon: Lock, title: "Account Security", description: "Sign-in and account ownership checks",
    details: "Profile, notifications, data download and account deletion use authenticated Parent access and ownership verification." },
  { id: "verification", icon: UserCheck, title: "Identity Verification", description: "How your phone number is verified",
    details: "Your phone number is verified through Phone.Email before ASAN issues a Parent authentication session." },
  { id: "visibility", icon: Eye, title: "Data Visibility", description: "Who can see profile and ride information",
    details: "Parent profile, children, ride and notification information are intended for authenticated application access rather than public visibility." },
];

const securityTips = [
  "Never share your OTP or phone verification code.",
  "Sign out after using the app on a shared device.",
  "Keep your registered phone number and email up to date.",
];

function Privacy({
  setTab,
  setPreviousTab,
}) {
  const [downloadError, setDownloadError] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const navigate =
    useNavigate();

  /* =======================================================
     STATE
  ======================================================= */

  const [
    showDeleteModal,
    setShowDeleteModal,
  ] =
    useState(false);

  const [
    downloading,
    setDownloading,
  ] =
    useState(false);

  const [
    deleting,
    setDeleting,
  ] =
    useState(false);

  const [
    activePrivacy,
    setActivePrivacy,
  ] =
    useState(null);

  /* =======================================================
     GET STORED PARENT
  ======================================================= */

  const getParent =
    () => {
      try {
        return JSON.parse(
          localStorage.getItem(
            "parent"
          )
        );
      } catch {
        return null;
      }
    };

  /* =======================================================
     BACK / CLOSE
  ======================================================= */

  const goBack =
    () => {
      if (
        setPreviousTab
      ) {
        setPreviousTab(
          "profile"
        );
      }

      setTab?.(
        "profile"
      );
    };

  /* =======================================================
     PRIVACY ITEM
  ======================================================= */

  const togglePrivacy =
    (
      key
    ) => {
      setActivePrivacy(
        (
          current
        ) =>
          current ===
          key
            ? null
            : key
      );
    };

  /* =======================================================
     CLEAR PARENT SESSION
  ======================================================= */

  const clearParentSession =
    () => {
      clearAccessToken();

      localStorage.removeItem(
        "parent"
      );

      localStorage.removeItem(
        "parentId"
      );

      localStorage.removeItem(
        "driverId"
      );

      localStorage.removeItem(
        "push_token"
      );

      localStorage.removeItem(
        "activeTab"
      );

      localStorage.removeItem(
        "dashboardTrips"
      );

      sessionStorage.removeItem(
        "phoneEmailUserJsonUrl"
      );

      sessionStorage.removeItem(
        "verifiedParentPhone"
      );
    };

  /* =======================================================
     DOWNLOAD DATA
  ======================================================= */

  const handleDownloadData =
    async () => {
      try {
        setDownloadError("");
        setDownloading(
          true
        );

        const parent =
          getParent();

        const accessToken =
          localStorage.getItem(
            "accessToken"
          );

        if (
          !accessToken
        ) {
          clearParentSession();

          navigate(
            "/",
            {
              replace:
                true,
            }
          );

          return;
        }

        if (
          !parent?._id
        ) {
          setDownloadError("Account details are unavailable. Try signing in again.");
          return;
        }

        const res =
          await API.get(
            `/parent/download-data/${parent._id}`
          );

        const data =
          res.data?.data;

        if (
          !data
        ) {
          throw new Error(
            "No account data returned"
          );
        }

        /* =================================================
           CREATE JSON FILE
        ================================================= */

        const blob =
          new Blob(
            [
              JSON.stringify(
                data,
                null,
                2
              ),
            ],
            {
              type:
                "application/json",
            }
          );

        const url =
          window.URL.createObjectURL(
            blob
          );

        const anchor =
          document.createElement(
            "a"
          );

        const safeName =
          String(
            parent.name ||
              "Parent"
          )
            .trim()
            .replace(
              /[^a-z0-9_-]+/gi,
              "_"
            );

        anchor.href =
          url;

        anchor.download =
          `ASAN_Data_${safeName}.json`;

        document.body.appendChild(
          anchor
        );

        anchor.click();

        anchor.remove();

        window.URL.revokeObjectURL(
          url
        );
      } catch (
        err
      ) {
        console.error(
          "Download data error:",

          err?.response
            ?.data ||
            err
        );

        if (
          err?.response
            ?.status ===
          401
        ) {
          clearParentSession();

          navigate(
            "/",
            {
              replace:
                true,
            }
          );

          return;
        }
        setDownloadError("Couldn’t download your data. Please try again.");
      } finally {
        setDownloading(
          false
        );
      }
    };

  /* =======================================================
     DELETE ACCOUNT
  ======================================================= */

  const handleDeleteAccount =
    async () => {
      try {
        setDeleteError("");
        setDeleting(
          true
        );

        const parent =
          getParent();

        const accessToken =
          localStorage.getItem(
            "accessToken"
          );

        if (
          !accessToken
        ) {
          clearParentSession();

          navigate(
            "/",
            {
              replace:
                true,
            }
          );

          return;
        }

        if (
          !parent?._id
        ) {
          setDeleteError("Account details are unavailable. Try signing in again.");
          return;
        }

        await API.delete(
          `/parent/${parent._id}`
        );

        clearParentSession();

        setShowDeleteModal(
          false
        );

        window.dispatchEvent(
          new CustomEvent(
            "asan:parent-logged-out"
          )
        );

        navigate(
          "/",
          {
            replace:
              true,
          }
        );
      } catch (
        err
      ) {
        console.error(
          "Delete account error:",

          err?.response
            ?.data ||
            err
        );

        if (
          err?.response
            ?.status ===
          401
        ) {
          clearParentSession();

          navigate(
            "/",
            {
              replace:
                true,
            }
          );

          return;
        }
        setDeleteError("Couldn’t confirm account deletion. Please try again.");
      } finally {
        setDeleting(
          false
        );
      }
    };

  /* =======================================================
     UI
  ======================================================= */

  return (
    <div className="parent-privacy">
      <div className="parent-privacy__shell app-screen-width">
        <header className="parent-privacy__header">
          <div className="parent-privacy__top">
            <button type="button" className="parent-privacy__back" onClick={goBack} aria-label="Back to Profile">
              <ArrowLeft size={19} aria-hidden="true" />
            </button>
            <BrandLogo className="parent-privacy__logo" />
          </div>
          <h1>Privacy &amp; Security</h1>
          <p>See how the app uses your information and manage your account data.</p>
        </header>

        <main>
          <section className="parent-privacy__section" aria-labelledby="privacy-details-title">
            <h2 id="privacy-details-title">Privacy details</h2>
            <div className="parent-privacy__card">
              {privacyItems.map(({ id, icon: Icon, title, description, details }) => (
                <div key={id} className="parent-privacy__accordion">
                  <button type="button" className="parent-privacy__row" aria-expanded={activePrivacy === id}
                    aria-controls={`privacy-details-${id}`} onClick={() => togglePrivacy(id)}>
                    <RowContents icon={Icon} title={title} description={description} />
                  </button>
                  <div id={`privacy-details-${id}`} hidden={activePrivacy !== id} className="parent-privacy__details">
                    <p><Info size={15} aria-hidden="true" /><span>{details}</span></p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="parent-privacy__section" aria-labelledby="privacy-tips-title">
            <h2 id="privacy-tips-title">Security tips</h2>
            <ul className="parent-privacy__card parent-privacy__tips">
              {securityTips.map((tip) => (
                <li key={tip}><CheckCircle2 size={17} aria-hidden="true" /><span>{tip}</span></li>
              ))}
            </ul>
          </section>

          <section className="parent-privacy__section" aria-labelledby="privacy-account-title">
            <h2 id="privacy-account-title">Data &amp; account</h2>
            <div className="parent-privacy__card">
              <button type="button" className="parent-privacy__row" disabled={downloading || deleting} onClick={handleDownloadData}>
                <RowContents icon={Download} title={downloading ? "Preparing your download…" : "Download My Data"}
                  description="Get a copy of your profile, children, trips and notifications." />
              </button>
              {downloadError && <p className="parent-privacy__action-error" role="alert">{downloadError}</p>}
              <button type="button" className="parent-privacy__row parent-privacy__row--danger" disabled={downloading || deleting}
                onClick={() => { setDeleteError(""); setShowDeleteModal(true); }}>
                <RowContents icon={Trash2} title="Delete Account" description="Permanently remove your account and related data." />
              </button>
            </div>
          </section>
        </main>
      </div>

      {showDeleteModal && (
        <DeleteDialog deleting={deleting} error={deleteError} onConfirm={handleDeleteAccount}
          onCancel={() => setShowDeleteModal(false)} />
      )}
    </div>
  );
}

function RowContents({ icon: Icon, title, description }) {
  return (
    <>
      <span className="parent-privacy__icon" aria-hidden="true"><Icon size={18} /></span>
      <span className="parent-privacy__row-copy"><strong>{title}</strong><small>{description}</small></span>
      <ChevronRight size={17} className="parent-privacy__arrow" aria-hidden="true" />
    </>
  );
}

function DeleteDialog({ deleting, error, onConfirm, onCancel }) {
  const dialogRef = useRef(null);
  const cancelRef = useRef(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    cancelRef.current?.focus();
    return () => { if (dialog.open) dialog.close(); };
  }, []);

  return (
    <dialog ref={dialogRef} className="parent-privacy__dialog" aria-labelledby="privacy-delete-title"
      aria-describedby="privacy-delete-warning"
      onCancel={(event) => { event.preventDefault(); if (!deleting) onCancel(); }}>
      <span className="parent-privacy__dialog-icon" aria-hidden="true"><AlertTriangle size={22} /></span>
      <h2 id="privacy-delete-title">Delete your account?</h2>
      <p id="privacy-delete-warning">This permanently removes your Parent account and related data. It can’t be undone.</p>
      <ul>
        <li>Parent profile information</li>
        <li>Children’s details</li>
        <li>Trip history</li>
        <li>Notifications and related records</li>
      </ul>
      {error && <p className="parent-privacy__action-error" role="alert">{error}</p>}
      <div className="parent-privacy__dialog-actions">
        <button ref={cancelRef} type="button" disabled={deleting} onClick={onCancel}>Cancel</button>
        <button className="parent-privacy__confirm-delete" type="button" disabled={deleting} onClick={onConfirm}>
          {deleting ? "Deleting…" : "Delete account"}
        </button>
      </div>
    </dialog>
  );
}

export default Privacy;
