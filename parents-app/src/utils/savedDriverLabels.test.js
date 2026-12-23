import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { savedDriverLabels } from "./savedDriverLabels.js";
test("saved driver labels use verified names, retain raw ids and deduplicate",()=>{
  assert.deepEqual(savedDriverLabels([" asan-abc123 ","ASAN-ABC123","ASAN-XYZ123","fake"],[{driverId:"ASAN-ABC123",name:" Fictional Captain "},{driverId:"ASAN-ZYX987",name:"Other Captain"}]),[
    {id:"ASAN-ABC123",name:"Fictional Captain",label:"ASAN-ABC123 (Fictional Captain)"},
    {id:"ASAN-XYZ123",name:"",label:"ASAN-XYZ123"},
    {id:"ASAN-ZYX987",name:"Other Captain",label:"ASAN-ZYX987 (Other Captain)"}
  ]);
});
test("missing names never invent a name and manual ID selection remains possible",()=>{
  assert.deepEqual(savedDriverLabels(["ASAN-ABC123"],null),[{id:"ASAN-ABC123",name:"",label:"ASAN-ABC123"}]);
  const source=readFileSync(new URL("../pages/main/BookRide.jsx",import.meta.url),"utf8");
  assert.match(source,/API.get\("\/bookings\/saved-drivers"/);
  assert.match(source,/onClick=\{\(\) => setDriverId\(id\)\}/);
  assert.match(source,/requestedDriverId: driverId/);
  assert.match(source,/Name unavailable/);
});
