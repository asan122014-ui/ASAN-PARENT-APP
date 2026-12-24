import test from "node:test";
import assert from "node:assert/strict";
import { childBookingAction, readSelectedChild, selectedChildBookingDetails, cancelKeepingSavedChildren, checkSelectedChildBooking } from "./childBookingEntry.js";
const a = "a".repeat(24), b = "b".repeat(24), c = "c".repeat(24);
const child = {_id:a,name:"Test Child",school:"Test School",age:12,grade:"6"};
const pending = {_id:b,childId:{_id:a},childIds:[a],status:"awaiting_driver",driverRequestId:{status:"Pending"}};
test("selected child's booking status uses ID and distinguishes pending, assigned and terminal", () => {
  assert.deepEqual(childBookingAction(child, []), {kind:"book"});
  assert.deepEqual(childBookingAction(child, [pending]), {kind:"pending", bookingId:b, shared:false});
  assert.deepEqual(childBookingAction(child, [{...pending, childIds:[a,c]}]), {kind:"pending",bookingId:b,shared:true});
  assert.deepEqual(childBookingAction(child, [{...pending,status:"cancelled"}]), {kind:"book"});
  assert.deepEqual(childBookingAction(child, [{...pending,status:"active"}]), {kind:"active"});
  assert.deepEqual(childBookingAction({...child,driverId:"ASAN-123456"},[]), {kind:"active"});
  assert.deepEqual(childBookingAction(child, [{...pending,childId:c,childIds:[c]}]), {kind:"book"});
});
test("ambiguous, multiple, or payment-bearing requests are never cancellable from child card", () => {
  assert.deepEqual(childBookingAction(child, [{...pending,paymentId:{_id:c}}]), {kind:"blocked"});
  assert.deepEqual(childBookingAction(child, [{...pending,status:"awaiting_payment"}]), {kind:"blocked"});
  assert.deepEqual(childBookingAction(child, [{...pending,childId:null,childIds:[],children:[child]}]), {kind:"blocked"});
  assert.deepEqual(childBookingAction(child, [pending,{...pending,_id:c}]), {kind:"blocked"});
  assert.throws(()=>childBookingAction(child,null), /verify/);
});
test("prefill only selected child's profile and route without any stale estimates or payment data", () => {
 const saved = selectedChildBookingDetails({...child,location:{lat:"17.3",lng:78.5},dropLocationCoords:{lat:17.4,lng:78.6},pickupLocation:"Home",dropoffLocation:"School",pickupTime:"07:30 AM",eveningPickup:"3:30 pm",routeDistance:9,activeBookingId:b});
 assert.deepEqual(saved.children,[{name:child.name,age:12,school:child.school,grade:"6",gender:"",section:""}]);
 assert.deepEqual(saved.route.pickupCoordinates,{lat:17.3,lng:78.5});
 assert.equal(saved.route.pickupTime,"07:30");assert.equal(saved.route.schoolPickupTime,"15:30");
 assert.equal(saved.route.distanceMeters,null);assert.equal(saved.driverId,"");
 assert.equal(saved.activeBookingId,undefined);
});
test("owned child lookup validates exact selected ID, booking history errors fail closed",async()=>{
  const api={get:async(url)=>url===`/children/single/${a}`?{data:{success:true,data:child}}:{data:{success:true,data:[pending]}}};
  assert.deepEqual(await checkSelectedChildBooking(api,a),{kind:"pending",bookingId:b,shared:false});
  await assert.rejects(readSelectedChild({get:async()=>({data:{success:true,data:{...child,_id:c}}})},a),/Unable/);
  await assert.rejects(checkSelectedChildBooking({get:async(url)=>url.includes("/children/")?{data:{success:true,data:child}}:{data:{success:false}}},a),/Unable/);
});
test("keep-profile cancellation uses canonical cancellation endpoint and validates preservation proof",async()=>{
  const result={_id:b,status:"cancelled"};
  let calls=0;
  assert.deepEqual(await cancelKeepingSavedChildren({put:async url=>{
    calls++;assert.equal(url,`/bookings/mine/${b}/cancel`);
    return {data:{success:true,data:result,removedChildIds:[]}};
  }},b),result); assert.equal(calls,1);
  await assert.rejects(cancelKeepingSavedChildren({put:async()=>({data:{success:true,data:result,removedChildIds:[a]}})},b),/not confirmed/);
  await assert.rejects(cancelKeepingSavedChildren({put:async()=>{throw Error("unsupported");}},b),/unsupported/);
});
