import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, ArrowLeft, CheckCircle2, ChevronRight, Download, Eye, LoaderCircle, Lock, MapPin, ShieldCheck, Trash2, UserCheck } from "lucide-react";
import { API, clearAccessToken } from "../../api/api";
import "./ParentPrivacy.css";

const PRIVACY_SETTINGS = [
  {
    id: "location", icon: MapPin, title: "Location access",
    summary: "How location is used for rides",
    details: "We use location to show ride progress. When you confirm a new child pickup or drop-off pin, Google Maps may resolve its address.",
  },
  {
    id: "protection", icon: ShieldCheck, title: "Data protection",
    summary: "Who can access your account data",
    details: "You need to sign in to access private app pages. Protected actions are limited to your own account.",
  },
  {
    id: "security", icon: Lock, title: "Account security",
    summary: "Sign-in and account ownership checks",
    details: "The app checks that you’re signed in to the right account before you access your profile, view notifications, download data or delete your account.",
  },
  {
    id: "verification", icon: UserCheck, title: "Identity verification",
    summary: "How your phone number is verified",
    details: "ASAN uses Phone.Email to verify your phone number when setting up your Parent account.",
  },
  {
    id: "visibility", icon: Eye, title: "Data visibility",
    summary: "What stays private in the app",
    details: "Your profile, child details, rides and notifications aren’t public. These details are only available to people who are allowed to access them.",
  },
];

const SECURITY_TIPS = [
  "Never share an OTP or phone verification code.",
  "Sign out when you use the app on a shared device.",
  "Keep your registered phone number and email up to date.",
];

/* =========================================================
   PRIVACY
========================================================= */

function Privacy({
  openDeleteOnEntry = false,
  onDeleteShortcutHandled,
  setTab,
  setPreviousTab,
}) {
  const navigate =
    useNavigate();

  /* =======================================================
     STATE
  ======================================================= */

  const [
    showDeleteModal,
    setShowDeleteModal,
  ] = useState(openDeleteOnEntry);
  const [fromProfile] = useState(openDeleteOnEntry);
  useEffect(() => {
    if (openDeleteOnEntry) onDeleteShortcutHandled?.();
  }, [openDeleteOnEntry, onDeleteShortcutHandled]);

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

  const closeDeleteModal = () => {
    if (deleting) return;
    setShowDeleteModal(false);
    if (fromProfile) goBack();
  };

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
      } finally {
        setDeleting(
          false
        );
      }
    };

  return (
    <main className="parent-privacy">
      <div className="parent-privacy__shell">
        <header className="parent-privacy__header">
          <button className="parent-privacy__back" type="button" onClick={goBack} aria-label="Back to Profile">
            <ArrowLeft size={20} aria-hidden="true" />
          </button>
          <h1>Privacy &amp; security</h1>
          <p>See how ASAN uses your data and manage your account.</p>
        </header>

        <section className="parent-privacy__section" aria-labelledby="privacy-settings-heading">
          <h2 id="privacy-settings-heading">Privacy settings</h2>
          <div className="parent-privacy__card">
            {PRIVACY_SETTINGS.map((item) => (
              <PrivacySetting key={item.id} item={item} expanded={activePrivacy === item.id} onToggle={() => togglePrivacy(item.id)} />
            ))}
          </div>
        </section>

        <section className="parent-privacy__section" aria-labelledby="privacy-tips-heading">
          <h2 id="privacy-tips-heading">Security tips</h2>
          <ul className="parent-privacy__card parent-privacy__tips">
            {SECURITY_TIPS.map((tip) => (
              <li key={tip}><CheckCircle2 size={17} aria-hidden="true" /><span>{tip}</span></li>
            ))}
          </ul>
        </section>

        <section className="parent-privacy__section" aria-labelledby="privacy-data-heading">
          <h2 id="privacy-data-heading">Data &amp; account</h2>
          <div className="parent-privacy__card">
            <button className="parent-privacy__row" type="button" disabled={downloading || deleting} aria-busy={downloading} onClick={handleDownloadData}>
              <span className="parent-privacy__tile">
                {downloading ? <LoaderCircle size={19} className="parent-privacy__spinner" aria-hidden="true" /> : <Download size={19} aria-hidden="true" />}
              </span>
              <span className="parent-privacy__row-copy">
                <strong>{downloading ? "Preparing your download…" : "Download my data"}</strong>
                <span>Get a copy of your profile, ride and notification data.</span>
              </span>
              <ChevronRight className="parent-privacy__chevron" size={17} aria-hidden="true" />
            </button>
            <button className="parent-privacy__row parent-privacy__row--danger" type="button" disabled={downloading || deleting} onClick={() => setShowDeleteModal(true)}>
              <span className="parent-privacy__tile"><Trash2 size={19} aria-hidden="true" /></span>
              <span className="parent-privacy__row-copy">
                <strong>Delete account</strong>
                <span>Permanently remove your Parent account and related data.</span>
              </span>
              <ChevronRight className="parent-privacy__chevron" size={17} aria-hidden="true" />
            </button>
          </div>
        </section>
      </div>

      {showDeleteModal && <DeleteDialog deleting={deleting} onCancel={closeDeleteModal} onConfirm={handleDeleteAccount} />}
    </main>
  );
}

function PrivacySetting({ item, expanded, onToggle }) {
  const Icon = item.icon;
  const detailId = "privacy-setting-" + item.id;
  return (
    <div className="parent-privacy__setting">
      <button type="button" className="parent-privacy__row" aria-expanded={expanded} aria-controls={detailId} onClick={onToggle}>
        <span className="parent-privacy__tile"><Icon size={19} aria-hidden="true" /></span>
        <span className="parent-privacy__row-copy"><strong>{item.title}</strong><span>{item.summary}</span></span>
        <ChevronRight className="parent-privacy__chevron" size={17} aria-hidden="true" />
      </button>
      <p id={detailId} className="parent-privacy__details" hidden={!expanded}>{item.details}</p>
    </div>
  );
}

function DeleteDialog({ deleting, onCancel, onConfirm }) {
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
        <h2 id="privacy-delete-title">Delete account?</h2>
      </div>
      <div className="parent-privacy-dialog__body">
        <p id="privacy-delete-description">This permanently removes your Parent account and related transportation data. It can’t be undone.</p>
        <ul>
          <li>Parent profile information</li>
          <li>Child details</li>
          <li>Trip history</li>
          <li>Notifications and related records</li>
        </ul>
        <div className="parent-privacy-dialog__actions">
          <button type="button" onClick={onCancel} disabled={deleting}>Cancel</button>
          <button type="button" className="parent-privacy-dialog__confirm" onClick={onConfirm} disabled={deleting} aria-busy={deleting}>
            {deleting ? "Deleting…" : "Delete account"}
          </button>
        </div>
      </div>
    </dialog>
  );
}

export default Privacy;
