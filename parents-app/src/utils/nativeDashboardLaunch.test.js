import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {prepareNativeDashboardLaunch} from "./nativeDashboardLaunch.js";

const signedIn = {
  asanrides_onboarding_completed:"true",
  accessToken:"fictional-token",
  parent:'{"name":"Fixture"}',
  activeTab:"billing",
  previousTab:"profile",
  push_token:"fictional-device",
  asanRefreshToken:"fictional-refresh"
};
function fixture(initial, url="/app?tab=billing") {
  const values = new Map(Object.entries(initial));
  const writes=[];
  let currentUrl=url;
  const storage={ getItem:key=>values.get(key)??null, setItem:(key,value)=>{writes.push(key);values.set(key,value);} };
  const history={replaceState:(state,title,next)=>{assert.equal(state,null);currentUrl=next;}};
  return {storage,history,writes,values,url:()=>currentUrl};
}
test("native cold launch from any old route resets both tabs and URL",()=>{
  for(const url of ["/","/app?tab=billing","/book-ride","/tracking","/booking-payment/fictional","/invoice/fictional"]){
    const f=fixture(signedIn,url);
    assert.equal(prepareNativeDashboardLaunch({isNative:true,...f}),true);
    assert.equal(f.url(),"/app");
    assert.deepEqual(f.writes,["activeTab","previousTab"]);
    assert.equal(f.values.get("activeTab"),"home");
    assert.equal(f.values.get("previousTab"),"home");
    for(const key of ["accessToken","parent","asanRefreshToken","push_token","asanrides_onboarding_completed"])
      assert.equal(f.values.get(key),signedIn[key]);
  }
});
test("web reload, onboarding, and signed-out users keep their original experience",()=>{
  for(const [isNative,initial] of [[false,signedIn],[true,{...signedIn,asanrides_onboarding_completed:"false"}],[true,{...signedIn,accessToken:""}],[true,{...signedIn,parent:""}]]){
    const f=fixture(initial);
    assert.equal(prepareNativeDashboardLaunch({isNative,...f}),false);
    assert.deepEqual(f.writes,[]);
    assert.equal(f.url(),"/app?tab=billing");
  }
});
test("navigation reset runs after restored session, before React router mount, only at cold boot",()=>{
  const source=readFileSync(new URL("../main.jsx",import.meta.url),"utf8");
  assert.match(source,/await initializeSession\(\);\s*prepareNativeDashboardLaunch\(\{[\s\S]*?isNative: Capacitor\.isNativePlatform\(\)[\s\S]*?\}\);\s*ReactDOM\.createRoot/);
  assert.equal((source.match(/prepareNativeDashboardLaunch\(/g)||[]).length,1);
  assert.doesNotMatch(source,/appStateChange|visibilitychange|addListener\("resume"/);
});
