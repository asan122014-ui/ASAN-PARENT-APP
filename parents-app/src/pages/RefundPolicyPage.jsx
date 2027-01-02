import {Link} from "react-router-dom";
import BrandLogo from "../components/BrandLogo";
import RefundPolicyContent from "../components/RefundPolicyContent";
import "../components/ParentLegalModal.css";

export default function RefundPolicyPage() {
  return <main className="parent-refund-page">
    <header><BrandLogo className="parent-refund-page__logo" />
      <h1>Refund &amp; Cancellation Policy</h1>
      <Link to="/" className="parent-legal__text-link">Return to ASAN Rides</Link>
    </header>
    <article className="parent-refund-page__content parent-legal__content"><RefundPolicyContent /></article>
  </main>;
}
