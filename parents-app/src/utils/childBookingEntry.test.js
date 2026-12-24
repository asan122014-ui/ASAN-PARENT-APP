import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import { childBookingAction, readSelectedChild, selectedChildBookingDetails, cancelKeepingSavedChildren, checkSelectedChildBooking, inspectSelectedChildBooking, readCurrentParentId } from "./childBookingEntry.js";
const a = "a".repeat(24), b = "b".repeat(24), c = "c".repeat(24);
const child = {_id:a,name:"Test Child",school:"Test School",age:12,grade:"6",parentId:c};
const pending = {_id:b,childId:{_id:a},childIds:[a],status:"awaiting_driver",driverRequestId:{status:"Pending"}};
test("selected child's booking status uses ID and distinguishes pending, assigned and terminal", () => {
  assert.deepEqual(childBookingAction(child, []), {kind:"book"});
  assert.deepEqual(childBookingAction(child, [pending]), {kind:"pending", bookingId:b, shared:false});
  assert.deepEqual(childBookingAction(child, [{...pending,childId:a,childIds:[]}]), {kind:"pending",bookingId:b,shared:false});
  assert.deepEqual(childBookingAction(child, [{...pending,status:"driver_searching",childId:null,childIds:[{_id:a}]}]), {kind:"pending",bookingId:b,shared:false});
  assert.deepEqual(childBookingAction(child, [{...pending,status:"awaiting_payment",driverRequestId:{status:"Assigned"},paymentId:null}]), {kind:"pending",bookingId:b,shared:false});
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
test("owned child lookup reuses the family route, validates exact ownership, fails closed",async()=>{
  const api={get:async(url)=>url===`/children/parent/${c}`?{data:{success:true,data:[child]}}:{data:{success:true,data:[pending],pagination:{hasMore:false}}}};
  assert.deepEqual(await checkSelectedChildBooking(api,a,{parentId:c}),{kind:"pending",bookingId:b,shared:false});
  await assert.rejects(readSelectedChild({get:async()=>({data:{success:true,data:[{...child,_id:b}]}})},a,{parentId:c}),/Unable/);
  await assert.rejects(readSelectedChild({get:async()=>({data:{success:true,data:[{...child,parentId:b}]}})},a,{parentId:c}),/ownership/);
  await assert.rejects(readSelectedChild({get:async()=>({data:{success:true,data:[child,child]}})},a,{parentId:c}),/Unable/);
  await assert.rejects(readSelectedChild(api,a),/Invalid/);
  await assert.rejects(checkSelectedChildBooking({get:async(url)=>url.includes("/children/")?{data:{success:true,data:[child]}}:{data:{success:false}}},a,{parentId:c}),/Unable/);
  assert.equal(readCurrentParentId({getItem:()=>JSON.stringify({_id:c})}),c);
  assert.throws(()=>readCurrentParentId({getItem:()=>null}),/parent account/);
});
test("fresh assigned profile proves active without depending on booking history",async()=>{
  let calls=[];
  const api={get:async(url)=>{
    calls.push(url);
    if(url!==`/children/parent/${c}`) throw Error("history unavailable");
    return {data:{success:true,data:[{...child,driverId:"ASAN-ABC123"}]}};
  }};
  assert.deepEqual(await checkSelectedChildBooking(api,a,{parentId:c}),{kind:"active"});
  assert.deepEqual(calls,[`/children/parent/${c}`]);
});
test("unassigned profile checks all pages from dashboard endpoint and passes exact selected record for booking",async()=>{
  let calls=[];
  const other={...child,_id:b,name:"Other Child"};
  const api={get:async(url,config)=>{
    calls.push([url,config]);
    if(url===`/children/parent/${c}`)return {data:{success:true,data:[other,child]}};
    if(!config.params)return {data:{success:true,data:[{...pending,childId:b,childIds:[b]}],pagination:{hasMore:true,nextCursor:"next"}}};
    assert.deepEqual(config.params,{cursor:"next"});
    return {data:{success:true,data:[],pagination:{hasMore:false}}};
  }};
  const result=await inspectSelectedChildBooking(api,a,{parentId:c});
  assert.deepEqual(result,{child,action:{kind:"book"}});
  assert.equal(calls.length,3);
  assert.equal(calls[1][0],"/bookings/mine");assert.equal(calls[1][1].params,undefined);
  await assert.rejects(inspectSelectedChildBooking({get:async url=>url.includes("/children/")?{data:{success:true,data:[child]}}:{data:{success:true,data:[]}}},a,{parentId:c}),/Unable/);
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

test("unassigned child offers Yes/No before opening the prefilled booking", () => {
  const source=readFileSync(new URL("../pages/main/Children.jsx",import.meta.url),"utf8");
  const block=source.slice(source.indexOf('if (result.kind === "book")'),source.indexOf('} else if (result.kind === "active")'));
  assert.ok(block.includes("showConfirm({"));
  assert.ok(block.includes('title: "No active ride requests"'));
  assert.ok(block.includes('confirmText: "Yes", cancelText: "No"'));
  assert.ok(block.includes('onConfirm: () => {'));
  assert.ok(block.indexOf("navigate(")>block.indexOf("onConfirm: () => {"));
  assert.equal(block.split("navigate(").length-1,1);
  assert.ok(source.includes("dialog.onConfirm;"));
  assert.ok(source.includes("closeDialog();"));
});
