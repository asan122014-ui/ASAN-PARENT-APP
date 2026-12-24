import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {recordParentPermissionReview,hasReviewedParentPermissions,parentPermissionReviewKey} from "./parentPermissionReview.js";
const read = path => readFileSync(new URL(path,import.meta.url),"utf8");
test("permission review is optional and records only completion, not grants or personal data",()=>{
 const records=new Map();
 const storage={setItem:(k,v)=>records.set(k,v),getItem:k=>records.get(k)};
 assert.equal(hasReviewedParentPermissions(storage),false);
 assert.equal(recordParentPermissionReview(storage),true);
 assert.equal(hasReviewedParentPermissions(storage),true);
 assert.deepEqual([...records],[[parentPermissionReviewKey,"true"]]);
});
test("Android permission review is reached only after legal agreement, before sign-in",()=>{
 const source=read("../components/Onboarding.jsx");
 assert.match(source,/onAgree=\{afterAgreement\}/);
 assert.match(source,/Capacitor.getPlatform\(\) === "android"/);
 assert.match(source,/setShowPermissions\(true\)/);
 assert.match(source,/<OnboardingPermissions onComplete=\{onComplete\}/);
 const view=read("../components/OnboardingPermissions.jsx");
 assert.match(view,/recordParentPermissionReview\(localStorage\)/);
 assert.match(view,/Continue to sign in/);
 assert.match(view,/You can continue without enabling/);
});
test("only location and notifications use runtime prompts; contacts use selected-row access",()=>{
 const view=read("../components/OnboardingPermissions.jsx");
 assert.match(view,/permissions.requestLocation\(\)/);
 assert.match(view,/PushNotifications.requestPermissions\(\)/);
 assert.match(view,/Only the contact you select is shared/);
 assert.doesNotMatch(view,/getCurrentPosition|navigator.contacts|READ_CONTACTS/);
 const manifest=read("../../android/app/src/main/AndroidManifest.xml");
 assert.doesNotMatch(manifest,/permission\.(?:CAMERA|RECORD_AUDIO|READ_PHONE_STATE|READ_CONTACTS|WRITE_CONTACTS|ACCESS_BACKGROUND_LOCATION)/);
 const native=read("../../android/app/src/main/java/com/asan/parent/ParentPermissionsPlugin.java");
 assert.match(native,/ACCESS_COARSE_LOCATION/);
 assert.match(native,/ACCESS_FINE_LOCATION/);
 assert.doesNotMatch(native,/getLastKnownLocation|requestLocationUpdates|ACCESS_BACKGROUND_LOCATION/);
 const legacy=read("../../android/app/src/main/java/com/parents/app/MainActivity.java");
 assert.doesNotMatch(legacy,/requestPermissions\(/);
});
test("push registration cannot request permission before onboarding or immediately repeat a declined review",()=>{
 const app=read("../App.jsx");
 assert.match(app,/if \(showOnboarding\) return;/);
 assert.match(app,/!hasReviewedParentPermissions\(localStorage\)/);
 assert.match(app,/\}, \[showOnboarding\]\);/);
});
test("version 16 retains Firebase protection and single native Back handler",()=>{
 const gradle=read("../../android/app/build.gradle");
 assert.match(gradle,/versionCode 16/);
 assert.match(gradle,/versionName "16.0"/);
 assert.match(gradle,/enableSplit = false/);
 assert.match(gradle,/verifyParentFirebaseBundle/);
 assert.match(read("../../android/app/src/main/java/com/asan/parent/MainActivity.java"),/registerPlugin\(ParentPermissionsPlugin.class\)/);
});
