import test from "node:test";
import assert from "node:assert/strict";
import {schoolServicePeriod,servicePeriodLabel} from "./schoolServicePeriod.js";
import {bookingStatus} from "./bookingStatus.js";
test("monthly ride period follows calendar start date, including month-end and leap year",()=>{
 for(const [start,end] of [["2026-12-23","2027-01-23"],["2027-01-31","2027-02-28"],["2028-01-31","2028-02-29"]]){
  const period=schoolServicePeriod(start);
  assert.equal(period.startsAt.toISOString().slice(0,10),start);
  assert.equal(period.endsAt.toISOString().slice(0,10),end);
 }
 assert.equal(schoolServicePeriod(null),null);
});
test("prepaid future service is scheduled, not active, until selected date",()=>{
 const booking={status:"active",serviceStartsAt:"2027-01-10T00:00:00Z"};
 assert.equal(bookingStatus(booking,Date.parse("2027-01-09")).title,"Service scheduled");
 assert.equal(bookingStatus(booking,Date.parse("2027-01-10")).title,"Service active");
 assert.match(servicePeriodLabel("2027-01-10","2027-02-10"),/10 Jan 2027.*10 Feb 2027/);
});
