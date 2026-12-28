import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {closedCaptainRequest} from './closedCaptainRequest.js';
import {bookingStatus} from './bookingStatus.js';
import {replacementDetails,requestDriverIdentity,withdrawForDriverReplacement,isReplacementDriverAllowed} from './driverReplacement.js';
import {parentNotificationAction} from './parentNotificationEntry.js';

const id='a'.repeat(24), driverRef='ASAN-ABC123';
const offer={driverRef,generation:1,disposition:'declined'};
const booking={_id:id,status:'awaiting_driver',driverRequestId:{status:'Pending',matchingStatus:'Exhausted',closedOffer:offer},children:[{name:'Fictional Child',school:'Fictional School',age:10}],route:{pickup:'A',dropoff:'B',pickupCoordinates:{lat:1,lng:2},dropoffCoordinates:{lat:3,lng:4}},quote:{vehicleType:'AUTO'},startDate:'2031-01-20T00:00:00.000Z'};

test('decline and expiry have distinct, accurate two-option statuses',()=>{
 assert.equal(closedCaptainRequest(booking).title,'Captain cancelled your request');
 assert.deepEqual(closedCaptainRequest(booking).expected,{generation:1,disposition:'declined'});
 const expired={...booking,driverRequestId:{...booking.driverRequestId,closedOffer:{...offer,disposition:'expired'}}};
 assert.equal(closedCaptainRequest(expired).title,'Captain request expired');
 assert.equal(bookingStatus(booking).title,'Captain cancelled your request');
 assert.equal(bookingStatus(expired).title,'Captain request expired');
 const legacy={...booking,driverRequestId:{...booking.driverRequestId,closedOffer:null}};
 assert.equal(closedCaptainRequest(legacy).title,'Captain request closed');
 assert.equal(closedCaptainRequest(legacy).expected,null);
});
test('paid, accepted, newly reissued, missing/foreign or already cancelled bookings do not expose closed-offer options',()=>{
 for(const change of [{status:'awaiting_payment'},{status:'active'},{status:'cancelled'},{paymentId:'paid'},{paidAt:'date'},{couponAppliedAt:'date'},{assignedDriverId:driverRef},{_id:'bad'},{driverRequestId:{...booking.driverRequestId,status:'Assigned'}},{driverRequestId:{...booking.driverRequestId,matchingStatus:'Offered'}}]) {
  assert.equal(closedCaptainRequest({...booking,...change}),null);
 }
});
test('closed-offer withdrawal requests the exact generation; refusal, incorrect ID or deleted child never count as success',async()=>{
 const calls=[];
 const success={data:{success:true,data:{...booking,status:'cancelled'},removedChildIds:[]}};
 await withdrawForDriverReplacement({put:async(path,body)=>{calls.push({path,body});return success;}},id,closedCaptainRequest(booking).expected);
 assert.deepEqual(calls,[{path:'/bookings/mine/'+id+'/cancel',body:{expectedClosedOffer:{generation:1,disposition:'declined'}}}]);
 await assert.rejects(withdrawForDriverReplacement({put:async()=>{throw Error('Current offer changed');}},id,closedCaptainRequest(booking).expected),/changed/);
 await assert.rejects(withdrawForDriverReplacement({put:async()=>({data:{success:true,data:{...booking,status:'cancelled',_id:'b'.repeat(24)},removedChildIds:[]}})},id,closedCaptainRequest(booking).expected),/not confirmed/i);
});
test('retry keeps saved details and blocks the previous verified Captain, including an admin-assigned offer',()=>{
 const admin={...booking,status:'cancelled',driverChoice:'new'};
 const pref= replacementDetails(admin,Date.parse('2030-12-29'));
 assert.equal(pref.previousDriverId,driverRef);assert.equal(pref.driverId,'');assert.equal(pref.children[0].name,'Fictional Child');
 assert.equal(isReplacementDriverAllowed(driverRef,pref.previousDriverId),false);
 assert.equal(isReplacementDriverAllowed('ASAN-ZYX321',pref.previousDriverId),true);
 assert.equal(requestDriverIdentity(booking).driverId,driverRef);
});
test('booking status and dashboard display exactly the two closed-offer actions while ordinary pending actions stay separate',()=>{
 for(const f of ['BookRide.jsx','CurrentBookings.jsx']){
  const src=readFileSync(new URL('../pages/main/'+f,import.meta.url),'utf8');
  assert.match(src,/aria-label="Closed Captain request actions"[\s\S]*?>Cancel request<\/button>[\s\S]*?>Retry with another Captain<\/button>/);
  assert.match(src,/!closedRequest &&/);
  assert.match(src,/asan:notification/);
 }
 assert.deepEqual(parentNotificationAction({notificationKey:'DIRECT_OFFER_DECLINED'}),{to:'/app?tab=home',label:'View your request'});
 assert.deepEqual(parentNotificationAction({notificationKey:'DIRECT_OFFER_EXPIRED'}),{to:'/app?tab=home',label:'View your request'});
});
