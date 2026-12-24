import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {isValidPreferredStartDate} from "./preferredStartDate.js";
test("preferred start date must be a real calendar date",()=>{
 for (const value of [undefined,null,"","2026-02-29","2026-02-30","2026-04-31","2026-13-01","2026-12-00","0000-01-01","2026-1-01","2026-12-23T00:00:00Z",123]) assert.equal(isValidPreferredStartDate(value),false,String(value));
 for (const value of ["2028-02-29","2026-12-23","2027-01-01"]) assert.equal(isValidPreferredStartDate(value),true);
});
test("both driver paths require an explicit date before sending the request",()=>{
 const source=readFileSync(new URL("../pages/main/BookRide.jsx",import.meta.url),"utf8");
 assert.match(source,/<NativePickerField type="date" required value=\{startDate\}/);
 assert.match(source,/!selectedServicePeriod && <p id="preferred-start-date-hint"/);
 assert.match(source,/if \(!isValidPreferredStartDate\(startDate\)\) \{ setError/);
 assert.match(source,/disabled=\{loading \|\| quoteSeconds <= 0 \|\| !driverChoice \|\| !isValidPreferredStartDate\(startDate\)/);
 assert.match(source,/requestedDriverId: driverId, startDate/);
});
