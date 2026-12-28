import { isNotificationReference } from './parentNotificationEntry.js';
import { genericParentPreview, parentForegroundPreview } from './parentForegroundPreviews.js';

const attendanceKeys = new Set([
  'RIDE_ATTENDANCE_CONFIRM', 'CAPTAIN_AVAILABILITY_CONFIRMED', 'CAPTAIN_AVAILABILITY_UNAVAILABLE',
]);
function remember(set, key) {
  set.add(key);
  while (set.size > 500) set.delete(set.values().next().value);
}

export function readForegroundOwner(storage) {
  try {
    const account = JSON.parse(storage.getItem('parent') || '{}');
    return storage.getItem('accessToken') && isNotificationReference(account._id) ? account._id : null;
  } catch { return null; }
}

// The transport is only a signal: arbitrary titles, bodies, URLs and booking
// references must not be rendered or used as a destination.
export function parseParentForegroundPush(payload) {
  if (!payload || typeof payload !== 'object') return null;
  const source = payload.data || payload.messageId || payload.id || payload._id
    ? payload : payload.notification?.data ? payload.notification : payload;
  const data = source.data || {};
  if (data.recipientType && data.recipientType !== 'parent') return null;
  const candidate = data.notificationId || source._id;
  const transportId = source.messageId || source.id;
  return {
    id: isNotificationReference(candidate) ? candidate : null,
    transportKey: typeof transportId === 'string' && transportId.length > 0 && transportId.length <= 256
      ? 'transport:' + transportId : null,
  };
}

// One foreground feed for FCM and the existing attendance polling fallback.
// Backend GET is owner scoped and returns the latest 50 notices. A known-ID
// push missing from a successful response is not considered ours (e.g. stale
// device registration/deleted record) and its provisional banner is removed.
// Every received foreground push starts with a non-identifying inbox banner,
// so even a hung lookup cannot hide it. Only verified rows upgrade the copy.
export function createParentForegroundFeed({ owner, currentOwner, isVisible, fetchRows, enqueue, update, remove }) {
  const seen = new Set(), knownAttendance = new Set(), pending = new Set();
  let active = true, initialized = false, running = null, rerun = false, sequence = 0;
  const eligible = () => active && currentOwner() === owner && isVisible();
  const announce = (key, id, preview) => {
    if (!eligible() || seen.has(key)) return;
    remember(seen, key);
    enqueue({ owner, id, key, ...preview });
  };
  const announceRow = row => announce('notice:' + row._id, row._id, parentForegroundPreview(row.notificationKey));

  async function drain() {
    do {
      rerun = false;
      const requested = [...pending];
      try {
        const result = await fetchRows();
        if (!eligible()) return;
        if (!Array.isArray(result)) throw new Error('Notification list unavailable');
        const rows = result.filter(row => isNotificationReference(row?._id));
        const byId = new Map(rows.map(row => [row._id, row]));
        for (const id of requested) {
          pending.delete(id);
          const row = byId.get(id);
          // A successful authenticated read must establish ownership; never
          // render details copied from the push on a missing/foreign ID.
          const key = 'notice:' + id;
          if (row) update({ owner, id: row._id, key, ...parentForegroundPreview(row.notificationKey) });
          else remove(key);
        }
        // Initial snapshot establishes a baseline, rather than announcing
        // historical attendance notifications on each app open.
        for (const row of [...rows].reverse()) {
          if (!attendanceKeys.has(row.notificationKey)) continue;
          const wasKnown = knownAttendance.has(row._id);
          remember(knownAttendance, row._id);
          if (initialized && !wasKnown && !pending.has(row._id)) announceRow(row);
        }
        initialized = true;
      } catch {
        if (!eligible()) return;
        for (const id of requested) {
          pending.delete(id);
          // The already-visible generic banner remains; no unsafe upgrade.
        }
      }
    } while (rerun && eligible());
  }

  function refresh() {
    if (!eligible()) return Promise.resolve();
    if (running) { rerun = true; return running; }
    running = Promise.resolve().then(drain).finally(() => {
      running = null;
      if (rerun && eligible()) void refresh();
    });
    return running;
  }

  function receive(payload) {
    if (!eligible()) return Promise.resolve();
    const push = parseParentForegroundPush(payload);
    if (!push) return Promise.resolve();
    if (!push.id) {
      announce(push.transportKey || 'unreferenced:' + (++sequence), null, genericParentPreview);
      return Promise.resolve();
    }
    if (seen.has('notice:' + push.id) || pending.has(push.id)) return Promise.resolve();
    pending.add(push.id);
    announce('notice:' + push.id, null, genericParentPreview);
    return refresh();
  }

  return { refresh, receive, dispose() { active = false; pending.clear(); } };
}
