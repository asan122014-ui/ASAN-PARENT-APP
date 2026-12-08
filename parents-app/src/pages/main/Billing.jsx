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
import { billingHistory, formatBillingHistoryDate } from "../../utils/billingHistory";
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

  const history = billingHistory(normalizedInvoices, paidBookings, paidLocationChanges, filterStatus);
  const historyCount = history.length;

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
            {error && statusCounts.All === 0 ? (
              <p className="parent-billing__note">Paid total is unavailable.</p>
            ) : (
              <>
                {error && <p className="parent-billing__note">The paid total reflects the records available right now.</p>}
                <SummaryCard invoices={normalizedInvoices} paidBookings={paidBookings}
                  paidLocationChanges={paidLocationChanges} />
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
              <div className="parent-billing__history" aria-label="Invoices and payments, newest first">
                {history.map(({ type, record, date }, index) => (
                  <div className="parent-billing__history-entry" key={`${type}-${record._id || index}`} data-history-date={date || undefined}>
                    {type === "invoice" ? (
                      <InvoiceCard invoice={{ ...record, month: formatMonth(record.month) }}
                        onPaymentVerified={fetchInvoices}
                        historyDate={date ? formatBillingHistoryDate(date) : ""}
                        historyDateTime={date} />
                    ) : <HistoryReceipt type={type} record={record} date={date} />}
                  </div>
                ))}
              </div>
            )}
          </section>
        </main>
      </div>
    </div>
  );
};

const receiptCurrency = new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2,
});

function HistoryReceipt({ type, record, date }) {
  const isRide = type === "ride";
  const coupon = isRide && Boolean(record.couponAppliedAt);
  const child = record.childId || record.child || {};
  const riderNames = (record.children?.length ? record.children : [child]).map(person => person?.name).filter(Boolean).join(", ");
  const amount = isRide ? (coupon ? 0 : record.paymentId?.amount ?? record.quote?.totalMonthly ?? 0) : record.amountDue || 0;
  const label = isRide ? (coupon ? "Coupon applied" : "Ride payment") : "Location change paid";
  const locationType = record.locationType === "both" ? "Home and school" : record.locationType === "home" ? "Home pickup" : "School drop-off";
  const title = isRide ? (riderNames || "Monthly ride service") : `${record.childName || "Child"} · ${locationType}`;
  const receiptNumber = record.paymentId?.paymentId || String(record._id || "").slice(-8).toUpperCase();
  const adjustmentNumber = `ASAN-LOC-${String(record.paymentId || record._id || "").replace(/[^a-zA-Z0-9]/g, "").slice(-10).toUpperCase()}`;
  const reference = isRide
    ? (coupon ? `Coupon: ${record.couponCode}` : `Receipt ID: ${receiptNumber}`)
    : `Invoice: ${adjustmentNumber} · Payment ID: ${record.paymentId}`;

  function download() {
    const parent = JSON.parse(localStorage.getItem("parent") || "{}");
    return isRide ? downloadPaidRideInvoice(record, parent) : downloadLocationChangeInvoice(record, parent);
  }

  return (
    <article className="parent-billing__record">
      <div className="parent-billing__record-heading">
        <div className="parent-billing__record-copy">
          <p className="parent-billing__record-label">{label}</p>
          {date ? <time className="parent-billing__record-date" dateTime={date}>{formatBillingHistoryDate(date)}</time>
            : <p className="parent-billing__record-date">Date unavailable</p>}
          <h3 className="parent-billing__record-name">{title}</h3>
          {!isRide && <p className="parent-billing__record-note">Route: {Number(record.oldDistanceKm || 0).toFixed(2)} km → {Number(record.newDistanceKm || 0).toFixed(2)} km</p>}
        </div>
        <div className="parent-billing__record-payment">
          <p className="parent-billing__record-amount">{receiptCurrency.format(Number(amount) || 0)}</p>
          <p className="parent-billing__record-badge">{coupon ? "₹0 collected" : "Paid"}</p>
        </div>
      </div>
      <div className="parent-billing__record-footer">
        <p className="parent-billing__record-note">{reference}</p>
        <DownloadInvoiceButton onDownload={download} className="parent-billing__download">
          <Download size={16} aria-hidden="true" /> Download invoice
        </DownloadInvoiceButton>
      </div>
    </article>
  );
}

export default Billing;
