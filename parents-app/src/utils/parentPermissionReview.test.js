import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {recordParentPermissionReview,hasReviewedParentPermissions,parentPermissionReviewKey,requestAutomaticParentPermissions} from "./parentPermissionReview.js";
const read = path => readFileSync(new URL(path,import.meta.url),"utf8");
test("permission review is optional and records only completion, not grants or personal data",()=>{
 const records=new Map();
 const storage={setItem:(k,v)=>records.set(k,v),getItem:k=>records.get(k)};
 assert.equal(hasReviewedParentPermissions(storage),false);
 assert.equal(recordParentPermissionReview(storage),true);
 assert.equal(hasReviewedParentPermissions(storage),true);
 assert.deepEqual([...records],[[parentPermissionReviewKey,"true"]]);
});
test("Android native prompts run automatically only after sign-in agreement",()=>{
 const source=read("../pages/auth/Login.jsx");
 assert.ok(source.includes("recordParentLegalAgreement(localStorage, checked)"));
 assert.ok(source.includes('Capacitor.getPlatform() === "android"'));
 assert.ok(source.includes("setPermissionPending(true)"));
 assert.ok(source.includes("await requestAutomaticParentPermissions"));
 assert.ok(source.includes("recordParentPermissionReview(localStorage)"));
 assert.ok(source.includes("const canContinue = accepted && !permissionPending"));
});
test("only location and notifications use runtime prompts; contacts use selected-row access",()=>{
 const view=read("../components/OnboardingPermissions.jsx");
 const helper=read("./parentPermissionReview.js");
 assert.match(helper,/location.requestLocation\(\)/);
 assert.match(helper,/push.requestPermissions\(\)/);
 assert.match(view,/Contacts are only accessed when you select a contact/);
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
test("native push registration waits for actual parent sign-in and never re-prompts automatically",()=>{
 const app=read("../App.jsx");
 assert.ok(app.includes("if (showOnboarding) return;"));
 assert.ok(app.includes("if (cancelled || nativeBusy || !hasParentSession()) return;"));
 assert.ok(app.includes("const permission = await PushNotifications.checkPermissions()"));
 assert.ok(!app.includes("requestExplainedPushPermission"));
});
test("Parent releases retain the pinned Firebase provider and single native Back handler",()=>{
 const gradle=read("../../android/app/build.gradle");
 const versionCode = Number(gradle.match(/versionCode\s+(\d+)/)?.[1]); assert.ok(Number.isInteger(versionCode) && versionCode >= 19);
 assert.equal(gradle.match(/versionName\s+"([^"]+)"/)?.[1], versionCode + ".0");
 assert.match(gradle,/loadPinnedParentFirebase/);
 assert.match(read("../../android/app/src/main/AndroidManifest.xml"),/ParentFirebaseInitProvider/);
 assert.match(gradle,/enableSplit = false/);
 assert.match(gradle,/verifyParentFirebaseBundle/);
 assert.match(read("../../android/app/src/main/java/com/asan/parent/MainActivity.java"),/registerPlugin\(ParentPermissionsPlugin.class\)/);
});

test("native prompts run automatically one at a time, and denial does not stop progress",async()=>{
 const calls=[];
 await requestAutomaticParentPermissions({location:{checkLocation:async()=>{calls.push("check location");return {granted:false}},requestLocation:async()=>{calls.push("request location");throw Error("denied")}},push:{checkPermissions:async()=>{calls.push("check push");return {receive:"prompt"}},requestPermissions:async()=>{calls.push("request push");return {receive:"denied"}}}});
 assert.deepEqual(calls,["check location","request location","check push","request push"]);
});
test("already granted and previously denied notifications are never re-prompted",async()=>{
 for (const receive of ["granted","denied"]) await requestAutomaticParentPermissions({location:{checkLocation:async()=>({granted:true}),requestLocation:async()=>assert.fail("duplicate location")},push:{checkPermissions:async()=>({receive}),requestPermissions:async()=>assert.fail("duplicate push")}});
});
test("unmounted onboarding cannot start another native permission request",async()=>{
 let active=true;
 await requestAutomaticParentPermissions({location:{checkLocation:async()=>({granted:false}),requestLocation:async()=>{active=false}},push:{checkPermissions:async()=>assert.fail("unmounted check")},isActive:()=>active});
});
