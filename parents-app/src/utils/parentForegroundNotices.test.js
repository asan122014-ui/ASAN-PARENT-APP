import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import { createParentForegroundFeed, parseParentForegroundPush, readForegroundOwner } from './parentForegroundNotices.js';
import { parentForegroundKeys, parentForegroundPreview, genericParentPreview } from './parentForegroundPreviews.js';
import { parentNotificationEntry } from './parentNotificationEntry.js';

const ID='a'.repeat(24), B='b'.repeat(24), C='c'.repeat(24), OWNER='d'.repeat(24), OTHER='e'.repeat(24);
const row=(id,notificationKey='BOOKING_DRIVER_ACCEPTED')=>({_id:id,notificationKey,title:'private child/address',message:'private payment',meta:{url:'https://bad.invalid'}});
const push=(id,extra={})=>({id:'FCM:'+id,data:{notificationId:id,recipientType:'parent',url:'https://bad.invalid',bookingId:B},title:'untrusted title',body:'private address',...extra});
function fixture(){
 let owner=OWNER,visible=true,rows=[],calls=0,error=false,override=null;
 const notices=[];
 const feed=createParentForegroundFeed({
  owner:OWNER,currentOwner:()=>owner,isVisible:()=>visible,
  fetchRows:async()=>{calls++;if(override)return override();if(error)throw Error('offline');return rows;},
  enqueue:notice=>notices.push(notice),
  update:notice=>{const i=notices.findIndex(n=>n.key===notice.key);if(i!==-1)notices[i]=notice;},
  remove:key=>{const i=notices.findIndex(n=>n.key===key);if(i!==-1)notices.splice(i,1);},
 });
 return {feed,notices,readCalls:()=>calls,setRows:r=>rows=r,setOwner:v=>owner=v,setVisible:v=>visible=v,setError:v=>error=v,setFetch:v=>override=v};
}
const settle=()=>new Promise(resolve=>setImmediate(resolve));

test('all 57 backend catalogue keys have privacy-safe professional copy; unknown keys remain generic',()=>{
 assert.equal(parentForegroundKeys.length,57);
 for(const key of parentForegroundKeys){
  const preview=parentForegroundPreview(key);
  assert.ok(preview.title&&preview.body);assert.notEqual(preview,genericParentPreview);
 }
 for(const key of [null,'__proto__','constructor','PRIVATE ADDRESS'])assert.equal(parentForegroundPreview(key),genericParentPreview);
});
test('native and Firebase web messages resolve the same owner-scoped opaque ID; explicit non-Parent messages are ignored',()=>{
 assert.equal(parseParentForegroundPush(push(ID)).id,ID);
 const web={messageId:'firebase:1',notification:{title:'ignored',body:'ignored'},data:{notificationId:ID,recipientType:'parent'}};
 assert.equal(parseParentForegroundPush(web).id,ID);
 assert.equal(parseParentForegroundPush({data:{notificationId:ID,recipientType:'driver'}}),null);
 assert.equal(parseParentForegroundPush({data:{notificationId:'../../bad'}}).id,null);
});
test('multiple foreground messages across event categories queue once in arrival order with no raw payload content',async()=>{
 const f=fixture();f.setRows([row(C,'EMERGENCY_ALERT'),row(B,'PAYMENT_PENDING'),row(ID)]);
 await f.feed.refresh();
 await f.feed.receive(push(ID));await f.feed.receive(push(B));await f.feed.receive(push(C));await f.feed.receive(push(ID));
 assert.deepEqual(f.notices.map(n=>n.title),['Driver Request Accepted','Payment Pending','Urgent Safety Alert']);
 assert.equal(f.notices[2].type,'emergency');
 assert.doesNotMatch(JSON.stringify(f.notices),/private|untrusted|bad\.invalid/);
 assert.deepEqual(f.notices.map(n=>parentNotificationEntry({data:{notificationId:n.id}})),['/notification/'+ID,'/notification/'+B,'/notification/'+C]);
});
test('attendance baseline does not reannounce history; polling and FCM dedupe in either arrival order',async()=>{
 const f=fixture();f.setRows([row(ID,'RIDE_ATTENDANCE_CONFIRM')]);await f.feed.refresh();assert.equal(f.notices.length,0);
 f.setRows([row(B,'CAPTAIN_AVAILABILITY_CONFIRMED'),row(ID,'RIDE_ATTENDANCE_CONFIRM')]);
 await f.feed.refresh();await f.feed.receive(push(B));assert.equal(f.notices.length,1);
 f.setRows([row(C,'CAPTAIN_AVAILABILITY_UNAVAILABLE'),row(B,'CAPTAIN_AVAILABILITY_CONFIRMED'),row(ID,'RIDE_ATTENDANCE_CONFIRM')]);
 await f.feed.receive(push(C));await f.feed.refresh();assert.equal(f.notices.length,2);
});
test('duplicate FCM while an inbox request is in flight is coalesced; later pushes still appear',async()=>{
 const f=fixture();let resolve;f.setFetch(()=>new Promise(r=>resolve=r));
 const first=f.feed.receive(push(ID));await settle();
 await f.feed.receive(push(ID));
 const second=f.feed.receive(push(B));await settle();
 resolve([row(ID)]);await settle();
 assert.equal(f.notices.length,2);assert.equal(f.notices[1].title,genericParentPreview.title);resolve([row(B),row(ID)]);
 await Promise.all([first,second]);assert.equal(f.notices.length,2);
});
test('unverified, stale device or deleted-record IDs cannot open private details; no-ID messages get generic inbox fallback',async()=>{
 const f=fixture();f.setRows([row(B)]);
 await f.feed.receive(push(ID));assert.equal(f.notices.length,0);
 const withoutId={messageId:'legacy:1',notification:{title:'sensitive'},data:{url:'https://bad.invalid'}};
 await f.feed.receive(withoutId);await f.feed.receive(withoutId);
 assert.equal(f.notices.length,1);assert.equal(f.notices[0].id,null);assert.equal(f.notices[0].title,genericParentPreview.title);
 assert.equal(parentNotificationEntry({data:{notificationId:f.notices[0].id}}),'/app?tab=notifications');
});
test('hanging read cannot delay the first banner and dismissed provisional items are not reinserted',async()=>{
 const f=fixture();let resolve;f.setFetch(()=>new Promise(r=>resolve=r));
 const pending=f.feed.receive(push(ID));
 assert.equal(f.notices.length,1);assert.equal(f.notices[0].id,null);assert.equal(f.notices[0].title,genericParentPreview.title);
 await settle();
 f.notices.shift();resolve([row(ID)]);
 await pending;assert.equal(f.notices.length,0);
});
test('read failure still displays a single generic banner, never a private title or stale deep link',async()=>{
 const f=fixture();f.setError(true);await f.feed.receive(push(ID));await f.feed.receive(push(ID));
 assert.equal(f.notices.length,1);assert.equal(f.notices[0].id,null);assert.equal(f.notices[0].body,genericParentPreview.body);
});
test('hidden or switched accounts do not show pending foreground events',async()=>{
 const f=fixture();f.setVisible(false);await f.feed.receive(push(ID));assert.equal(f.readCalls(),0);
 f.setVisible(true);let resolve;f.setFetch(()=>new Promise(r=>resolve=r));const result=f.feed.receive(push(ID));await settle();
 f.setOwner(OTHER);resolve([row(ID)]);await result;assert.equal(f.notices.length,1);assert.equal(f.notices[0].id,null);
 f.setOwner(OWNER);f.feed.dispose();await f.feed.receive(push(B));assert.equal(f.notices.length,1);
});
test('owner must be a valid signed-in Parent account',()=>{
 const store=new Map([['parent',JSON.stringify({_id:OWNER})]]);
 const storage={getItem:key=>store.get(key)};
 assert.equal(readForegroundOwner(storage),null);store.set('accessToken','token');
 assert.equal(readForegroundOwner(storage),OWNER);store.set('parent','not a JSON');
 assert.equal(readForegroundOwner(storage),null);
});
test('native and web use one foreground listener each and an explicit non-system banner strategy',()=>{
 const app=readFileSync(new URL('../App.jsx',import.meta.url),'utf8');
 const firebase=readFileSync(new URL('../firebase.js',import.meta.url),'utf8');
 const config=JSON.parse(readFileSync(new URL('../../capacitor.config.json',import.meta.url),'utf8'));
 const component=readFileSync(new URL('../components/ParentAttendanceNotices.jsx',import.meta.url),'utf8');
 assert.equal((app.match(/await add\("pushNotificationReceived"/g)||[]).length,1);
 assert.match(app,/nativeActive && permission.receive === "granted"/);
 assert.match(app,/Notification.permission === "granted"/);
 assert.match(app,/if \(cancelled\) unsubscribe\(\)/);
 assert.match(app,/stopWebMessages\?\.\(\)/);
 assert.match(firebase,/return onMessage\(messaging, listener\)/);
 assert.deepEqual(config.plugins.PushNotifications.presentationOptions,[]);
 assert.equal((component.match(/window.addEventListener\('asan:notification'/g)||[]).length,1);
 assert.match(component,/onClick=\{open\}/);assert.match(component,/navigate\(parentNotificationEntry/);
});
