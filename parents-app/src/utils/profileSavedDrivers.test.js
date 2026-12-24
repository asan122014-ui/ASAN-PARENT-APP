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
  assert.match(profile, /parent-profile__delete-account" onClick=\{onDeleteAccount\} aria-describedby="profile-delete-note"/);
  assert.match(profile, /This can(?:'|\u2019)t be undone\./);
  assert.match(css, /\.parent-profile__sign-out,\s*\.parent-profile__delete-account\s*\{[^}]*min-height: 48px/);
});

test("driver popup and profile map use the shared local dialog dismiss, not tab history", () => {
  assert.match(profile, /window\.addEventListener\("asan:android-back", onBack, true\)/);
  assert.match(profile, /event\.detail\?\.handle\?\.\(\)/);
  assert.match(profile, /screen === "map" && <Dialog key="map" title="Choose home location" onDismiss=\{dismiss\} map/);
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
