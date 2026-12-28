import test from "node:test";
import assert from "node:assert/strict";
import {schoolServicePeriod,servicePeriodLabel,serviceLastDateLabel} from "./schoolServicePeriod.js";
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
 assert.match(servicePeriodLabel("2027-01-10","2027-02-10"),/10 Jan 2027.*9 Feb 2027/);
});

test("monthly service date labels show the day before the exclusive cutoff across calendar boundaries",()=>{
 for(const [start,end,label] of [
  ["2026-12-30","2027-01-30","30 Dec 2026 - 29 Jan 2027"],
  ["2027-01-31","2027-02-28","31 Jan 2027 - 27 Feb 2027"],
  ["2028-01-31","2028-02-29","31 Jan 2028 - 28 Feb 2028"],
  ["2027-03-31","2027-04-30","31 Mar 2027 - 29 Apr 2027"],
  ["2027-04-30","2027-05-30","30 Apr 2027 - 29 May 2027"],
  ["2027-01-01","2027-02-01","1 Jan 2027 - 31 Jan 2027"],
 ]){
  const period=schoolServicePeriod(start);
  assert.equal(servicePeriodLabel(period.startsAt,period.endsAt),label);
  assert.equal(period.endsAt.toISOString().slice(0,10),end);
 }
});
test("inclusive service-date label uses IST, does not mutate timestamps and handles absent values",()=>{
 const cutoff=new Date("2027-01-29T18:30:00.000Z"); // midnight 30 January IST
 assert.equal(serviceLastDateLabel(cutoff),"29 Jan 2027");
 assert.equal(cutoff.toISOString(),"2027-01-29T18:30:00.000Z");
 assert.equal(serviceLastDateLabel(null),"Not available");
 assert.equal(serviceLastDateLabel("invalid"),"Not available");
});
