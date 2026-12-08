import DownloadInvoiceButton from '../../components/billing/DownloadInvoiceButton';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  ReceiptText,
  RefreshCw,
  AlertTriangle,
  Download,
} from "lucide-react";


import SummaryCard from "../../components/billing/SummaryCard";
import InvoiceCard from "../../components/billing/InvoiceCard";
import BrandLogo from "../../components/BrandLogo";
import "./ParentBilling.css";

import {
  getParentInvoices,
} from "../../api/invoiceApi";
import { API } from "../../api/api";
import { downloadPaidRideInvoice } from "../../utils/paidRideInvoice";
import { downloadLocationChangeInvoice } from "../../utils/paidLocationChangeInvoice";

/* =========================================================
   BILLING
========================================================= */

const Billing = () => {
  /* =======================================================
     STATE
  ======================================================= */

  const [
    invoices,
    setInvoices,
  ] =
    useState([]);

  const [paidBookings, setPaidBookings] = useState([]);
  const [pendingBookings, setPendingBookings] = useState([]);
  const [paidLocationChanges, setPaidLocationChanges] = useState([]);

  const [loading, setLoading] = useState(true);
  const [
    filterStatus,
    setFilterStatus,
  ] =
    useState("All");

  const [
    error,
    setError,
  ] =
    useState("");

  const requestVersion = useRef(0);
  const fetchInvoices = useCallback(async () => {
    const version = ++requestVersion.current;
    const isCurrent = () => requestVersion.current === version;
    const issues = [];
    const loadSection = async (label, request, apply) => {
      try {
        const result = await request();
        if (isCurrent()) apply(result);
      } catch {
        if (isCurrent()) {
          issues.push(label);
        }
      }
    };

    setLoading(true);
    setError("");
    let parent;
    try {
      parent = JSON.parse(localStorage.getItem("parent") || "null");
    } catch {
      parent = null;
    }
    if (!parent?._id) {
      setInvoices([]);
      setPaidBookings([]);
      setPendingBookings([]);
      setPaidLocationChanges([]);
      setError("Parent details not found.");
      setLoading(false);
      return;
    }

    const isInstitute = parent.accountSource === "institute";

    // Fetch in parallel, then reveal Billing once all of the requests have settled.
    const invoicesTask = loadSection("monthly invoices", async () => {
      const response = await getParentInvoices(parent._id);
      const rows = Array.isArray(response?.data) ? response.data : response?.data?.data;
      return [...(Array.isArray(rows) ? rows : [])].sort(
        (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
      );
    }, setInvoices);

    const bookingsTask = isInstitute ? Promise.resolve() : loadSection("ride payments", async () => {
      const response = await API.get("/bookings/mine");
      return response.data?.data || [];
    }, (rows) => {
      setPaidBookings(rows.filter((booking) =>
        booking.paymentId?.status === "PAID" || Boolean(booking.couponAppliedAt)
      ));
      setPendingBookings(rows.filter((booking) =>
        booking.status === "awaiting_payment" && booking.paymentId?.status !== "PAID"
      ));
    });

    const locationsTask = isInstitute ? Promise.resolve() : loadSection("location change payments", async () => {
      const response = await API.get(`/children/parent/${parent._id}`);
      if (!isCurrent()) return [];
      const children = response.data?.data || [];
      const histories = await Promise.all(children.map(async (child) => {
        const history = await API.get(`/child-location-changes/children/${child._id}`);
        return history.data?.data || [];
      }));
      return histories.flat().filter((change) =>
        change.status === "completed" && change.paymentId && change.paidAt && Number(change.amountDue) > 0
      );
    }, setPaidLocationChanges);

    if (isInstitute) {
      setPaidBookings([]);
      setPendingBookings([]);
      setPaidLocationChanges([]);
    }

    await Promise.all([invoicesTask, bookingsTask, locationsTask]);
    if (isCurrent()) {
      if (issues.length) setError(`Could not update ${issues.join(", ")}. Any previously loaded records are still shown.`);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(fetchInvoices, 0);
    return () => {
      window.clearTimeout(timer);
      requestVersion.current += 1;
    };
  }, [fetchInvoices]);

  const handleRefresh = () => {
    if (!loading) fetchInvoices();
  };

  /* =======================================================
     FORMAT MONTH
  ======================================================= */

  const formatMonth =
    (
      month
    ) => {
      if (
        !month
      ) {
        return "--";
      }

      const [
        year,
        mon,
      ] =
        String(
          month
        ).split(
          "-"
        );

      if (
        !year ||
        !mon
      ) {
        return month;
      }

      return new Date(
        Number(
          year
        ),

        Number(
          mon
        ) - 1
      ).toLocaleString(
        "en-IN",
        {
          month:
            "long",

          year:
            "numeric",
        }
      );
    };

  /* =======================================================
     NORMALIZE STATUS
  ======================================================= */

  const normalizeStatus =
    (
      status
    ) => {
      const value =
        String(
          status ||
            ""
        )
          .trim()
          .toLowerCase();

      if (
        value ===
        "paid"
      ) {
        return "Paid";
      }

      if (
        value ===
        "overdue"
      ) {
        return "Overdue";
      }

      if (
        value ===
        "pending"
      ) {
        return "Pending";
      }

      return status ||
        "Pending";
    };

  /* =======================================================
     NORMALIZED INVOICES
  ======================================================= */

  const normalizedInvoices =
    invoices.map(
      (
        invoice
      ) => ({
        ...invoice,

        status:
          normalizeStatus(
            invoice.status
          ),
      })
    );

  /* =======================================================
     FILTER
  ======================================================= */

  const filteredInvoices =
    normalizedInvoices.filter(
      (
        invoice
      ) =>
        filterStatus ===
          "All" ||
        invoice.status ===
          filterStatus
    );

  const historyBookings =
    filterStatus === "All" || filterStatus === "Paid"
      ? paidBookings
      : [];

  const historyLocationChanges =
    filterStatus === "All" || filterStatus === "Paid"
      ? paidLocationChanges
      : [];

  const historyCount =
    filteredInvoices.length + historyBookings.length + historyLocationChanges.length;

  /* =======================================================
     CURRENT INVOICE
  ======================================================= */

  const currentInvoice =
    normalizedInvoices.find(
      (
        invoice
      ) =>
        invoice.status ===
        "Pending"
    ) ||
    normalizedInvoices.find(
      (
        invoice
      ) =>
        invoice.status ===
        "Overdue"
    ) ||
    null;

  /* =======================================================
     COUNTS
  ======================================================= */

  const statusCounts =
    {
      All:
        normalizedInvoices.length + paidBookings.length + paidLocationChanges.length,

      Pending:
        normalizedInvoices.filter(
          (
            invoice
          ) =>
            invoice.status ===
            "Pending"
        ).length,

      Paid:
        normalizedInvoices.filter(
          (
            invoice
          ) =>
            invoice.status ===
            "Paid"
        ).length + paidBookings.length + paidLocationChanges.length,

      Overdue:
        normalizedInvoices.filter(
          (
            invoice
          ) =>
            invoice.status ===
            "Overdue"
        ).length,
    };

  if (loading) {
    return (
      <div className="parent-billing parent-billing--loading" role="status">
        <span className="parent-billing__spinner" aria-hidden="true" />
        <span className="sr-only">Loading billing…</span>
      </div>
    );
  }

  return (
    <div className="parent-billing">
      <div className="parent-billing__shell app-screen-width">
        <header className="parent-billing__header">
          <div className="parent-billing__brand">
            <BrandLogo className="parent-billing__logo" />
            <button type="button" className="parent-billing__refresh" onClick={handleRefresh}
              aria-label="Refresh billing">
              <RefreshCw size={18} aria-hidden="true" />
            </button>
          </div>
          <h1>Billing</h1>
          <p>View monthly invoices, ride receipts and location change charges.</p>
        </header>

        <main className="parent-billing__main">
          {error && (
            <div className="parent-billing__error" role="alert">
              <AlertTriangle size={19} aria-hidden="true" />
              <div><strong>Some billing information is unavailable</strong><p>{error}</p>
                <button type="button" onClick={handleRefresh}>Try again</button>
              </div>
            </div>
          )}

          <section className="parent-billing__section" aria-labelledby="billing-summary-title">
            <h2 id="billing-summary-title">Billing Summary</h2>
            {error && statusCounts.All === 0 && pendingBookings.length === 0 ? (
              <p className="parent-billing__note">Billing totals are unavailable.</p>
            ) : (
              <>
                {error && <p className="parent-billing__note">Totals reflect the records available right now.</p>}
                <SummaryCard invoices={normalizedInvoices} paidBookings={paidBookings}
                  paidLocationChanges={paidLocationChanges} pendingBookings={pendingBookings} />
              </>
            )}
          </section>

          {currentInvoice && (
            <section className="parent-billing__section" aria-labelledby="billing-current-title">
              <h2 id="billing-current-title">Current Invoice</h2>
              <InvoiceCard invoice={{ ...currentInvoice, month: formatMonth(currentInvoice.month) }}
                onPaymentVerified={fetchInvoices} />
            </section>
          )}

          <section className="parent-billing__section" aria-labelledby="billing-history-title">
            <div className="parent-billing__section-heading">
              <h2 id="billing-history-title">Invoice &amp; Payment History</h2>
              <span className="parent-billing__count">{historyCount}</span>
            </div>
            <div className="parent-billing__filters" role="group" aria-label="Filter billing history">
              {["All", "Pending", "Paid", "Overdue"].map((status) => (
                <button className="parent-billing__filter" key={status} type="button"
                  aria-pressed={filterStatus === status} onClick={() => setFilterStatus(status)}>
                  <span>{status}</span>
                  <small>{statusCounts[status]}</small>
                </button>
              ))}
            </div>

            {historyCount === 0 ? (
              <div className="parent-billing__empty">
                <span aria-hidden="true"><ReceiptText size={24} /></span>
                <h3>{error ? "No records available to show" : statusCounts.All === 0 ? "No invoices or receipts yet" : "No matching records"}</h3>
                <p>{error
                  ? "Try refreshing to check for missing records."
                  : statusCounts.All === 0
                    ? "Monthly invoices and paid ride receipts will appear here once available."
                    : "Try a different filter to see more billing records."}</p>
              </div>
            ) : (
              <div className="parent-billing__history">
                {filteredInvoices.map((invoice) => (
                  <InvoiceCard key={invoice._id} invoice={{ ...invoice, month: formatMonth(invoice.month) }}
                    onPaymentVerified={fetchInvoices} />
                ))}
                {historyBookings.map((booking) => {
                  const child = booking.childId || booking.child || {};
                  const childNames = (booking.children?.length ? booking.children : [child]).map((item) => item?.name).filter(Boolean).join(", ");
                  const paidAt = booking.paymentId?.paidAt || booking.paidAt || booking.couponAppliedAt;
                  return (
                    <article key={`booking-receipt-${booking._id}`} className="parent-billing__record">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[8px] font-extrabold uppercase tracking-[1.2px] text-green-700">{booking.couponAppliedAt ? "Coupon applied ·" : "Payment confirmed ·"} {paidAt ? new Date(paidAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "Date unavailable"}</p>
                          <p className="parent-billing__record-name mt-1 font-extrabold text-black">{childNames || "Monthly ride service"}</p>
                          <p className="parent-billing__record-info mt-1 text-zinc-600">{booking.route?.pickup || "Home"} → {booking.route?.dropoff || child.school || "School"}</p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-[14px] font-extrabold text-black">₹{Number(booking.couponAppliedAt ? 0 : booking.paymentId?.amount ?? booking.quote?.totalMonthly ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                          <p className="mt-1 text-[8px] font-bold text-green-700">{booking.couponAppliedAt ? "₹0 collected" : "PAID"}</p>
                        </div>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-green-50 pt-2">
                        <p className="text-[9px] text-zinc-500">{booking.couponAppliedAt ? `Coupon: ${booking.couponCode}` : `Receipt ID: ${booking.paymentId?.paymentId || booking._id.slice(-8).toUpperCase()}`}</p>
                        <DownloadInvoiceButton onDownload={() => { const parent = JSON.parse(localStorage.getItem("parent") || "{}"); return downloadPaidRideInvoice(booking, parent); }} className="parent-billing__download inline-flex h-9 items-center justify-center gap-1.5 rounded-[11px] border border-[#EBDCA9] bg-[#FFF9EE] px-3 text-[9px] font-extrabold text-[#8A6100] transition hover:bg-[#FFF0C2]">
                          <Download size={13}/> Download invoice
                        </DownloadInvoiceButton>
                      </div>
                    </article>
                  );
                })}
                {historyLocationChanges.map((change) => {
                  const paidAt = change.paidAt;
                  const invoiceNumber = `ASAN-LOC-${String(change.paymentId || change._id).replace(/[^a-zA-Z0-9]/g, "").slice(-10).toUpperCase()}`;
                  return (
                    <article key={`location-receipt-${change._id}`} className="parent-billing__record">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[8px] font-extrabold uppercase tracking-[1.2px] text-green-700">Location change paid · {paidAt ? new Date(paidAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "Date unavailable"}</p>
                          <p className="parent-billing__record-name mt-1 font-extrabold text-black">{change.childName || "Child"} · {change.locationType === "both" ? "Home and school" : change.locationType === "home" ? "Home pickup" : "School drop-off"}</p>
                          <p className="parent-billing__record-info mt-1 text-zinc-600">{change.proposedAddress || "Updated route"}</p>
                          <p className="mt-1 text-[8px] text-zinc-500">Route: {Number(change.oldDistanceKm || 0).toFixed(2)} km → {Number(change.newDistanceKm || 0).toFixed(2)} km</p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-[14px] font-extrabold text-black">₹{Number(change.amountDue || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                          <p className="mt-1 text-[8px] font-bold text-green-700">PAID</p>
                        </div>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-green-50 pt-2">
                        <p className="text-[9px] text-zinc-500">Invoice: {invoiceNumber} · Payment ID: {change.paymentId}</p>
                        <DownloadInvoiceButton onDownload={() => { const parent = JSON.parse(localStorage.getItem("parent") || "{}"); return downloadLocationChangeInvoice(change, parent); }} className="parent-billing__download inline-flex h-9 items-center justify-center gap-1.5 rounded-[11px] border border-[#EBDCA9] bg-[#FFF9EE] px-3 text-[9px] font-extrabold text-[#8A6100] transition hover:bg-[#FFF0C2]">
                          <Download size={13}/> Download invoice
                        </DownloadInvoiceButton>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </main>
      </div>
    </div>
  );
};

export default Billing;
