import test from 'node:test';
import assert from 'node:assert/strict';
import {bookingStatus} from './bookingStatus.js';
test('nearby broadcast status does not imply a single selected Captain or admin assignment',()=>{
 const request={dispatchMode:'nearby',matchingStatus:'Offered'};
 assert.equal(bookingStatus({status:'driver_searching',driverRequestId:request}).title,'Waiting for a nearby Captain');
 assert.match(bookingStatus({status:'driver_searching',driverRequestId:request}).detail,/first Captain/);
 assert.equal(bookingStatus({status:'driver_searching',driverRequestId:{...request,matchingStatus:'Exhausted'}}).title,'No Captain accepted');
 assert.match(bookingStatus({status:'awaiting_payment',driverRequestId:{...request,matchingStatus:'Accepted'}}).title,/payment/i);
 assert.equal(bookingStatus({status:'driver_searching',driverRequestId:{matchingStatus:'Offered'}}).title,'Waiting for driver');
});
