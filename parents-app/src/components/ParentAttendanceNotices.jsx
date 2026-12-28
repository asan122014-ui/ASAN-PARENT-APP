import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Bell, X } from 'lucide-react';
import { API } from '../api/api';
import { parentNotificationEntry } from '../utils/parentNotificationEntry';
import { createParentForegroundFeed, readForegroundOwner } from '../utils/parentForegroundNotices';
import './DailyAttendance.css';

const readOwner = () => readForegroundOwner(localStorage);
const accountEvents = ['asan:session-updated', 'asan:parent-authenticated', 'asan:unauthorized', 'storage'];

export default function ParentForegroundNotices() {
  const navigate = useNavigate(), location = useLocation();
  const [owner, setOwner] = useState(readOwner), [queue, setQueue] = useState([]);
  const current = queue[0];
  useEffect(() => {
    const update = () => setOwner(readOwner());
    update();
    accountEvents.forEach(name => window.addEventListener(name, update));
    return () => accountEvents.forEach(name => window.removeEventListener(name, update));
  }, [location.pathname]);
  useEffect(() => {
    setQueue([]);
    if (!owner) return;
    const controller = new AbortController();
    const isVisible = () => document.visibilityState !== 'hidden';
    const feed = createParentForegroundFeed({
      owner, currentOwner: readOwner, isVisible,
      fetchRows: async () => {
        const response = await API.get('/notifications/parent/' + owner, { timeout: 10000, signal: controller.signal });
        if (response.data?.success !== true || !Array.isArray(response.data.data)) throw new Error('Notification list unavailable');
        return response.data.data;
      },
      enqueue: notice => setQueue(old => [...old, notice]),
      // A dismissed/expired provisional banner is never inserted again.
      update: notice => setQueue(old => old.map(item => item.key === notice.key ? notice : item)),
      remove: key => setQueue(old => old.filter(item => item.key !== key)),
    });
    const push = event => { void feed.receive(event.detail); };
    const resume = () => { if (isVisible()) void feed.refresh(); };
    // Preserve the existing 9 PM–6 AM IST attendance polling fallback.
    const interval = setInterval(() => {
      const hour = new Date(Date.now() + 19800000).getUTCHours();
      if (hour >= 21 || hour < 6) void feed.refresh();
    }, 30000);
    window.addEventListener('asan:notification', push);
    window.addEventListener('focus', resume);
    document.addEventListener('visibilitychange', resume);
    void feed.refresh();
    return () => {
      feed.dispose();
      controller.abort();
      clearInterval(interval);
      window.removeEventListener('asan:notification', push);
      window.removeEventListener('focus', resume);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [owner]);
  useEffect(() => {
    if (!current) return;
    const timer = setTimeout(() => setQueue(old => old.slice(1)), 8000);
    return () => clearTimeout(timer);
  }, [current]);
  if (!current || !owner || current.owner !== owner || readOwner() !== owner) return null;
  const dismiss = () => setQueue(old => old.slice(1));
  const open = () => {
    if (readOwner() !== owner) return;
    dismiss();
    navigate(parentNotificationEntry({ data: { notificationId: current.id } }));
  };
  return <aside className={'daily-attendance-banner parent-foreground-notice' + (current.type === 'emergency' ? ' parent-foreground-notice--urgent' : '')} role="status" aria-live="polite">
    <span className="parent-foreground-notice__icon" aria-hidden="true"><Bell size={20} /></span>
    <button type="button" className="parent-foreground-notice__content" onClick={open}>
      <strong>{current.title}</strong>
      <small>{current.body}</small>
    </button>
    <button type="button" aria-label="Dismiss notification" onClick={dismiss}><X size={18} aria-hidden="true" /></button>
  </aside>;
}
