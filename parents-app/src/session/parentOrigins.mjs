
const STAGING_MODE='staging-isolated';

function exactOrigin(value, schemes){
 if(typeof value!=='string'||value.length>160)throw Error('Missing isolated Parent staging origin');
 let u;
 try{u=new URL(value);}catch{throw Error('Invalid isolated Parent staging origin');}
 if(u.origin!==value||!schemes.includes(u.protocol)||!['127.0.0.1','[::1]'].includes(u.hostname)||!u.port)
  throw Error('Parent staging must use canonical numeric loopback origins with explicit non-default port');
 return u;
}

export function resolveParentOrigins(env={}){
 if(env.MODE!==STAGING_MODE){
  const apiBase = (env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');
  const apiOrigin = /^https?:\/\//i.test(apiBase) ? new URL(apiBase).origin : undefined;
  return Object.freeze({
   apiBase,
   socketOrigin:env.VITE_SOCKET_URL || apiOrigin,
   isolated:false,
  });
 }
 if(env.VITE_API_BASE_URL!==undefined)throw Error('Generic Parent API override is not allowed in isolated staging');
 const http=exactOrigin(env.VITE_PARENT_STAGING_HTTP_ORIGIN,['http:','https:']);
 const ws=exactOrigin(env.VITE_PARENT_STAGING_SOCKET_ORIGIN,['ws:','wss:']);
 if(http.host!==ws.host||ws.protocol!==(http.protocol==='https:'?'wss:':'ws:'))
  throw Error('Parent staging HTTP and socket transport must share loopback host and port');
 return Object.freeze({apiBase:http.origin+'/api',socketOrigin:http.origin,isolated:true});
}

export const parentOrigins=resolveParentOrigins(import.meta.env);
export function parentSocketTransports(existing){
 return parentOrigins.isolated?['websocket']:existing;
}
