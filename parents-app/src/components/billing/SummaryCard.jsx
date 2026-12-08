import { CheckCircle2 } from "lucide-react";

const formatAmount = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export default function SummaryCard({ invoices = [], paidBookings = [], paidLocationChanges = [] }) {
  const paidInvoices = invoices.filter(invoice => invoice.status === "Paid");
  const invoiceAmount = paidInvoices.reduce((sum, invoice) => sum + Number(invoice.totalAmount || 0), 0);
  const rideAmount = paidBookings.reduce(
    (sum, booking) => sum + Number(booking.couponAppliedAt ? 0 : booking.paymentId?.amount ?? booking.quote?.totalMonthly ?? 0),
    0,
  );
  const locationAmount = paidLocationChanges.reduce((sum, change) => sum + Number(change.amountDue || 0), 0);
  const describe = (count, label) => `${count} ${label}${count === 1 ? "" : "s"}`;

  return (
    <div className="parent-billing-summary">
      <div className="parent-billing-summary__tile parent-billing-summary__tile--paid">
        <div className="parent-billing-summary__label"><CheckCircle2 size={16} aria-hidden="true" /><span>Paid</span></div>
        <strong>{formatAmount.format(invoiceAmount + rideAmount + locationAmount || 0)}</strong>
        <p>{[describe(paidInvoices.length, "invoice"), describe(paidBookings.length, "ride"), describe(paidLocationChanges.length, "location change")].join(" · ")}</p>
      </div>
    </div>
  );
}
