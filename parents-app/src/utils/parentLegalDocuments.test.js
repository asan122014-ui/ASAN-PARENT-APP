import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parentTerms,privacyPolicyUrl,recordParentLegalAgreement,hasAcceptedParentLegalAgreement,termsApproved,termsVersion,privacyPolicyVersion,legalAgreementKey} from "./parentLegalDocuments.js";
test("Terms contain separate booking, payments, safety and privacy information",()=>{
  assert.ok(parentTerms.some(([title])=>title.includes("Payments")));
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
test("Get Started goes directly to sign-in, which requires both documents and explicit consent",()=>{
  const onboarding=readFileSync(new URL("../components/Onboarding.jsx",import.meta.url),"utf8");
  const login=readFileSync(new URL("../pages/auth/Login.jsx",import.meta.url),"utf8");
  const step=readFileSync(new URL("../pages/auth/onboarding/ParentLoginStep.jsx",import.meta.url),"utf8");
  assert.ok(onboarding.includes("onClick={onComplete}>Get started"));
  assert.ok(!onboarding.includes("ParentLegalModal"));
  const agreement=step.slice(step.indexOf('<div className="parent-auth-entry__agreement">'),step.indexOf('{agreementError'));
  assert.ok(agreement.includes('aria-labelledby="parent-auth-agreement-text"'));
  assert.ok(!step.includes("showAgreement"));
  assert.ok(!login.includes("showAgreement"));
  assert.match(agreement, /<input type="checkbox" checked=\{accepted\} disabled=\{accepted \|\| permissionPending\}/);
  assert.ok(agreement.includes('I have read and agree to the <button'));
  assert.ok(agreement.includes('type="button" onClick={() => setShowTerms(true)}>Terms &amp; Conditions</button>'));
  assert.ok(agreement.includes('href={privacyPolicyUrl} target="_blank" rel="noopener noreferrer">Privacy Policy</a>'));
  assert.ok(!agreement.includes('<label'));
  assert.ok(!step.includes('className="parent-auth-entry__legal"'));
  assert.ok(!step.includes('Read our Terms &amp; Conditions'));
  assert.ok(!step.includes('Read our Privacy Policy'));
  const css=readFileSync(new URL("../pages/auth/onboarding/ParentLoginStep.css",import.meta.url),"utf8");
  assert.match(css, /\.parent-auth-entry__agreement \{[^}]*border: 0; background: transparent;/);
  assert.ok(step.includes('type="checkbox" checked={accepted}'));
  assert.ok(step.includes("disabled={loading || !accepted || permissionPending}"));
  assert.equal(login.split("if (!canContinue || !hasAcceptedParentLegalAgreement(localStorage)) return;").length-1,7);
  assert.ok(parentTerms.some(([title,body])=>title.includes("attendance") && body.includes("previous day")));
  assert.ok(!parentTerms.some(([title])=>title.includes("About ASAN")));
});
test("current version agreement survives sign-out, fresh installation and old version need acceptance",()=>{
  const records=new Map();
  const storage={setItem:(k,v)=>records.set(k,v),getItem:k=>records.get(k),removeItem:k=>records.delete(k)};
  assert.equal(hasAcceptedParentLegalAgreement(storage),false);
  storage.setItem(legalAgreementKey,JSON.stringify({termsVersion:"old",privacyPolicyVersion,acceptedAt:new Date().toISOString()}));
  assert.equal(hasAcceptedParentLegalAgreement(storage),false);
  assert.equal(recordParentLegalAgreement(storage,true),true);
  assert.equal(hasAcceptedParentLegalAgreement(storage),true);
  const profile=readFileSync(new URL("../pages/main/Profile.jsx",import.meta.url),"utf8");
  const logout=profile.slice(profile.indexOf("function clearLocalSession"),profile.indexOf("function formatPhone"));
  assert.ok(!logout.includes("localStorage.clear("));
  assert.ok(!logout.includes(legalAgreementKey));
  assert.equal(hasAcceptedParentLegalAgreement(storage),true);
  assert.equal(hasAcceptedParentLegalAgreement({getItem:()=>null}),false);
  const manifest=readFileSync(new URL("../../android/app/src/main/AndroidManifest.xml",import.meta.url),"utf8");
  assert.ok(manifest.includes('android:allowBackup="false"'));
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

test("Privacy Policy link sits inside numbered terms section, no duplicate top switch",()=>{
 const modal=readFileSync(new URL("../components/ParentLegalModal.jsx",import.meta.url),"utf8");
 assert.doesNotMatch(modal,/parent-legal__switch/);
 assert.match(modal,/title.startsWith\("6. Privacy"\)[\s\S]*?href=\{privacyPolicyUrl\} target="_blank" rel="noopener noreferrer"/);
});
