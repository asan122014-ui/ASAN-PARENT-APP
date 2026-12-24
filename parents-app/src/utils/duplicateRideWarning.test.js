import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {existingChildRideNames,readBookingHistoryForWarning} from "./duplicateRideWarning.js";
const child=(name,school="Fixture School")=>({name,school,age:10});
test("warns only for matching children with an ongoing ride, including older snapshots",()=>{
  const now=Date.parse("2030-01-10T00:00:00Z");
  const bookings=[
    {status:"active",children:[child(" Asha ")]},
    {status:"awaiting_driver",child:child("Ravi")},
    {status:"cancelled",child:child("Cancelled")},
    {status:"expired",child:child("Expired")},
    {status:"active",serviceEndsAt:"2030-01-09",child:child("Ended")},
    {status:"active",child:child("Different","Another School")}
  ];
  assert.deepEqual(existingChildRideNames([child("Asha","fixture  school"),child("Ravi"),child("Cancelled"),child("Expired"),child("Ended"),child("Different")],bookings,now),["Asha","Ravi"]);
});
test("loads additional pages and refuses incomplete or repeated history",async()=>{
  let calls=0;
  const api={get:async(path,options)=>{assert.equal(path,"/bookings/mine");calls++;assert.deepEqual(options.params,calls===1?undefined:{cursor:"next"});return {data:calls===1?{success:true,data:[{status:"cancelled"}],pagination:{hasMore:true,nextCursor:"next"}}:{success:true,data:[{status:"active"}],pagination:{hasMore:false}}};}};
  assert.equal((await readBookingHistoryForWarning(api)).length,2);
  assert.equal(calls,2);
  await assert.rejects(readBookingHistoryForWarning({get:async()=>({data:{success:true,data:[],pagination:{hasMore:true,nextCursor:"same"}}})}),/Unable to check/);
  await assert.rejects(readBookingHistoryForWarning({get:async()=>({data:{success:false}})}),/Unable to check/);
  await assert.rejects(readBookingHistoryForWarning({get:async()=>({data:{success:true,data:[]}})}),/Unable to check/);
});
test("preview confirmation never removes server conflict protection or posts a booking",()=>{
  const source=readFileSync(new URL("../pages/main/BookRide.jsx",import.meta.url),"utf8");
  assert.match(source,/if \(!confirmed\) \{[\s\S]*?existingChildRideNames[\s\S]*?setDuplicateWarning\(\{names\}\); return;/);
  assert.match(source,/onContinue=\{\(\) => getQuote\(null, true\)\}/);
  assert.match(source,/BOOKING_CHILD_OVERLAP"\) setDuplicateWarning\(\{ conflict: true \}\)/);
  const modal=readFileSync(new URL("../components/DuplicateRideWarning.jsx",import.meta.url),"utf8");
  assert.match(modal,/conflict\?onViewExisting:onContinue/);
  assert.doesNotMatch(modal,/API\.post|booking-payments/);
});
