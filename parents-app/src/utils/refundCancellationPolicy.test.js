import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {refundPolicySections, refundSupport, refundPolicyVersion} from "./refundCancellationPolicy.js";
const read=(path)=>readFileSync(new URL(path,import.meta.url),"utf8");
const content=refundPolicySections.map(([title,body])=>title+" "+body).join("\n");

test("refund policy explains approved proportional refund and actual-paid cap",()=>{
  assert.match(content,/unused scheduled service days are refundable on a proportionate basis/);
  assert.match(content,/No extra cancellation penalty/);
  assert.match(content,/INR 2,400, the refund is INR 600/);
  assert.match(content,/cannot exceed the actual amount paid, less any earlier refunds/);
  assert.match(content,/before the first scheduled service, the full amount actually paid/);
  assert.match(content,/corresponding platform fee/);
  assert.match(content,/Coupons and waived charges are not refundable as cash/);
});
test("driver absence, daily customer absence, and failed payments are distinguished",()=>{
  assert.match(content,/no suitable replacement provides it, the missed service qualifies/);
  assert.match(content,/transport was available but you chose not to travel are not refundable/);
  assert.match(content,/duplicate payments and failed debits/);
  assert.match(content,/original payment method/);
  assert.match(content,/statutory consumer rights/);
});
test("contact details and processing timelines are shared across policy surfaces",()=>{
  assert.equal(refundSupport.email,"info.asanrides@gmail.com");
  assert.equal(refundSupport.phone,"+918309649713");
  assert.equal(refundPolicyVersion,"parent-refunds-2027-01-02");
  assert.match(content,/two business days/);
  assert.match(content,/48 hours/);
  assert.match(content,/one month/);
  const renderer=read("../components/RefundPolicyContent.jsx");
  assert.match(renderer,/refundPolicySections.map/);
  assert.match(renderer,/refundSupport.email/);
  assert.match(read("../pages/RefundPolicyPage.jsx"),/<RefundPolicyContent/);
  assert.match(read("../components/ParentLegalModal.jsx"),/documentName === "refund"[^\n]*<RefundPolicyContent/);
});
test("reviewer can open public policy without onboarding or sign-in; in-app policy is read-only",()=>{
  assert.match(read("../routes/AppRoutes.jsx"),/path="\/refund-and-cancellation" element=\{<RefundPolicyPage \/>\}/);
  assert.match(read("../App.jsx"),/location.pathname === "\/refund-and-cancellation"\) return <AppRoutes \/>/);
  for(const file of ["../pages/auth/onboarding/ParentLoginStep.jsx","../pages/main/BookingPayment.jsx","../pages/main/Support.jsx"])
    assert.match(read(file),/initialDocument="refund" requireAgreement=\{false\}/);
  assert.match(read("../pages/main/Privacy.jsx"),/setLegalDocument\("refund"\)/);
});
