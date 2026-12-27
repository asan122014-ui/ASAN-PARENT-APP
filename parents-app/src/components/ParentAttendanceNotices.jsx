import {useEffect,useState} from 'react';
import {useLocation,useNavigate} from 'react-router-dom';
import {Bell,X} from 'lucide-react';
import {API} from '../api/api';
import './DailyAttendance.css';
const validId=id=>typeof id==='string'&&/^[a-f0-9]{24}$/.test(id);
const readOwner=()=>{try{const id=JSON.parse(localStorage.getItem('parent')||'{}')._id;return localStorage.getItem('accessToken')&&validId(id)?id:null;}catch{return null;}};
const keys=new Set(['RIDE_ATTENDANCE_CONFIRM','CAPTAIN_AVAILABILITY_CONFIRMED','CAPTAIN_AVAILABILITY_UNAVAILABLE']);
export default function ParentAttendanceNotices(){
 const navigate=useNavigate(),location=useLocation();
 const [owner,setOwner]=useState(readOwner),[queue,setQueue]=useState([]);
 const current=queue[0];
 useEffect(()=>{const update=()=>setOwner(readOwner());update();window.addEventListener('asan:session-updated',update);window.addEventListener('asan:parent-authenticated',update);window.addEventListener('asan:unauthorized',update);return()=>{window.removeEventListener('asan:session-updated',update);window.removeEventListener('asan:parent-authenticated',update);window.removeEventListener('asan:unauthorized',update);};},[location.pathname]);
 useEffect(()=>{
  setQueue([]);if(!owner)return;
  let active=true,inFlight=false,again=false,initialized=false;
  const seen=new Set(),requested=new Set();
  const refresh=async()=>{if(!active||readOwner()!==owner||document.visibilityState==='hidden')return;if(inFlight){again=true;return;}inFlight=true;
   try{const result=await API.get('/notifications/parent/'+owner,{timeout:10000});if(!active||readOwner()!==owner||result.data?.success!==true||!Array.isArray(result.data.data))return;
    const fresh=[];for(const row of result.data.data){if(!validId(row?._id)||!keys.has(row.notificationKey)||seen.has(row._id))continue;if(initialized||requested.has(row._id))fresh.push({...row,owner});seen.add(row._id);requested.delete(row._id);}initialized=true;
    while(seen.size>500)seen.delete(seen.values().next().value);if(fresh.length)setQueue(old=>[...old,...fresh.reverse()]);
   }catch{}finally{inFlight=false;if(again&&active){again=false;void refresh();}}
  };
  const push=e=>{const item=e.detail?.notification||e.detail||{};const id=item.data?.notificationId||item._id;if(validId(id)&&!seen.has(id)){requested.add(id);while(requested.size>50)requested.delete(requested.values().next().value);void refresh();}};
  const resume=()=>{if(document.visibilityState!=='hidden')void refresh();};
  const interval=setInterval(()=>{const hour=new Date(Date.now()+19800000).getUTCHours();if(hour>=21||hour<6)void refresh();},30000);
  window.addEventListener('asan:notification',push);window.addEventListener('focus',resume);document.addEventListener('visibilitychange',resume);void refresh();
  return()=>{active=false;clearInterval(interval);window.removeEventListener('asan:notification',push);window.removeEventListener('focus',resume);document.removeEventListener('visibilitychange',resume);};
 },[owner]);
 useEffect(()=>{if(!current)return;const t=setTimeout(()=>setQueue(q=>q.slice(1)),8000);return()=>clearTimeout(t);},[current]);
 if(!current||!owner||current.owner!==owner||readOwner()!==owner)return null;
 return <aside className="daily-attendance-banner" role="status" aria-live="polite"><Bell size={20}/><button type="button" onClick={()=>{setQueue(q=>q.slice(1));navigate('/notification/'+current._id);}}><strong>{current.title}</strong><small>Open to view ride attendance.</small></button><button type="button" aria-label="Dismiss notification" onClick={()=>setQueue(q=>q.slice(1))}><X size={18}/></button></aside>;
}
