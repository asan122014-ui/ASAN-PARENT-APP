import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {androidBackDestination,shouldExitOnBack} from "./androidBackNavigation.js";

test("saved Home tab cannot cause booking, payment or tracking exits",()=>{
 const base={signedIn:true,activeTab:"home"};
 for (const pathname of ["/book-ride","/booking-payment/fixture","/tracking","/invoice/fixture","/book-office","/book-tuition","/"])
   assert.equal(androidBackDestination({...base,pathname}).kind,"route");
 assert.deepEqual(androidBackDestination({...base,pathname:"/invoice/fixture"}),{kind:"route",to:"/app?tab=billing",tab:"billing"});
 assert.equal(androidBackDestination({...base,pathname:"/app"}).kind,"exit-confirm");
 assert.equal(androidBackDestination({...base,activeTab:"profile",pathname:"/app"}).kind,"route");
});
test("signed-out unknown route returns to login, authenticated route never does",()=>{
 assert.deepEqual(androidBackDestination({signedIn:false,pathname:"/tracking"}),{kind:"route",to:"/"});
 assert.equal(androidBackDestination({signedIn:false,pathname:"/"}).kind,"exit-confirm");
 assert.equal(androidBackDestination({signedIn:true,pathname:"/"}).to,"/app?tab=home");
});
test("exit requires two deliberate back actions, not duplicate native callbacks",()=>{
 assert.equal(shouldExitOnBack(0,10000),false);
 assert.equal(shouldExitOnBack(10000,10025),false);
 assert.equal(shouldExitOnBack(10000,10400),true);
 assert.equal(shouldExitOnBack(10000,12000),false);
});
test("native root uses explicit router targets and removes late listener registrations",()=>{
 const source=readFileSync(new URL("../App.jsx",import.meta.url),"utf8");
 assert.match(source,/if \(disposed\) void handle\.remove\(\)/);
 assert.match(source,/if \(handled \|\| event\.defaultPrevented\)/);
 assert.match(source,/context\.navigate\(action\.to, \{ replace: true \}\)/);
 assert.doesNotMatch(source,/window\.history\.back\(/);
 const main=readFileSync(new URL("../pages/main/MainScreen.jsx",import.meta.url),"utf8");
 assert.match(main,/if \(event\.defaultPrevented\) return;/);
 assert.match(main,/tabHistoryRef\.current\.pop\(\)/);
});

test("child dialog Back dismisses without invoking destructive or payment confirmation",()=>{
 const source=readFileSync(new URL("../pages/main/Children.jsx",import.meta.url),"utf8").replaceAll("\r\n","\n");
 const handler=source.match(/const onBack = event => \{[\s\S]*?\n    \};\n    window.addEventListener\("asan:android-back", onBack, true\)/)?.[0];
 assert.ok(handler);
 assert.match(handler,/if \(loading \|\| locationRequestLoading\) return/);
 assert.match(handler,/if \(dialog.open\) closeDialog\(\)/);
 assert.match(handler,/if \(mapType\) setMapType\(null\)/);
 assert.doesNotMatch(handler,/confirmDialog\(|API\.|continuePendingLocationPayment\(/);
});
