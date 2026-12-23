import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {supportsCommuteContactPicker,pickCommuteContact} from "./commuteContactPicker.js";
import {riderFromContact} from "./commuteRiderContact.js";

test("Android reads only the selected phone and name; browser is not called",async()=>{
 let nativeCalls=0;
 const webContacts={select:async()=>{throw Error("Web picker must not run in Android app");}};
 assert.equal(supportsCommuteContactPicker({platform:"android",webContacts:{}}),true);
 const contact=await pickCommuteContact({platform:"android",available:true,webContacts,nativePick:async()=>{nativeCalls++;return {name:"Fictional Rider",tel:"98765 43210",email:"ignored@example.test"};}});
 assert.deepEqual(riderFromContact(contact),{name:"Fictional Rider",phones:["+919876543210"]});
 assert.equal(nativeCalls,1);
});
test("Cancelled and old native versions preserve manual entry",async()=>{
 assert.equal(await pickCommuteContact({platform:"android",available:true,nativePick:async()=>({cancelled:true})}),null);
 await assert.rejects(pickCommuteContact({platform:"android",available:false}),/Update the Parent app/);
});
test("Supported web browsers request name and telephone only",async()=>{
 let calls=0;const webContacts={select:async(fields,options)=>{calls++;assert.deepEqual(fields,["name","tel"]);assert.deepEqual(options,{multiple:false});return [{name:["Test"],tel:["9876543210"]}];}};
 assert.equal(supportsCommuteContactPicker({platform:"web",webContacts}),true);
 assert.deepEqual(await pickCommuteContact({platform:"web",webContacts}),{name:["Test"],tel:["9876543210"]});assert.equal(calls,1);
 assert.equal(await pickCommuteContact({platform:"web",webContacts:{select:async()=>[]}}),null);
});
test("Native plugin requests one selected phone row, no broad contacts permission",()=>{
 const root=new URL("../../android/app/src/main/",import.meta.url);
 const java=readFileSync(new URL("java/com/asan/parent/RiderContactsPlugin.java",root),"utf8");
 const activity=readFileSync(new URL("java/com/asan/parent/MainActivity.java",root),"utf8");
 const manifest=readFileSync(new URL("AndroidManifest.xml",root),"utf8");
 assert.match(java,/new Intent\(Intent.ACTION_PICK\)/);assert.match(java,/intent\.setType\(Phone.CONTENT_TYPE\)/);
 assert.match(java,/query\(uri, projection, null, null, null\)/);assert.match(java,/Phone.DISPLAY_NAME, Phone.NUMBER/);
 assert.match(java,/phoneRow/);assert.match(activity,/registerPlugin\(RiderContactsPlugin.class\)/);
 assert.doesNotMatch(manifest,/android.permission.READ_CONTACTS|android.permission.WRITE_CONTACTS/);
});
