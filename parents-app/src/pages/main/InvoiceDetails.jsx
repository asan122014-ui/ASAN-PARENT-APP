import DownloadInvoiceButton from "../../components/billing/DownloadInvoiceButton";
import useInvoicePayment from "../../hooks/useInvoicePayment";
import { downloadMonthlyInvoice } from "../../utils/monthlyInvoice";
import { createElement, useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CalendarDays, Route, IndianRupee, FileText, Download, LoaderCircle } from "lucide-react";
import { getInvoiceById } from "../../api/invoiceApi";
import StatusBadge from "../../components/billing/StatusBadge";
import ParentPaymentCoupon from "../../components/ParentPaymentCoupon";

const Item = ({ icon, title, value }) => (
  <div>
    <dt>{icon && createElement(icon, { size: 16, "aria-hidden": true })}{title}</dt>
    <dd>{value}</dd>
  </div>
);

const formatDate = (value) => value ? new Date(value).toLocaleDateString("en-IN", {
  day: "2-digit", month: "short", year: "numeric",
}) : "—";

const formatMonth = (value) => {
  if (!value) return "—";
  const [year, month] = value.split("-");
  return new Date(year, month - 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
};

const money = (value) => "₹" + Number(value || 0).toFixed(2);

export default function InvoiceDetails() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [invoice, setInvoice] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchInvoice = useCallback(async () => {
    try {
      const res = await getInvoiceById(id);
      setInvoice(res.data);
    } catch (error) {
      console.error("Invoice fetch failed:", error);
    } finally {
      setLoading(false);
    }
  }, [id]);
  const { paying, paymentError, payInvoice } = useInvoicePayment(invoice, fetchInvoice);
  useEffect(() => {
    const timer = window.setTimeout(fetchInvoice, 0);
    return () => window.clearTimeout(timer);
  }, [fetchInvoice]);

  const payable = ["Pending", "Overdue"].includes(invoice?.status);
  const institute = invoice?.billingSource === "institute_fixed";
  const childName = invoice?.childId?.name || invoice?.childName || "—";

  return (
    <main className="parent-secondary">
      <div className="parent-shell">
        <header className="mb-5 flex items-center gap-3">
          <button type="button" className="parent-back" aria-label="Go back" onClick={() => navigate(-1)}><ArrowLeft size={20} aria-hidden="true" /></button>
          <h1 className="parent-page-heading">Invoice details</h1>
        </header>
        {loading ? (
          <div className="parent-card parent-centered-state parent-reading" role="status">
            <LoaderCircle size={32} className="animate-spin" aria-hidden="true" /> Loading invoice…
          </div>
        ) : !invoice ? (
          <div className="parent-card parent-centered-state">
            <FileText size={28} aria-hidden="true" />
            <h2 className="text-lg font-extrabold">Invoice unavailable</h2>
            <p className="parent-reading">We couldn’t load this invoice. Try again or go back to Payments.</p>
            <button type="button" className="parent-button parent-button--brand" onClick={() => { setLoading(true); void fetchInvoice(); }}>Try again</button>
          </div>
        ) : (
          <div className="grid gap-4">
            <section className="parent-card grid gap-3 p-4" aria-label="Invoice total">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="parent-reading">{formatMonth(invoice.month)}</p>
                <StatusBadge status={invoice.status} className="parent-invoice-badge" />
              </div>
              <div className="rounded-xl bg-[#fff5d6] p-4">
                <p className="text-sm font-bold">{payable ? "Total payable" : "Invoice total"}</p>
                <p className="parent-money mt-1 text-[30px] leading-tight font-extrabold">{money(invoice.totalAmount)}</p>
              </div>
              {invoice.couponAppliedAt && <p className="text-sm font-bold text-green-800">Coupon applied. No payment collected.</p>}
            </section>

            <section className="parent-card p-4" aria-labelledby="invoice-information">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#fff0b5]"><FileText size={20} aria-hidden="true" /></span>
                <div>
                  <h2 id="invoice-information" className="text-lg font-extrabold">Invoice information</h2>
                  <p className="parent-reading">INV-{invoice._id?.slice(-6).toUpperCase()}</p>
                </div>
              </div>
              <dl className="parent-invoice-list mt-2">
                <Item title="Parent" value={invoice.parentId?.name || "—"} />
                <Item title="Child" value={childName} />
                <Item title="Generated" value={formatDate(invoice.createdAt)} />
                <Item title="Due date" value={formatDate(invoice.dueDate)} />
              </dl>
            </section>

            <section className="parent-card p-4" aria-labelledby="invoice-breakdown">
              <h2 id="invoice-breakdown" className="text-lg font-extrabold">Payment breakdown</h2>
              <dl className="parent-invoice-list mt-2">
                {institute ? <Item icon={Route} title="Assigned route" value={invoice.routeName || "—"} /> : <>
                  <Item icon={CalendarDays} title="Completed days" value={invoice.completedDays} />
                  <Item icon={Route} title="Total distance" value={invoice.totalDistance == null ? "—" : invoice.totalDistance + " km"} />
                  <Item icon={IndianRupee} title="Rate per km" value={invoice.ratePerKm == null ? "—" : money(invoice.ratePerKm)} />
                </>}
                <Item icon={IndianRupee} title={institute ? "Fixed monthly transport fee" : "Base amount"} value={money(invoice.baseAmount)} />
                <Item icon={IndianRupee} title="Platform fee" value={money(invoice.platformCommission)} />
              </dl>
            </section>

            <section className="parent-card grid gap-3 p-4" aria-label="Invoice actions">
              {paymentError && <p role="alert" className="parent-feedback">{paymentError}</p>}
              {payable && (
                <button type="button" onClick={payInvoice} disabled={paying} className="parent-button parent-button--brand w-full">
                  {paying ? "Opening payment…" : "Pay now"}
                </button>
              )}
              <DownloadInvoiceButton onDownload={() => downloadMonthlyInvoice(invoice)} className="parent-button w-full">
                <Download size={18} aria-hidden="true" /> Download invoice
              </DownloadInvoiceButton>
              {payable && <ParentPaymentCoupon endpoint={"/invoices/" + invoice._id + "/payment/coupon"} onApplied={fetchInvoice} />}
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
