import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {paymentDriverIdentity} from "./paymentDriverIdentity.js";
test("payment driver identity displays the verified assigned driver only",()=>{
 const booking={assignedDriverId:"ASAN-ABC123"};
 assert.deepEqual(paymentDriverIdentity(booking,{driverId:"ASAN-ABC123",name:" Fictional Captain "}),{driverId:"ASAN-ABC123",name:"Fictional Captain"});
 assert.deepEqual(paymentDriverIdentity(booking,{driverId:"ASAN-XYZ987",name:"Unrelated Captain"}),{driverId:"ASAN-ABC123",name:"Name unavailable"});
 assert.deepEqual(paymentDriverIdentity(booking,null),{driverId:"ASAN-ABC123",name:"Name unavailable"});
 assert.deepEqual(paymentDriverIdentity({},null),{driverId:"Waiting for acceptance",name:"Not assigned"});
});
test("payment summary has separate driver name and id and accurately labels coupons",()=>{
 const source=readFileSync(new URL("../pages/main/BookingPayment.jsx",import.meta.url),"utf8");
 assert.match(source,/Driver ASAN ID:<\/b> \{driverIdentity.driverId\}/);
 assert.match(source,/Driver name:<\/b> \{driverIdentity.name\}/);
 assert.doesNotMatch(source,/Original monthly booking payment · paid/);
 assert.match(source,/waived \? "COUPON APPLIED" : "PAID"/);
});
