import test from "node:test";
import assert from "node:assert/strict";
import { isCurrentBooking } from "./bookingVisibility.js";
import { selectHomeRenewals, getHomePaymentAction } from "./homeRenewal.js";
import { notificationDestination } from "./notificationDestination.js";

const n = new Date("2026-12-11T08:00:00Z").getTime();
const oid = value => value.toString(16).padStart(24, "0");
const ended = (i, change={}) => ({
  _id: oid(i), status:"active", paidAt:"2026-11-11T08:00:00Z", assignedDriverId:"ASAN-TEST",
  serviceEndsAt:"2026-12-11T08:00:00Z", childId:oid(100), child:{name:"Test Rider",school:"Example School"},
  ...change
});
test("Home shows renewal at service end even when the worker hasn't marked it expired",()=>{
  const booking = ended(1);
  assert.deepEqual(selectHomeRenewals([booking],n-1),[]);
  assert.deepEqual(selectHomeRenewals([booking],n),[booking]);
  assert.equal(isCurrentBooking(booking,n),false);
  assert.deepEqual(selectHomeRenewals([ended(2,{status:"expired"})],n).map(b=>b._id),[oid(2)]);
});

test("old service receipts and opted-out or unpaid rides don't create a payment prompt",()=>{
  const old=ended(1,{status:"expired",serviceEndsAt:"2026-11-10T08:00:00Z"});
  const optedOut=ended(2,{renewalDecision:"end"});
  const unpaid=ended(3,{paidAt:null,childId:oid(200),child:{name:"Other",school:"School"}});
  const noDriver=ended(4,{assignedDriverId:"",childId:oid(201),child:{name:"Other Two",school:"School"}});
  assert.deepEqual(selectHomeRenewals([old,optedOut,unpaid,noDriver],n),[]);
});

test("already-created or cancelled renewals aren't duplicated on the old ride",()=>{
  const booking=ended(1);
  for(const status of ["awaiting_payment","active","cancelled"]){
    const successor={_id:oid(2),renewedFromBookingId:booking._id,status};
    assert.deepEqual(selectHomeRenewals([booking,successor],n),[]);
  }
});

test("a pending replacement suppresses only overlapping children, including older snapshots",()=>{
  const source=ended(1);
  const replacement={_id:oid(9),status:"awaiting_payment",child:{name:"  TEST Rider ",school:"example school"}};
  const other=ended(2,{paidAt:null,couponAppliedAt:"2026-11-30",childId:{_id:oid(115)},child:{name:"Different Rider",school:"Example School"}});
  assert.deepEqual(selectHomeRenewals([source,replacement,other],n),[other]);
});

test("only the newest ended month for a child is offered",()=>{
  const old=ended(1,{serviceEndsAt:"2026-11-10T08:00:00Z"});
  const fresh=ended(2);
  assert.deepEqual(selectHomeRenewals([old,fresh],n),[fresh]);
});

test("pending renewal uses the same existing checkout as its notification",()=>{
  const pending={_id:oid(2),status:"awaiting_payment",renewedFromBookingId:oid(1)};
  const link=getHomePaymentAction(pending);
  assert.equal(link.label,"Pay renewal");
  assert.equal(link.to,notificationDestination({meta:{bookingId:pending._id}}));
  assert.equal(getHomePaymentAction({...pending,paymentId:{status:"PAID"}}).label,"View payment and service dates");
  assert.equal(getHomePaymentAction({...pending,renewedFromBookingId:null}).label,"Pay monthly price");
  assert.equal(getHomePaymentAction({...pending,_id:"bad/route"}),null);
});
