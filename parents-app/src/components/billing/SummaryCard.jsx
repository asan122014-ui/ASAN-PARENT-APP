import { createElement } from "react";
import {
  ReceiptText,
  CheckCircle2,
  Clock3,
  WalletCards,
} from "lucide-react";


/* =========================================================
   SUMMARY CARD
========================================================= */

const SummaryCard = ({
  invoices = [],
  paidBookings = [],
  paidLocationChanges = [],
  pendingBookings = [],
  className = "",
}) => {
  /* =======================================================
     CALCULATIONS
  ======================================================= */

  const totalInvoices =
    invoices.length;

  const paidInvoices =
    invoices.filter(
      (
        invoice
      ) =>
        invoice.status ===
        "Paid"
    );

  const pendingInvoices =
    invoices.filter(
      (
        invoice
      ) =>
        ["Pending", "Overdue"].includes(invoice.status)
    );

  const bookingPaidAmount = paidBookings.reduce((sum, booking) => sum + Number(booking.couponAppliedAt ? 0 : booking.paymentId?.amount ?? booking.quote?.totalMonthly ?? 0), 0);
  const locationChangePaidAmount = paidLocationChanges.reduce((sum, change) => sum + Number(change.amountDue || 0), 0);
  const bookingPendingAmount = pendingBookings.reduce((sum, booking) => sum + Number(booking.quote?.totalMonthly ?? 0), 0);

  const totalPaidAmount =
    paidInvoices.reduce(
      (
        sum,
        invoice
      ) =>
        sum +
        Number(
          invoice.totalAmount ||
            0
        ),

      bookingPaidAmount + locationChangePaidAmount
    );

  const totalPendingAmount =
    pendingInvoices.reduce(
      (
        sum,
        invoice
      ) =>
        sum +
        Number(
          invoice.totalAmount ||
            0
        ),

      bookingPendingAmount
    );

  const totalAmount =
    invoices.reduce(
      (
        sum,
        invoice
      ) =>
        sum +
        Number(
          invoice.totalAmount ||
            0
        ),

      bookingPaidAmount + locationChangePaidAmount + bookingPendingAmount
    );

  /* =======================================================
     FORMAT AMOUNT
  ======================================================= */

  const formatAmount =
    (
      amount
    ) => {
      return Number(
        amount ||
          0
      ).toLocaleString(
        "en-IN",
        {
          minimumFractionDigits:
            2,

          maximumFractionDigits:
            2,
        }
      );
    };

  /* =======================================================
     CARDS
  ======================================================= */

  const cards = [
    {
      id:
        "invoice",

      title:
        "Invoices & Receipts",

      value:
        totalInvoices + paidBookings.length + paidLocationChanges.length,

      icon:
        ReceiptText,

      subText:
        `${totalInvoices + paidBookings.length + paidLocationChanges.length} ${
          totalInvoices + paidBookings.length + paidLocationChanges.length ===
          1
            ? "Invoice or receipt"
            : "Invoices and receipts"
        }`,

    },

    {
      id:
        "paid",

      title:
        "Paid",

      value:
        `₹${formatAmount(
          totalPaidAmount
        )}`,

      icon:
        CheckCircle2,

      subText:
        `${paidInvoices.length} invoice${paidInvoices.length === 1 ? "" : "s"} · ${paidBookings.length} ride${paidBookings.length === 1 ? "" : "s"} · ${paidLocationChanges.length} location change${paidLocationChanges.length === 1 ? "" : "s"}`,

    },

    {
      id:
        "pending",

      title:
        "Pending",

      value:
        `₹${formatAmount(
          totalPendingAmount
        )}`,

      icon:
        Clock3,

      subText:
        `${pendingInvoices.length} invoice${pendingInvoices.length === 1 ? "" : "s"} · ${pendingBookings.length} ride${pendingBookings.length === 1 ? "" : "s"}`,

    },

    {
      id:
        "total",

      title:
        "Total Amount",

      value:
        `₹${formatAmount(
          totalAmount
        )}`,

      icon:
        WalletCards,

      subText:
        "Overall Billing",

    },
  ];

  /* =======================================================
     UI
  ======================================================= */

  return (
    <div className={`parent-billing-summary ${className}`}>
      {cards.map(({ id, title, value, icon: Icon, subText }) => (
        <div key={id} className={`parent-billing-summary__tile parent-billing-summary__tile--${id}`}>
          <div className="parent-billing-summary__label">{createElement(Icon, { size: 16, "aria-hidden": true })}<span>{title}</span></div>
          <strong>{value}</strong>
          {id !== "invoice" && id !== "total" && <p>{subText}</p>}
        </div>
      ))}
    </div>
  );
};

export default SummaryCard;
