import { useEffect, useRef, useState } from 'react';
import { API } from '../api/api';
import { institutePhotoScope, matchesVerifiedInstitutePhoto, selectInstitutePhotoTrip } from '../utils/institutePhotoVerification';

const previewLifetime = 45_000;
const cachedParentId = () => {
  try {
    return JSON.parse(localStorage.getItem('parent') || '{}')?._id;
  } catch { return null; }
};
const hasParentSession = parentId => cachedParentId() === parentId && Boolean(localStorage.getItem('accessToken'));

export default function InstituteDutyPhotoReview({ child }) {
  const [preview, setPreview] = useState(null);
  const [imageShown, setImageShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const controller = useRef(null);
  const scope = institutePhotoScope(child);
  const parentId = scope?.parentId;

  useEffect(() => {
    let mounted = true;
    const invalidate = () => {
      controller.current?.abort();
      setPreview(null);
      setImageShown(false);
      setMessage('');
      setBusy(false);
    };
    const changed = () => {
      if (!hasParentSession(parentId)) invalidate();
      // Session adoption emits before writing the account into storage.
      queueMicrotask(() => {
        if (mounted && !hasParentSession(parentId)) invalidate();
      });
    };
    const backgrounded = () => {
      if (document.visibilityState === 'hidden') invalidate();
    };
    window.addEventListener('asan:session-updated', changed);
    window.addEventListener('storage', changed);
    window.addEventListener('asan:unauthorized', invalidate);
    document.addEventListener('visibilitychange', backgrounded);
    return () => {
      mounted = false;
      controller.current?.abort();
      window.removeEventListener('asan:session-updated', changed);
      window.removeEventListener('storage', changed);
      window.removeEventListener('asan:unauthorized', invalidate);
      document.removeEventListener('visibilitychange', backgrounded);
    };
  }, [parentId]);

  useEffect(() => {
    if (!preview) return;
    const timeout = window.setTimeout(() => {
      setPreview(null);
      setImageShown(false);
    }, Math.max(0, preview.expiresAt - Date.now()));
    return () => window.clearTimeout(timeout);
  }, [preview]);

  if (!scope || !hasParentSession(parentId)) return null;

  async function reviewPhoto() {
    if (controller.current && !controller.current.signal.aborted) return;
    const active = new AbortController();
    controller.current = active;
    setPreview(null);
    setImageShown(false);
    setMessage('');
    setBusy(true);
    try {
      const config = { signal: active.signal };
      const { data } = await API.get('/trip/parent/' + scope.parentId + '?limit=100', config);
      const ticket = selectInstitutePhotoTrip(data, scope);
      if (!ticket) {
        if (!active.signal.aborted) setMessage('No current ride photo is available. Please check again shortly.');
        return;
      }
      const expiresAt = Date.now() + previewLifetime;
      const photo = (await API.get('/trip/photo/' + ticket.phase + '/' + ticket.tripId, config)).data;
      const url = new URL(photo?.url);
      if (photo.success !== true || url.protocol !== 'https:' || url.username || url.password ||
          !url.search || Date.now() >= expiresAt) throw new Error('Photo not available');
      if (!active.signal.aborted && hasParentSession(parentId) && document.visibilityState !== 'hidden') {
        setPreview({ ticket, url: url.href, expiresAt });
      }
    } catch {
      if (!active.signal.aborted) setMessage('A protected photo could not be opened. Check again when your driver has uploaded it.');
    } finally {
      if (controller.current === active) {
        controller.current = null;
        if (!active.signal.aborted) setBusy(false);
      }
    }
  }

  async function confirmPhoto() {
    if (document.visibilityState === 'hidden' || !preview || !imageShown || preview.expiresAt <= Date.now() || !hasParentSession(parentId) ||
        controller.current && !controller.current.signal.aborted) return;
    const { ticket } = preview;
    const active = new AbortController();
    controller.current = active;
    setBusy(true);
    setMessage('');
    try {
      // The server resolves the exact run from the scoped tripId and verifies
      // parent, child and tenant in the transaction. No caller-supplied IDs.
      const { data } = await API.patch('/trip/verify/' + ticket.phase + '/' + ticket.tripId, undefined, { signal: active.signal });
      if (!matchesVerifiedInstitutePhoto(data, ticket)) throw new Error('Not confirmed');
      if (!active.signal.aborted && hasParentSession(parentId) && document.visibilityState !== 'hidden') {
        setMessage('Photo verified.');
      }
    } catch {
      if (!active.signal.aborted) setMessage('Verification was not confirmed. Check the current photo before retrying.');
    } finally {
      if (controller.current === active) {
        controller.current = null;
        if (!active.signal.aborted) {
          setBusy(false);
          setPreview(null);
          setImageShown(false);
        }
      }
    }
  }

  return <section className="ip-location" aria-label="Ride photo verification">
    <div>
      <button type="button" className="ip-track" disabled={busy} onClick={reviewPhoto}>
        {busy && !preview ? 'Checking…' : 'Review ride photo'}
      </button>
      {preview && <>
        <img key={preview.url} style={{ display: 'block', maxWidth: '100%', maxHeight: 260, objectFit: 'contain' }}
          src={preview.url} referrerPolicy="no-referrer"
          alt={preview.ticket.tripType === 'morning' ? 'Morning drop photo' : 'Afternoon pickup photo'}
          onLoad={() => setImageShown(true)}
          onError={() => { setPreview(null); setImageShown(false); setMessage('Photo could not be displayed. Check again.'); }} />
        <p>Confirm only after checking the photo shows your child.</p>
        <button type="button" className="ip-track" disabled={!imageShown || busy} onClick={confirmPhoto}>
          {busy ? 'Verifying…' : 'Confirm this photo'}
        </button>
      </>}
      {message && <p role="status">{message}</p>}
    </div>
  </section>;
}
