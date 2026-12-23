import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parentTerms,privacyPolicyUrl,recordParentLegalAgreement,termsApproved,termsVersion,privacyPolicyVersion,legalAgreementKey} from "./parentLegalDocuments.js";
test("Terms contain separate booking, payments, safety and privacy information",()=>{
  assert.ok(parentTerms.some(([title])=>title.includes("payments")));
  assert.ok(parentTerms.some(([title])=>title.includes("Privacy")));
  assert.equal(privacyPolicyUrl,"https://privacypolicy.asanrides.com/");
});
test("local approved terms require an explicit agreement before recording the version",()=>{
  assert.equal(termsApproved,true);
  const records=new Map();
  const storage={setItem:(key,value)=>records.set(key,JSON.parse(value))};
  const now=Date.parse("2026-12-23T06:00:00Z");
  assert.equal(recordParentLegalAgreement(storage,false,now),false);
  assert.equal(recordParentLegalAgreement(storage,undefined,now),false);
  assert.equal(records.size,0);
  assert.equal(recordParentLegalAgreement(storage,true,now),true);
  assert.deepEqual(records.get(legalAgreementKey),{termsVersion,privacyPolicyVersion,acceptedAt:"2026-12-23T06:00:00.000Z"});
});
test("Get Started opens modal instead of bypassing agreement",()=>{
  const onboarding=readFileSync(new URL("../components/Onboarding.jsx",import.meta.url),"utf8");
  const modal=readFileSync(new URL("../components/ParentLegalModal.jsx",import.meta.url),"utf8");
  assert.match(onboarding,/onClick=\{\(\) => setShowLegal\(true\)\}>Get started/);
  assert.match(onboarding,/<ParentLegalModal requireAgreement[^\n]*onAgree=\{afterAgreement\}/);
  assert.match(modal,/disabled=\{!termsApproved \|\| !checked\}/);
  assert.match(modal,/title="ASAN Rides published Privacy Policy" src=\{privacyPolicyUrl\}/);
  assert.match(modal,/useState\(false\)/);
  assert.match(modal,/dialog.showModal\(\)/);
});

test("Privacy and Security opens each existing document in read-only mode",()=>{
  const privacy=readFileSync(new URL("../pages/main/Privacy.jsx",import.meta.url),"utf8");
  const modal=readFileSync(new URL("../components/ParentLegalModal.jsx",import.meta.url),"utf8");
  assert.match(privacy,/onClick=\{\(\) => setLegalDocument\("terms"\)\}/);
  assert.match(privacy,/onClick=\{\(\) => setLegalDocument\("privacy"\)\}/);
  assert.match(privacy,/<ParentLegalModal initialDocument=\{legalDocument\} requireAgreement=\{false\}/);
  assert.match(modal,/if \(!requireAgreement\) return;/);
  assert.match(modal,/\{requireAgreement && <footer/);
});
test("Android back closes legal dialog without also navigating the underlying settings screen",()=>{
  const modal=readFileSync(new URL("../components/ParentLegalModal.jsx",import.meta.url),"utf8");
  assert.match(modal,/event\.stopImmediatePropagation\(\)/);
  assert.match(modal,/addEventListener\("asan:android-back", onAndroidBack, true\)/);
  assert.match(modal,/removeEventListener\("asan:android-back", onAndroidBack, true\)/);
});
