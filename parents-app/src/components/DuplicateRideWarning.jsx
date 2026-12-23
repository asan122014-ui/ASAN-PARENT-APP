import {useEffect,useRef} from "react";
import {AlertTriangle} from "lucide-react";
import "./DuplicateRideWarning.css";

export default function DuplicateRideWarning({names=[], conflict=false, onCancel, onContinue, onViewExisting}) {
  const ref=useRef(null);
  useEffect(()=>{
    const dialog=ref.current;
    dialog.showModal();
    return ()=>{if(dialog.open)dialog.close();};
  },[]);
  useEffect(()=>{
    const back=event=>{event.preventDefault();event.detail?.handle?.();event.stopImmediatePropagation();onCancel();};
    window.addEventListener("asan:android-back",back,true);
    return ()=>window.removeEventListener("asan:android-back",back,true);
  },[onCancel]);
  return <dialog ref={ref} className="duplicate-ride-warning" aria-labelledby="duplicate-ride-title" onCancel={event=>{event.preventDefault();onCancel();}}>
    <div className="duplicate-ride-warning__content">
      <span className="duplicate-ride-warning__icon"><AlertTriangle size={23} aria-hidden="true"/></span>
      <h2 id="duplicate-ride-title">Child ride already exists</h2>
      <p>{conflict?"An existing booking overlaps these dates. Choose different service dates or manage the existing ride.":`An ongoing school ride request or service already exists for ${names.join(", ")}. Would you like to continue reviewing a new booking?`}</p>
      {!conflict && <p className="duplicate-ride-warning__note">No new request or payment is made by continuing here. Overlapping service periods remain protected.</p>}
      <div className="duplicate-ride-warning__actions">
        <button type="button" onClick={onCancel}>{conflict?"Edit dates":"Go back"}</button>
        <button type="button" onClick={conflict?onViewExisting:onContinue}>{conflict?"View existing rides":"Continue"}</button>
      </div>
    </div>
  </dialog>;
}
