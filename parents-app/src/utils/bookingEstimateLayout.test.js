import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

test("road distance and estimated time share aligned bottom edges without fixed label height",()=>{
 const jsx=readFileSync(new URL("../pages/main/BookRide.jsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../pages/main/ParentBookRide.css",import.meta.url),"utf8");
 const block=jsx.match(/<div className="parent-book-ride__estimate-grid"[\s\S]*?<\/div>/)?.[0];
 assert.ok(block);
 assert.equal((block.match(/className="parent-book-ride__estimate-field/g)||[]).length,2);
 assert.equal((block.match(/routeLoading \? "Loading\.\.\."/g)||[]).length,2);
 assert.match(block,/Estimated road distance<\/span>[\s\S]*?route\.distanceKm\.toFixed\(3\)/);
 assert.match(block,/Estimated time<\/span>[\s\S]*?route\.durationMinutes/);
 assert.match(css,/\.parent-book-ride__estimate-grid\s*\{[\s\S]*?grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);[\s\S]*?align-items: stretch;/);
 assert.match(css,/\.parent-book-ride__estimate-field\s*\{[\s\S]*?flex-direction: column;[\s\S]*?min-width: 0;/);
 assert.match(css,/\.parent-book-ride__estimate-field \.parent-book-ride__field\s*\{\s*margin-top: auto;/);
});
