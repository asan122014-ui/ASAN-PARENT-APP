import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {canReplaceDriverRequest,replacementDetails,isReplacementDriverAllowed,withdrawForDriverReplacement} from "./driverReplacement.js";
const id="a".repeat(24);
const current={_id:id,status:"awaiting_driver",requestedDriverId:"ASAN-ABC123",startDate:"2027-01-20T00:00:00Z",children:[{name:"Fictional Child",age:9,school:"Fixture"}],route:{pickup:"A",dropoff:"B",pickupCoordinates:{lat:1,lng:2},dropoffCoordinates:{lat:3,lng:4}},quote:{vehicleType:"AUTO"}};
test("only unpaid awaiting requests offer replacement",()=>{
 assert.equal(canReplaceDriverRequest(current),true);
 assert.equal(canReplaceDriverRequest({...current,status:"driver_searching"}),true);
 for(const change of [{status:"active"},{status:"awaiting_payment"},{status:"cancelled"},{paidAt:"2026-12-23"},{paymentId:"paid"},{couponAppliedAt:"2026-12-23"},{driverRequestId:{status:"Cancelled"}}]) assert.equal(canReplaceDriverRequest({...current,...change}),false);
});
test("withdrawal must be server confirmed; replacement preserves inputs, not old driver or price",async()=>{
 const cancelled={...current,status:"cancelled"};
 const saved=await withdrawForDriverReplacement({put:async path=>{assert.equal(path,`/bookings/mine/${id}/cancel`);return {data:{success:true,data:cancelled}}}},id);
 const details=replacementDetails(saved,Date.parse("2026-12-23"));
 assert.equal(details.previousDriverId,"ASAN-ABC123");
 assert.equal(details.driverId,"");assert.equal(details.driverChoice,"");
 assert.equal(details.startDate,"2027-01-20");assert.equal(details.vehicleType,"AUTO");
 assert.equal(details.children[0].name,"Fictional Child");assert.equal(details.route.distanceMeters,null);
 assert.equal(replacementDetails(current),null);
 assert.equal(replacementDetails(cancelled,Date.parse("2027-03-01")).startDate,"");
 await assert.rejects(withdrawForDriverReplacement({put:async()=>({data:{success:true,data:current}})},id),/not confirmed/);
 await assert.rejects(withdrawForDriverReplacement({put:async()=>{throw new Error("Network error")}},id),/Network error/);
 assert.equal(isReplacementDriverAllowed(" asan-abc123 ","ASAN-ABC123"),false);
 assert.equal(isReplacementDriverAllowed("ASAN-XYZ123","ASAN-ABC123"),true);
});
test("booking and dashboard require withdrawal before reopening driver choice",()=>{
 const book=readFileSync(new URL("../pages/main/BookRide.jsx",import.meta.url),"utf8");
 const home=readFileSync(new URL("../pages/main/CurrentBookings.jsx",import.meta.url),"utf8");
 assert.match(book,/await withdrawForDriverReplacement\(API, bookingId\)[\s\S]*?setStep\(2\)/);
 assert.match(book,/if \(remaining > 0\)[\s\S]*?else \{ setQuote\(null\)/);
 assert.match(home,/await withdrawForDriverReplacement\(API, bookingId\)[\s\S]*?navigate\(`\/book-ride\?from=/);
});
