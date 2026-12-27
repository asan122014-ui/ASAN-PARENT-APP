import {useCallback,useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowLeft,CalendarCheck,Clock3} from 'lucide-react';
import {API} from '../api/api';
import './DailyAttendance.css';
const role='parent',api=API,endpoint='/daily-attendance/'+role;
const labels={coming:'Coming',not_coming:'Not coming',pending:'Pending'};
const captainLabels={coming:'Available',not_coming:'Unavailable',pending:'Pending'};
const formatDate=day=>typeof day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(day)?day.split('-').reverse().join('/'):'';
function valid(data){return data?.success===true&&typeof data.window?.open==='boolean'&&typeof data.window?.rideDay==='string'&&Array.isArray(data.customers);}
export function DailyAttendanceEntry(){
 const [data,setData]=useState(null);
 useEffect(()=>{const abort=new AbortController();let active=true;const load=async()=>{if(document.visibilityState==='hidden')return;try{const r=await api.get(endpoint,{signal:abort.signal,timeout:10000});if(active&&valid(r.data))setData(r.data);}catch{if(active)setData(null);}};void load();const timer=setInterval(load,60000);window.addEventListener('focus',load);return()=>{active=false;abort.abort();clearInterval(timer);window.removeEventListener('focus',load);};},[]);
 if(!data?.customers.length)return null;
 const count=data.customers.filter(x=>x[role==='parent'?'parentResponse':'captainResponse']==='pending').length;
 return <Link className="daily-attendance-entry" to="/daily-attendance"><span className="daily-attendance-icon"><CalendarCheck size={21}/></span><span><strong>Ride attendance</strong><small>{data.window.open?count?'Confirm before 6 AM':'Responses saved for your upcoming ride':'View today’s attendance responses'}</small></span><span aria-hidden="true">›</span></Link>;
}
export default function DailyAttendance(){
 const [data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true);
 const alive=useRef(false),epoch=useRef(0),saving=useRef(false),controller=useRef(null);
 const load=useCallback(async()=>{if(saving.current||!alive.current)return; const n=++epoch.current;controller.current?.abort();let abort=new AbortController();controller.current=abort;try{const r=await api.get(endpoint,{signal:abort.signal,timeout:10000});if(alive.current&&n===epoch.current){if(!valid(r.data))throw Error();setData(r.data);setError('');}}catch{if(alive.current&&n===epoch.current){setError('Could not load attendance. Please check your connection and try again.');}}finally{if(alive.current&&n===epoch.current)setLoading(false);}},[]);
 useEffect(()=>{alive.current=true;void load();const resume=()=>{if(document.visibilityState!=='hidden')void load();};const timer=setInterval(resume,15000);window.addEventListener('focus',resume);window.addEventListener('online',resume);document.addEventListener('visibilitychange',resume);return()=>{alive.current=false;++epoch.current;controller.current?.abort();clearInterval(timer);window.removeEventListener('focus',resume);window.removeEventListener('online',resume);document.removeEventListener('visibilitychange',resume);};},[load]);
 const respond=async(response,customerId)=>{if(saving.current||!data?.window.open)return;saving.current=true;setBusy(true);setError('');++epoch.current;controller.current?.abort();try{const r=await api.post(endpoint,{rideDay:data.window.rideDay,response,...(role==='parent'?{customerId}:{})},{timeout:10000});if(alive.current){if(!valid(r.data))throw Error();setData(r.data);}}catch(e){if(alive.current){setError(e?.response?.status===409?'The attendance window has closed. Your previous response remains saved.':'Could not save your response. Refresh before trying again.');}}finally{saving.current=false;if(alive.current)setBusy(false);}};
 const open=data?.window.open===true;
 return <main className="daily-attendance"><div className="daily-attendance-shell"><Link className="daily-attendance-back" to="/app?tab=home"><ArrowLeft size={18}/> Home</Link><header><span className="daily-attendance-icon"><CalendarCheck size={30}/></span><h1>Ride attendance</h1><p>Confirm your upcoming ride between 9 PM and 6 AM (IST).</p></header>
 {loading&&<p role="status">Checking attendance…</p>}{error&&<div className="daily-attendance-card" role="alert">{error}<button disabled={busy} onClick={()=>void load()}>Refresh</button></div>}
 {data&&<><section className="daily-attendance-card daily-attendance-window"><Clock3 size={20}/><div><strong>{formatDate(data.window.rideDay)}</strong><p>{open?'Responses open until 6 AM':'Response window closed. Saved responses are shown below.'}</p></div></section>
 {data.customers.length===0?<section className="daily-attendance-card">No eligible assigned rides for this date.</section>:<>
 {role==='driver'&&<section className="daily-attendance-card"><h2>Your availability</h2><p>Your response applies to all currently assigned customers and will be shared with them. It does not cancel a booking.</p><div className="daily-attendance-buttons"><button disabled={!open||busy||data.customers.every(x=>x.captainResponse==='coming')} onClick={()=>void respond('coming')}>Available</button><button disabled={!open||busy||data.customers.every(x=>x.captainResponse==='not_coming')} onClick={()=>void respond('not_coming')} className="daily-attendance-secondary">Unavailable</button></div></section>}
 {data.customers.map(row=><section className="daily-attendance-card" key={row.customerId}><h2>{row.customerName}</h2><p>{role==='parent'?'Captain: '+row.captainName:'Customer attendance'}</p><div className="daily-attendance-state"><span>Customer: <strong>{labels[row.parentResponse]||'Pending'}</strong></span><span>Captain: <strong>{captainLabels[row.captainResponse]||'Pending'}</strong></span></div>
 {role==='parent'&&<><p>Your response will be shared with your assigned Captain.</p><div className="daily-attendance-buttons"><button disabled={!open||busy||row.parentResponse==='coming'} onClick={()=>void respond('coming',row.customerId)}>Coming</button><button className="daily-attendance-secondary" disabled={!open||busy||row.parentResponse==='not_coming'} onClick={()=>void respond('not_coming',row.customerId)}>Not coming</button></div></>}
 </section>)}</>}
 <p className="daily-attendance-note">Pending is not an absence. Confirmations do not automatically cancel rides or alter payments. Contact support if plans change after 6 AM.</p></>}
 </div></main>;
}
