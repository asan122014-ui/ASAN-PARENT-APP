import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {canReplaceDriverRequest,replacementDetails,isReplacementDriverAllowed,withdrawForDriverReplacement,requestDriverIdentity,quoteReplacement} from "./driverReplacement.js";
const id="a".repeat(24);
const current={_id:id,status:"awaiting_driver",requestedDriverId:"ASAN-ABC123",startDate:"2027-01-20T00:00:00Z",children:[{name:"Fictional Child",age:9,school:"Fixture"}],route:{pickup:"A",dropoff:"B",pickupCoordinates:{lat:1,lng:2},dropoffCoordinates:{lat:3,lng:4}},quote:{vehicleType:"AUTO"}};
test("only unpaid awaiting requests offer replacement",()=>{
 assert.equal(canReplaceDriverRequest(current),true);
 assert.equal(canReplaceDriverRequest({...current,status:"driver_searching"}),true);
 for(const change of [{status:"active"},{status:"awaiting_payment"},{status:"cancelled"},{paidAt:"2026-12-23"},{paymentId:"paid"},{couponAppliedAt:"2026-12-23"},{driverRequestId:{status:"Cancelled"}}]) assert.equal(canReplaceDriverRequest({...current,...change}),false);
});
test("withdrawal must be server confirmed; replacement preserves inputs, not old driver or price",async()=>{
 const cancelled={...current,status:"cancelled"};
 const saved=await withdrawForDriverReplacement({put:async path=>{assert.equal(path,`/bookings/mine/${id}/cancel`);return {data:{success:true,data:cancelled,removedChildIds:[]}}}},id);
 const details=replacementDetails(saved,Date.parse("2026-12-23"));
 assert.equal(details.previousDriverId,"ASAN-ABC123");
 assert.equal(details.driverId,"");assert.equal(details.driverChoice,"");
 assert.equal(details.startDate,"2027-01-20");assert.equal(details.vehicleType,"AUTO");
 assert.equal(details.children[0].name,"Fictional Child");assert.equal(details.route.distanceMeters,null);
 assert.equal(replacementDetails(current),null);
 assert.equal(replacementDetails(cancelled,Date.parse("2027-03-01")).startDate,"");
 await assert.rejects(withdrawForDriverReplacement({put:async()=>({data:{success:true,data:current,removedChildIds:[]}})},id),/not confirmed/);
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

test("keep mode retains pending request and rejects accepted or paid requests",()=>{
 const details=replacementDetails(current,Date.parse("2026-12-23"),{keepCurrent:true});
 assert.equal(details.previousDriverId,"ASAN-ABC123");
 assert.equal(details.startDate,"2027-01-20");
 assert.equal(details.route.distanceMeters,null);
 assert.equal(replacementDetails({...current,status:"awaiting_payment"},Date.parse("2026-12-23"),{keepCurrent:true}),null);
 assert.equal(replacementDetails({...current,paymentId:"payment"},Date.parse("2026-12-23"),{keepCurrent:true}),null);
});

test("fresh replacement quote has no cached price or booking identifier",async()=>{
 const details=replacementDetails(current,Date.parse("2026-12-23"),{keepCurrent:true});
 details.route.pickupTime="07:30";details.route.schoolPickupTime="15:30";
 const fresh={quote:{expiresAt:"2027-01-20T00:15:00Z"},route:{distanceKm:2,distanceMeters:2000}};
 const response=await quoteReplacement({post:async(path,body)=>{
   assert.equal(path,"/bookings/quote");assert.equal(body.children[0].name,"Fictional Child");
   assert.equal(body.route.distanceMeters,null);
   assert.equal(body.quote,undefined);assert.equal(body.bookingId,undefined);
   return {data:{success:true,data:fresh}};
 }},details);
 assert.equal(response,fresh);
 await assert.rejects(quoteReplacement({post:async()=>({data:{success:false}})},details),/fresh monthly price/);
});

test("driver name must match selected driver from server verified labels",()=>{
 assert.deepEqual(requestDriverIdentity(current,[{driverId:"ASAN-ZZZ111",name:"Wrong"},{driverId:"ASAN-ABC123",name:"Verified Captain"}]),{driverId:"ASAN-ABC123",name:"Verified Captain",label:"ASAN-ABC123 (Verified Captain)"});
 assert.equal(requestDriverIdentity(current,[{driverId:"ASAN-ZZZ111",name:"Wrong"}]).name,"");
 assert.equal(requestDriverIdentity({...current,assignedDriverId:"ASAN-ZZZ111"},[{driverId:"ASAN-ABC123",name:"Old Captain"}]).name,"");
});

test("keep browse opens direct quote but never sends while old request remains",()=>{
 const book=readFileSync(new URL("../pages/main/BookRide.jsx",import.meta.url),"utf8");
 const home=readFileSync(new URL("../pages/main/CurrentBookings.jsx",import.meta.url),"utf8");
 assert.match(book,/const fresh = await quoteReplacement[\s\S]*?setStep\(2\)/);
 assert.match(book,/if \(keptBookingId\) \{ setKeepConfirm\(true\); return; \}[\s\S]*?API\.post\("\/bookings\/request"/);
 assert.match(book,/await withdrawForDriverReplacement\(API, keptBookingId\);[\s\S]*?setKeptBookingId\(""\)/);
 assert.match(book,/Keep and choose another driver/);
 assert.match(home,/&replaceDriver=keep/);
});
test("replacement validates the canonical child-preserving cancellation result without alternate requests",async()=>{
 const calls=[];
 await assert.rejects(withdrawForDriverReplacement({put:async path=>{calls.push(path);throw Error("Unavailable")}},id),/Unavailable/);
 assert.deepEqual(calls,["/bookings/mine/"+id+"/cancel"]);
 await assert.rejects(withdrawForDriverReplacement({put:async()=>({data:{success:true,data:{...current,status:"cancelled"}}})},id),/not confirmed/i);
 await assert.rejects(withdrawForDriverReplacement({put:async()=>({data:{success:true,data:{...current,status:"cancelled"},removedChildIds:[id]}})},id),/not confirmed/i);
});