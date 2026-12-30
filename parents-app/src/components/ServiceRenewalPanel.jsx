import { useEffect, useState } from 'react';
import { showRenewalPanel } from '../utils/bookingVisibility';
import { serviceLastDateLabel } from '../utils/schoolServicePeriod';
import { useNavigate } from 'react-router-dom';
import { API } from '../api/api';
import { renewalPresentation } from '../utils/renewalPresentation';

export default function ServiceRenewalPanel({ booking, onChange, homePayment = false }) {
  const navigate = useNavigate();
  const [now, setNow] = useState(Date.now);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [savedChoice, setSavedChoice] = useState(null);
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 30000); return () => window.clearInterval(timer); }, []);
  useEffect(() => { setSavedChoice(null); setError(''); setConfirmEnd(false); }, [booking._id]);
  if (!showRenewalPanel(booking, now) || !(booking.paidAt || booking.couponAppliedAt || ['PAID','WAIVED'].includes(booking.paymentId?.status))) return null;
  const ended = booking.serviceEndsAt && +new Date(booking.serviceEndsAt) <= now;
  const choice = savedChoice ?? booking.renewalDecision;
  if (homePayment && (!ended || choice === 'end')) return null;
  const view = renewalPresentation({...booking, renewalDecision:choice},now);
  const endDate = booking.serviceEndsAt ? serviceLastDateLabel(booking.serviceEndsAt) : 'the service end date';
  const children = booking.children?.length ? booking.children : [booking.child || booking.childId];
  const names = children.map(child => child?.name).filter(Boolean).join(', ');
  async function save(value) {
    if(busy)return;
    setBusy(true); setError('');
    try {
      await API.put(`/bookings/mine/${booking._id}/renewal-choice`, {choice:value});
      setSavedChoice(value); setConfirmEnd(false); onChange?.();
    } catch(err) { setError(err?.response?.data?.message || 'Could not save your choice. Please try again.'); }
    finally { setBusy(false); }
  }
  async function pay() {
    if(busy || !view.canPay)return;
    setBusy(true); setError('');
    try {
      const res=await API.post(`/bookings/mine/${booking._id}/renew`);
      const id=res.data?.data?.booking?._id;
      if(!id)throw Error('Missing renewal booking');
      navigate(`/booking-payment/${encodeURIComponent(id)}`);
    } catch(err) { setError(err?.response?.data?.message || 'Could not open renewal. Please try again.'); setBusy(false); }
  }
  return <article className="mt-3 rounded-[19px] border border-[#E9DFCE] bg-[#FFF8E8] p-4 text-sm text-[#51483B]">
    <p className="text-xs font-extrabold uppercase tracking-wide text-[#8A6100]">Monthly renewal</p>
    {homePayment && <h3 className="mt-1 text-base font-extrabold text-black">{names || 'School ride'}</h3>}
    <h4 className="mt-1 font-extrabold text-black">{view.title}</h4>
    <p className="mt-1 leading-5" role="status">{view.message}</p>
    <p className="mt-1 text-xs">{ended ? 'Last paid service date:' : 'Current service continues through:'} {endDate}.</p>
    {view.canPay && <button type="button" disabled={busy} onClick={pay} className="mt-3 min-h-11 w-full rounded-xl bg-[#FFD400] px-4 font-extrabold text-black disabled:opacity-50">{busy?'Opening renewal…':'Review & pay renewal'}</button>}
    {view.canReplace && <button type="button" onClick={()=>navigate(`/book-ride?from=${encodeURIComponent(booking._id)}&renewalReplacement=1`)} className="mt-3 min-h-11 w-full rounded-xl bg-[#FFD400] px-4 font-extrabold text-black">Find another Captain</button>}
    {!homePayment && !ended && (confirmEnd ? <div className="mt-3"><p>End after this paid month? Your current service and receipts are unaffected.</p><div className="mt-2 flex flex-wrap gap-2"><button type="button" disabled={busy} onClick={()=>save('end')} className="min-h-11 rounded-xl border bg-white px-3 font-bold">Confirm end</button><button type="button" onClick={()=>setConfirmEnd(false)} className="min-h-11 px-3 font-bold">Go back</button></div></div> : <button type="button" disabled={busy} onClick={()=>choice==='end'?save('undecided'):setConfirmEnd(true)} className="mt-2 min-h-11 rounded-xl border bg-white px-3 font-bold">{choice==='end'?'Change my choice':'End after this month'}</button>)}
    {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
  </article>;
}