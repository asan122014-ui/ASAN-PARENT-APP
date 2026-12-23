import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

test("both driver paths have native button semantics, distinct selected state, and original choice values",()=>{
 const source=readFileSync(new URL("../pages/main/BookRide.jsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../pages/main/ParentBookRide.css",import.meta.url),"utf8");
 assert.match(source,/role="group" aria-label="Choose your driver path"/);
 assert.match(source,/title="I already have a driver"[^\n]*selected=\{driverChoice === "existing"\}[^\n]*setDriverChoice\("existing"\)/);
 assert.match(source,/title="I need a new driver"[^\n]*selected=\{driverChoice === "new"\}[^\n]*setDriverChoice\("new"\)/);
 assert.match(source,/<button type="button" className="parent-book-ride__driver-option" aria-pressed=\{selected\} disabled=\{disabled\}/);
 assert.match(source,/selected \? <CheckCircle2 size=\{22\}\/> : <ArrowRight/);
 assert.match(css,/\.parent-book-ride__driver-option[\s\S]*?min-height: 76px;/);
 assert.match(css,/\.parent-book-ride__driver-option\[aria-pressed="true"\][\s\S]*?background: #fff2b1;/);
 assert.match(css,/grid-template-columns: 40px minmax\(0,1fr\) 24px/);
});
