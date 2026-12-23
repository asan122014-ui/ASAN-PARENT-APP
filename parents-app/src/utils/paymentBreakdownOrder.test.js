import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
test("monthly ride subtotal follows every charge and precedes the confirmed payment total",()=>{
 const source = readFileSync(new URL("../pages/main/BookingPayment.jsx",import.meta.url),"utf8");
 const start = source.indexOf("<span>Transport charge</span>");
 const end = source.indexOf("details.locationPayments?.length > 0",start);
 assert.ok(start >= 0 && end > start);
 const section=source.slice(start,end);
 const labels=["Transport charge","Additional child charge","Platform fee","Tax","Discount","Ride subtotal","Covered by coupon"];
 const positions=labels.map(label=>section.indexOf(label));
 assert.ok(positions.every((position,index)=>position>=0&&(index===0||position>positions[index-1])));
 assert.match(section,/money\(monthlyQuote\?\.rideSubtotal\)/);
 assert.match(section,/money\(waived \? booking.waivedAmount : monthlyRide\?\.amountPaid \|\| payment\?\.amount\)/);
});
