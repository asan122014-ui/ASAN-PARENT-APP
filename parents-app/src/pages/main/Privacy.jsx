import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, CheckCircle2, ChevronRight, Download, Eye, FileText, LoaderCircle, Lock, MapPin, ShieldCheck, Trash2, UserCheck } from "lucide-react";
import { API, clearAccessToken } from "../../api/api";
import ParentLegalModal from "../../components/ParentLegalModal";
import ParentAccountDeleteDialog from "../../components/ParentAccountDeleteDialog";
import "./ParentPrivacy.css";
import { collectAccountExport } from "../../utils/accountExport.js";
import { saveAccountExportFile } from "../../utils/saveInvoiceFile.js";
const AWS_ACCOUNT_ACTIONS = import.meta.env.VITE_AWS_ACCOUNT_ACTIONS === "true";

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
    summary: AWS_ACCOUNT_ACTIONS ? "How your sign-in is verified" : "How your phone number is verified",
    details: AWS_ACCOUNT_ACTIONS ? "Email verification codes protect sign-in. Your phone number is stored as contact information." : "ASAN uses Phone.Email to verify your phone number when setting up your Parent account.",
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
  ] = useState(false);
  const [actionError, setActionError] = useState("");
  const [downloadStatus, setDownloadStatus] = useState("");
  const [legalDocument, setLegalDocument] = useState(null);

  const [
    downloading,
    setDownloading,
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

        setActionError("");
        setDownloadStatus("");
        const data = await collectAccountExport({
          parentId: String(parent._id),
          fetchPage: async (params) => (await API.get(`/parent/download-data/${parent._id}`, {params})).data,
        });

        // Never save a completed export if the active account changed while loading pages.
        if (String(getParent()?._id || "") !== String(parent._id) || !localStorage.getItem("accessToken")) {
          throw new Error("Your account changed. No data was saved.");
        }
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
        const fileName = `ASAN_Data_${new Date().toISOString().slice(0, 10)}.json`;
        const result = await saveAccountExportFile({ blob, fileName });
        if (result?.cancelled) setDownloadStatus("Download cancelled. No file was saved.");
        else if (result?.browserDownload) setDownloadStatus("Your download was started. Check your browser downloads.");
        else if (result?.saved) setDownloadStatus("Your data file was saved to the folder you selected.");
        else throw new Error("Could not save your account data. Please try again.");
      } catch (
        err
      ) {
        setActionError(err?.response?.data?.message || err.message || "Could not prepare your account download. Please try again.");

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

        <section className="parent-privacy__section" aria-labelledby="privacy-legal-heading">
          <h2 id="privacy-legal-heading">Legal documents</h2>
          <div className="parent-privacy__card">
            <button type="button" className="parent-privacy__row" onClick={() => setLegalDocument("terms")}>
              <span className="parent-privacy__tile"><FileText size={19} aria-hidden="true" /></span>
              <span className="parent-privacy__row-copy"><strong>Terms &amp; Conditions</strong><span>Read the terms for using ASAN Rides.</span></span>
              <ChevronRight className="parent-privacy__chevron" size={17} aria-hidden="true" />
            </button>
            <button type="button" className="parent-privacy__row" onClick={() => setLegalDocument("refund")}>
              <span className="parent-privacy__tile"><FileText size={19} aria-hidden="true" /></span>
              <span className="parent-privacy__row-copy"><strong>Refund &amp; Cancellation Policy</strong><span>Review eligibility, timelines and how to request a refund.</span></span>
              <ChevronRight className="parent-privacy__chevron" size={17} aria-hidden="true" />
            </button>
            <button type="button" className="parent-privacy__row" onClick={() => setLegalDocument("privacy")}>
              <span className="parent-privacy__tile"><ShieldCheck size={19} aria-hidden="true" /></span>
              <span className="parent-privacy__row-copy"><strong>Privacy Policy</strong><span>Read how ASAN Rides handles your information.</span></span>
              <ChevronRight className="parent-privacy__chevron" size={17} aria-hidden="true" />
            </button>
          </div>
        </section>

        {actionError && !showDeleteModal && <p role="alert" className="parent-privacy__action-error">{actionError}</p>}
        {downloadStatus && !showDeleteModal && <p role="status" className="parent-privacy__download-status">{downloadStatus}</p>}
        <section className="parent-privacy__section" aria-labelledby="privacy-data-heading">
          <h2 id="privacy-data-heading">Data &amp; account</h2>
          <div className="parent-privacy__card">
            <button className="parent-privacy__row" type="button" disabled={downloading || showDeleteModal} aria-busy={downloading} onClick={handleDownloadData}>
              <span className="parent-privacy__tile">
                {downloading ? <LoaderCircle size={19} className="parent-privacy__spinner" aria-hidden="true" /> : <Download size={19} aria-hidden="true" />}
              </span>
              <span className="parent-privacy__row-copy">
                <strong>{downloading ? "Preparing your download…" : "Download my data"}</strong>
                <span>Get a copy of your profile, ride and notification data.</span>
              </span>
              <ChevronRight className="parent-privacy__chevron" size={17} aria-hidden="true" />
            </button>
            <button className="parent-privacy__row parent-privacy__row--danger" type="button" disabled={downloading || showDeleteModal} onClick={() => setShowDeleteModal(true)}>
              <span className="parent-privacy__tile"><Trash2 size={19} aria-hidden="true" /></span>
              <span className="parent-privacy__row-copy">
                <strong>Delete account</strong>
                <span>Close your account after email verification. Required history is retained.</span>
              </span>
              <ChevronRight className="parent-privacy__chevron" size={17} aria-hidden="true" />
            </button>
          </div>
        </section>
      </div>

      {legalDocument && !showDeleteModal && <ParentLegalModal initialDocument={legalDocument} requireAgreement={false} onClose={() => setLegalDocument(null)} />}
      {showDeleteModal && <ParentAccountDeleteDialog onClose={() => setShowDeleteModal(false)} />}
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


export default Privacy;
