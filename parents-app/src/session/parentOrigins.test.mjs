import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolveParentOrigins} from './parentOrigins.mjs';
const isolated={MODE:'staging-isolated',VITE_PARENT_STAGING_HTTP_ORIGIN:'http://127.0.0.1:4937',
 VITE_PARENT_STAGING_SOCKET_ORIGIN:'ws://127.0.0.1:4937'};

test('Parent transport staging returns isolated API and Socket.IO base',()=>{
 assert.deepEqual(resolveParentOrigins(isolated),
  {apiBase:'http://127.0.0.1:4937/api',socketOrigin:'http://127.0.0.1:4937',isolated:true});
});

test('Missing, conflicting, rewritten and live endpoints fail closed',()=>{
 const overrides=[
  {VITE_PARENT_STAGING_SOCKET_ORIGIN:undefined},{VITE_PARENT_STAGING_HTTP_ORIGIN:undefined},
  {VITE_PARENT_STAGING_HTTP_ORIGIN:'https://asan-driverapp.onrender.com'},
  {VITE_PARENT_STAGING_SOCKET_ORIGIN:'wss://asan-driverapp.onrender.com'},
  {VITE_PARENT_STAGING_SOCKET_ORIGIN:'ws://127.0.0.1:4938'},
  {VITE_PARENT_STAGING_HTTP_ORIGIN:'http://localhost:4937'},
  {VITE_PARENT_STAGING_SOCKET_ORIGIN:'wss://127.0.0.1:4937'},
  {VITE_PARENT_STAGING_HTTP_ORIGIN:'http://127.1:4937'},
  {VITE_API_BASE_URL:'https://asan-driverapp.onrender.com/api'},
 ];
 for(const override of overrides)assert.throws(()=>resolveParentOrigins({...isolated,...override}));
});

test('Ordinary build keeps original default and API override semantics',()=>{
 assert.deepEqual(resolveParentOrigins({MODE:'production'}),
  {apiBase:'/api',socketOrigin:undefined,isolated:false});
 assert.equal(resolveParentOrigins({...isolated,MODE:'production',VITE_API_BASE_URL:'https://example.invalid/api/'}).apiBase,'https://example.invalid/api');
});

test('Both actual HTTP clients and all three socket constructors use the shared selection',async()=>{
 for(const path of ['../api/api.js','./session.js']){
  const content=await readFile(new URL(path,import.meta.url),'utf8');
  assert.match(content,/const (?:API_BASE_URL|base) = parentOrigins\.apiBase;/);
  assert.doesNotMatch(content,/asan-driverapp\.onrender\.com/);
 }
 for(const name of ['Home','Notifications','Tracking']){
  const content=await readFile(new URL('../pages/main/'+name+'.jsx',import.meta.url),'utf8');
  assert.match(content,/const SOCKET_URL = parentOrigins\.socketOrigin;/);
  const constructors=[...content.matchAll(/\bio\s*\(/g)];
  assert.equal(constructors.length,1);
  if(name==='Tracking'){
   assert.match(content,/\bio\(\s*trackingV2\s*\?\s*\(SOCKET_URL\s*\|\|\s*window\.location\.origin\)\s*\+\s*"\/asan-tracking-v2"\s*:\s*SOCKET_URL,\s*\{\s*transports: parentSocketTransports\(/);
  }else{
   assert.match(content,/\bio\(\s*SOCKET_URL,\s*\{\s*transports: parentSocketTransports\(/);
  }
  assert.doesNotMatch(content,/asan-driverapp\.onrender\.com/);
 }
});
