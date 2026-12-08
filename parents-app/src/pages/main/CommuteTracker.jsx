import { useEffect, useRef, useState } from "react";
import { Car, Clock3, RefreshCw } from "lucide-react";
import { API } from "../../api/api";
import { groupCommuteRequests, commuteDateRange } from "../../utils/commuteTracker";

export default function CommuteTracker({ mode, label }) {
  const [requests, setRequests] = useState(null);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [confirming, setConfirming] = useState("");
  const [cancelling, setCancelling] = useState("");
  const [feedback, setFeedback] = useState(null);
  const deleteInFlight = useRef(false);
  const deletedVersions = useRef(new Set());

  useEffect(() => {
    const controller = new AbortController();
    let loading = false;
    async function load() {
      if (loading || controller.signal.aborted) return;
      loading = true;
      setRefreshing(true);
      try {
        const { data } = await API.get("/bookings/commute-requests", { params: { mode }, signal: controller.signal, timeout: 12000 });
        if (!data?.success || !Array.isArray(data.data)) throw new Error("Ride status unavailable");
        if (!controller.signal.aborted) {
          setRequests(data.data.filter((item) => !deletedVersions.current.has(requestVersionKey(item))));
          setError(false);
        }
      } catch {
        if (!controller.signal.aborted) setError(true);
      } finally {
        loading = false;
        if (!controller.signal.aborted) setRefreshing(false);
      }
    }
    void load();
    const whenVisible = () => { if (document.visibilityState === "visible") void load(); };
    const timer = window.setInterval(whenVisible, 20000);
    document.addEventListener("visibilitychange", whenVisible);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", whenVisible);
    };
  }, [mode, refresh]);

  async function cancelRequest(item) {
    const key = requestVersionKey(item);
    if (item.status !== "Pending" || !item.cancelVersion || confirming !== key || deleteInFlight.current) return;
    deleteInFlight.current = true;
    setCancelling(key);
    setFeedback(null);
    try {
      const { data } = await API.delete("/bookings/commute-requests/" + encodeURIComponent(item.id), {
        params: { version: item.cancelVersion }, timeout: 12000,
      });
      if (data?.success !== true) throw new Error("Cancellation not confirmed");
      deletedVersions.current.add(key);
      setRequests((current) => current?.filter((request) => requestVersionKey(request) !== key) ?? []);
      setConfirming("");
      setFeedback({ text: "Request cancelled and deleted." });
    } catch (failure) {
      if (failure?.response?.status === 409) {
        setConfirming("");
        setFeedback({ error: true, text: "This request has changed or has already been removed." });
      } else {
        setFeedback({ error: true, text: "Couldn’t confirm cancellation. Check the refreshed status before trying again." });
      }
    } finally {
      deleteInFlight.current = false;
      setCancelling("");
      setRefresh((n) => n + 1);
    }
  }

  const groups = groupCommuteRequests(requests);
  const sections = [
    { title: "Driver requests", list: groups.pending, status: "Searching for a driver", Icon: Clock3 },
    { title: "Matched rides", list: groups.matched, status: "Driver found", detail: "Our team will contact you with the next steps.", Icon: Car },
    { title: "Closed requests", list: groups.closed, status: "Request closed", Icon: Clock3 },
  ];

  return <section className="parent-home__bookings mt-6 rounded-[25px] border border-[#EBDCA9] bg-white p-4 shadow-[0_12px_32px_rgba(101,76,17,0.06)]" aria-label={label + " rides"} aria-busy={refreshing}>
    <div className="flex items-center justify-between gap-3">
      <h2 className="parent-home__booking-title text-[19px] font-extrabold text-black">{label} rides</h2>
      <button type="button" onClick={() => setRefresh((n) => n + 1)} disabled={refreshing} className="parent-home__booking-refresh flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#EFE4D0] bg-[#FFF9EE] text-[#8C6A18] disabled:opacity-50" aria-label={"Refresh " + label + " ride status"}>
        <RefreshCw size={17} aria-hidden="true" />
      </button>
    </div>
    {!requests && !error && <p className="mt-3 text-sm text-[#675B46]" role="status">Checking your {label} ride status…</p>}
    {error && <p className="mt-3 text-sm text-[#7E2E24]" role="status">{requests ? "Couldn’t refresh. Showing the last loaded status." : "Couldn’t load your ride status. Tap refresh to try again."}</p>}
    {!error && requests && !sections.some(({ list }) => list.length) && <p className="mt-3 text-sm text-[#675B46]">No {label} driver requests or matched rides yet.</p>}
    {feedback && <p role={feedback.error ? "alert" : "status"} className={"mt-3 text-sm " + (feedback.error ? "text-[#7E2E24]" : "text-[#25613A]")}>{feedback.text}</p>}
    {sections.map(({ title, list, status, detail, Icon }) => list.length > 0 && (
      <div key={title} className="mt-4">
        <h3 className="mb-2 text-sm font-extrabold text-[#211B11]">{title}</h3>
        <ul className="grid gap-2">
          {list.map((item) => <li key={item.id} className="flex items-start gap-3 rounded-xl border border-[#EEE4D5] bg-[#FFF9EE] px-3 py-2.5 text-sm text-[#4A433B]">
            <Icon size={17} className="mt-0.5 shrink-0 text-[#75600D]" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="font-extrabold text-[#211B11]">{item.status === "Cancelled" ? "Request cancelled" : status}</p>
              <p>{[commuteDateRange(item.startDate, item.lastDate), item.vehicleType === "AUTO" ? "Auto" : item.vehicleType === "VAN" ? "Van" : ""].filter(Boolean).join(" · ")}</p>
              {detail && <p className="mt-1 text-xs">{detail}</p>}
              {item.status === "Pending" && item.cancelVersion && (confirming === requestVersionKey(item) ? (
                <div role="group" aria-label="Confirm request cancellation" className="mt-2 border-t border-[#EEE4D5] pt-2">
                  <p className="text-xs">This will permanently delete the request and stop the driver search.</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" disabled={!!cancelling} onClick={() => setConfirming("")} className="rounded-lg border border-[#E1D2B5] px-3 py-2 text-xs font-bold disabled:opacity-50">Keep request</button>
                    <button type="button" disabled={!!cancelling} onClick={() => cancelRequest(item)} className="rounded-lg bg-[#8B2720] px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{cancelling === requestVersionKey(item) ? "Cancelling…" : "Cancel and delete"}</button>
                  </div>
                </div>
              ) : (
                <button type="button" disabled={!!cancelling} onClick={() => { setConfirming(requestVersionKey(item)); setFeedback(null); }} className="mt-1 min-h-9 text-xs font-extrabold text-[#8B2720] underline underline-offset-2 disabled:opacity-50">Cancel request</button>
              ))}
            </div>
          </li>)}
        </ul>
      </div>
    ))}
  </section>;
}

function requestVersionKey(item) {
  return String(item?.id || "") + ":" + String(item?.cancelVersion || "");
}
