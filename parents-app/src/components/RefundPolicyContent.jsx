import {refundPolicySections, refundSupport} from "../utils/refundCancellationPolicy.js";

export default function RefundPolicyContent() {
  return <>
    <p>ASAN Rides Parent • Monthly transportation services</p>
    {refundPolicySections.map(([title, body]) => <section key={title}><h3>{title}</h3><p>{body}</p></section>)}
    <p><a className="parent-legal__text-link" href={`mailto:${refundSupport.email}`}>{refundSupport.email}</a><br />
      <a className="parent-legal__text-link" href={`tel:${refundSupport.phone}`}>{refundSupport.displayPhone}</a></p>
  </>;
}
