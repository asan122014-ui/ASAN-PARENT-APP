import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const app = readFileSync(new URL("../App.jsx",import.meta.url),"utf8");
test("native push rechecks permission on resume, online and authentication without repeated prompts",()=>{
 assert.match(app,/appStateChange.*state =>/);
 assert.match(app,/if \(state\.isActive\) retryNativePush/);
 assert.match(app,/addEventListener\("online", retryNativePush\)/);
 assert.match(app,/addEventListener\("asan:parent-authenticated", retryNativePush\)/);
 assert.ok(app.includes("if (cancelled || nativeBusy || !hasParentSession()) return;"));
 assert.match(app,/permission.receive !== "granted"/);
 assert.match(app,/performance\.now\(\) - lastNativeRegistration < 30000/);
});
test("native push retains one listener set, removes late handles and requires a parent session",()=>{
 assert.match(app,/if \(!nativeListenersReady\)/);
 assert.match(app,/if \(cancelled\) await handle\.remove\(\)/);
 assert.match(app,/if \(hasParentSession\(\)\) await saveTokenToBackend\(tokenValue\)/);
 assert.match(app,/nativeHandles\.splice\(0\)/);
 assert.match(app,/nativeBusy = false/);
});
