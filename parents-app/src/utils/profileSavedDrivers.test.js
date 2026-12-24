import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { savedDriverLabels, assignedChildrenForDriver } from "./savedDriverLabels.js";

const profile = readFileSync(new URL("../pages/main/Profile.jsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../pages/main/ParentProfile.css", import.meta.url), "utf8");

test("saved driver names come only from authenticated parent-scoped lookup, one popup per selected ID", () => {
  assert.match(profile, /API\.get\("\/bookings\/saved-drivers", \{ signal: controller\.signal, timeout: 10000 \}\)/);
  assert.match(profile, /driverRows\.parentId === parent\._id \? driverRows\.rows : \[\]/);
  assert.match(profile, /savedDriverLabels\(savedDrivers\(parent\), verifiedRows\)/);
  assert.match(profile, /if \(!canEdit \|\| !parent\._id \|\| instituteManaged\) return;/);
  assert.match(profile, /setSelectedDriverId\(id\); open\("driver"\)/);
  assert.match(profile, /drivers\.find\(\(\{ id \}\) => id === selectedDriverId\)/);
  assert.match(profile, /screen === "driver" && selectedDriver && <Dialog/);
  assert.match(profile, /<dt>Driver name<\/dt><dd>\{selectedDriver\.name/);
  assert.match(profile, /<dt>Driver ASAN ID<\/dt><dd>\{selectedDriver\.id/);
  assert.match(profile, /return \(\) => \{ active = false; controller\.abort\(\); \}/);
  const rows = savedDriverLabels(["ASAN-ABC123", "ASAN-XYZ789"], [
    { driverId: "ASAN-ABC123", name: "First driver", phone: "private data" },
    { driverId: "ASAN-XYZ789", name: "Second driver", email: "private data" }
  ]);
  assert.deepEqual(rows.find(({id}) => id === "ASAN-XYZ789"), {
    id: "ASAN-XYZ789", name: "Second driver", label: "ASAN-XYZ789 (Second driver)"
  });
  assert.deepEqual(rows.find(({id}) => id === "ASAN-ABC123"), {
    id: "ASAN-ABC123", name: "First driver", label: "ASAN-ABC123 (First driver)"
  });
});

test("account actions remain side by side without bypassing existing confirmations", () => {
  assert.match(css, /\.parent-profile__account-actions\s*\{[^}]*display: grid; grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(profile, /parent-profile__sign-out" onClick=\{\(\) => open\("logout"\)\}/);
  assert.ok(profile.includes('parent-profile__delete-account" onClick={() => open("delete")}'));
  assert.doesNotMatch(profile, /profile-delete-note|This can(?:'|\u2019)t be undone\./);
  assert.ok(profile.includes('<ParentAccountDeleteDialog onClose={dismiss} />'));
  assert.match(css, /\.parent-profile__sign-out,\s*\.parent-profile__delete-account\s*\{[^}]*min-height: 48px/);
});

test("driver popup and profile map use the shared local dialog dismiss, not tab history", () => {
  assert.match(profile, /window\.addEventListener\("asan:android-back", onBack, true\)/);
  assert.match(profile, /event\.detail\?\.handle\?\.\(\)/);
  assert.ok(profile.includes('screen === "map" && <ProfileMapOverlay onDismiss={dismiss}>'));
  assert.ok(profile.includes('onBack={dismiss} onConfirm={confirmLocation}'));
  assert.ok(profile.includes('data-profile-home-map'));
  assert.ok(profile.includes('document.body'));
  const mapOverlay = profile.slice(profile.indexOf("function ProfileMapOverlay"), profile.indexOf("function SettingsRow"));
  assert.doesNotMatch(mapOverlay, /<dialog|\.showModal\(/);
  assert.ok(mapOverlay.includes('window.addEventListener("asan:android-back", onBack, true)'));
  assert.ok(mapOverlay.includes('consumeProfileMapBack(event, dismissRef.current)'));
  assert.match(profile, /<Dialog key="driver" title="Saved driver details" onDismiss=\{dismiss\}/);
});

test("assigned children match the selected public driver ID and current authenticated parent only", () => {
  const records = [
    { _id:"one",parentId:"parent1",driverId:"ASAN-ABC123",name:"Asha" },
    { _id:"two",parentId:"parent1",driverId:"asan-abc123",name:"Bala" },
    { _id:"three",parentId:"parent1",driverId:"ASAN-OTHER1",name:"Other driver" },
    { _id:"four",parentId:"parent2",driverId:"ASAN-ABC123",name:"Other family" },
    { _id:"five",parentId:"parent1",driverId:"",name:"Unassigned" },
    { _id:"six",parentId:"parent1",driverId:"ASAN-ABC123",name:"Inactive",isActive:false },
    { _id:"seven",parentId:"parent1",driverId:"ASAN-ABC123",name:"Deleted",deletedAt:"yesterday" },
    { _id:"one",parentId:"parent1",driverId:"ASAN-ABC123",name:"Duplicate" },
    { _id:"eight",driverId:"ASAN-ABC123",name:"Unknown parent" }
  ];
  assert.deepEqual(assignedChildrenForDriver(records,"parent1","ASAN-ABC123"), [{id:"one",name:"Asha"},{id:"two",name:"Bala"}]);
  assert.deepEqual(assignedChildrenForDriver(records,"parent1","ASAN-NONE00"),[]);
  assert.deepEqual(assignedChildrenForDriver(records,"","ASAN-ABC123"),[]);
  assert.deepEqual(assignedChildrenForDriver(records,"parent1",""),[]);
  assert.deepEqual(assignedChildrenForDriver(null,"parent1","ASAN-ABC123"),[]);
});

test("driver dialog fetches fresh children only for signed-in parent, handles loading and failure distinctly", () => {
  assert.ok(profile.includes('if (screen !== "driver" || !canEdit || instituteManaged || !parent._id || !selectedDriverId) return;'));
  assert.ok(profile.includes('API.get(`/children/parent/${encodeURIComponent(parentId)}`'));
  assert.ok(profile.includes('assignedChildrenForDriver(data.data, parentId, driverId)'));
  assert.ok(profile.includes('assignedChildren.parentId === String(parent._id)'));
  assert.ok(profile.includes('assignedChildren.driverId === selectedDriverId'));
  assert.ok(profile.includes("Assigned children"));
  assert.ok(profile.includes("No children assigned."));
  assert.ok(profile.includes("Couldn't load assigned children."));
});

test("Profile and Privacy share a protected deletion dialog without changing tabs", () => {
  const main = readFileSync(new URL("../pages/main/MainScreen.jsx", import.meta.url), "utf8");
  const privacy = readFileSync(new URL("../pages/main/Privacy.jsx", import.meta.url), "utf8");
  const deletion = readFileSync(new URL("../components/ParentAccountDeleteDialog.jsx", import.meta.url), "utf8");
  assert.doesNotMatch(main, /privacyDeleteShortcut|openDeleteOnEntry|onDeleteAccount=/);
  assert.ok(profile.includes('screen === "delete" && <ParentAccountDeleteDialog onClose={dismiss} />'));
  assert.ok(privacy.includes('showDeleteModal && <ParentAccountDeleteDialog onClose={() => setShowDeleteModal(false)} />'));
  assert.ok(deletion.includes('API.post("/parent/send-delete-otp")'));
  assert.ok(deletion.includes('const action = accountDeleteAction({'));
  assert.ok(deletion.includes('if (action === "request-code") { await sendDeleteCode(); return; }'));
  assert.ok(deletion.includes('if (action === "blocked") return;'));
  assert.ok(deletion.includes('API.delete("/parent/me", {data: {confirm:true, otp:deleteCode, challengeId:deleteChallenge}})'));
  assert.ok(deletion.includes('if (inFlight.current) return;'));
  assert.ok(deletion.includes('parentId.current'));
  assert.ok(deletion.includes('It cannot be undone.'));
  assert.ok(deletion.includes('Email verification is required to close your account.'));
  assert.ok(!deletion.includes('VITE_AWS_ACCOUNT_ACTIONS'));
  assert.equal((deletion.match(/API\.delete\(/g) || []).length, 1);
  assert.ok(deletion.includes('response.data?.success !== true'));
});

test("Profile map takes priority over main tab Back even during mount", () => {
  const main = readFileSync(new URL("../pages/main/MainScreen.jsx", import.meta.url), "utf8");
  const guard = main.indexOf('document.querySelector("[data-profile-home-map]")');
  const history = main.indexOf("getPreviousTab();", guard);
  assert.ok(guard > 0 && history > guard);
  assert.ok(main.slice(guard, history).includes("event.preventDefault()"));
  assert.ok(main.slice(guard, history).includes("event.detail?.handle?.()"));
});
