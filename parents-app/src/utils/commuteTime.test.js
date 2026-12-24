import test from "node:test";
import assert from "node:assert/strict";
import {time24,timePartsFrom24} from "./commuteTime.js";
import {readFileSync} from "node:fs";
test("All 1440 native clock choices retain the exact HH:mm backend value",()=>{
 for(let h=0;h<24;h++) for(let m=0;m<60;m++) {const value=`${String(h).padStart(2,"0")}:${String(m).padStart(2,"0")}`;assert.equal(time24(timePartsFrom24(value)),value);}
});
test("Midnight, noon, blank and invalid input have correct semantics",()=>{
 assert.deepEqual(timePartsFrom24("00:00"),{hour:"12",minute:"00",period:"AM"});
 assert.deepEqual(timePartsFrom24("12:00"),{hour:"12",minute:"00",period:"PM"});
 assert.deepEqual(timePartsFrom24("", "PM"),{hour:"",minute:"",period:"PM"});
 assert.equal(time24(timePartsFrom24("25:00")),"");
});
test("Office and Tuition use the same required native clock as school; one-way retains return omission",()=>{
 const src=readFileSync(new URL("../pages/main/CommuteBooking.jsx",import.meta.url),"utf8");
 assert.match(src,/<RideTimeField label="Pickup time"[^>]*onChange=\{setPickupTime\}/);
 assert.match(src,/direction === "return" && <RideTimeField label="Return time"[^>]*onChange=\{setReturnTime\}/);
 assert.match(src,/<NativePickerField type="time" required aria-label=\{label\}/);
 const native=readFileSync(new URL("../components/NativePickerField.jsx",import.meta.url),"utf8");
 assert.match(native,/type=\{type\}/); assert.match(native,/step=\{type === "time" \? 60 : undefined\}/);
 assert.match(src,/returnTime: direction === "return" \? time24\(returnTime\) : null/);
});

test("Office and Tuition require explicit start date and matching quoted service period",()=>{
 const src=readFileSync(new URL("../pages/main/CommuteBooking.jsx",import.meta.url),"utf8");
 assert.match(src,/const \[startDate, setStartDate\] = useState\(""\)/);
 assert.match(src,/<NativePickerField aria-label="Preferred start date" type="date" required min=\{indiaToday\(\)\}/);
 assert.match(src,/estimate.startDate !== startDate/);
 assert.match(src,/fare.startDate !== startDate/);
 assert.match(src,/Service &amp; billing period/);
 const css=readFileSync(new URL("../pages/main/ParentCommuteBooking.css",import.meta.url),"utf8");
 assert.match(css,/rider-contact \.commute-booking__field input:focus \{[\s\S]*?border-bottom:0; outline:none;[\s\S]*?box-shadow:none/);
});
