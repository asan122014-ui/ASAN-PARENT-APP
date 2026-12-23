import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {schoolQuoteRemainingSeconds as remaining,formatSchoolQuoteCountdown as format} from "./schoolQuoteTimer.js";
const now=Date.parse("2030-01-10T00:00:00Z"),expiry=new Date(now+900000).toISOString();
test("countdown follows exact server expiry and rolls through seconds and minutes",()=>{
 assert.equal(format(remaining(expiry,now)),"15:00");
 assert.equal(format(remaining(expiry,now+1000)),"14:59");
 assert.equal(format(remaining(expiry,now+899999)),"00:01");
 assert.equal(format(remaining(expiry,now+900000)),"00:00");
 assert.equal(remaining(expiry,now+999999),0);
});
test("background time is counted and missing or invalid expirations fail closed",()=>{
 assert.equal(format(remaining(expiry,now+450000)),"07:30");
 for (const value of [null,undefined,"", "invalid",123]) assert.equal(remaining(value,now),0);
 assert.equal(remaining(expiry,NaN),0);
 assert.equal(remaining(expiry,now-80000),900);
});
test("expiry returns to first booking step but never discards a submission already in flight",()=>{
 const source=readFileSync(new URL("../pages/main/BookRide.jsx",import.meta.url),"utf8");
 assert.match(source,/if \(step !== 2\) return;/);
 assert.match(source,/remaining === 0 && !submissionInFlight\.current/);
 assert.match(source,/visibilitychange", tick/);
 assert.match(source,/if \(!schoolQuoteRemainingSeconds\(quote\?\.quote\?\.expiresAt\)\) \{ expireQuote\(\); return; \}/);
 assert.match(source,/const expireQuote = useCallback\(\(\) => \{[\s\S]*?setQuote\(null\);[\s\S]*?setStep\(1\)/);
 assert.match(source,/role="timer" aria-live="off"/);
 assert.match(source,/disabled=\{loading \|\| quoteSeconds <= 0/);
});
