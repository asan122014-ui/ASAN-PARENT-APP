import { useLocation, useNavigate } from "react-router-dom";
import { MapPin, Clock, User } from "lucide-react";

function TripDetails() {
  const { state } = useLocation();
  const navigate = useNavigate();

  const trip = state?.trip;

  /* ================= SAFETY ================= */
  if (!trip) {
    return (
      <div className="parent-secondary"><div className="parent-shell"><button type="button" onClick={() => navigate("/app?tab=trips")} className="parent-back">Back to trips</button><p className="parent-card parent-reading mt-4 p-4" role="status">No trip details are available.</p></div></div>
    );
  }

  /* ================= 🔥 SINGLE CHILD ================= */
  const child = trip?.child || null;

  /* ================= ETA ================= */
  const eta = trip?.eta ?? "--";

  /* ================= TIME ================= */
  const formatTime = (date) => {
    if (!date) return "--";
    return new Date(date).toLocaleString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      day: "2-digit",
      month: "short",
    });
  };

  return (
    <div className="parent-secondary">

      <div className="parent-shell">
      <header className="mb-5 flex items-center gap-3">
        <button
          onClick={() => navigate(-1)}
          className="parent-back"
        >
          ← Back
        </button>

        <h1 className="parent-page-heading">
          Trip Details
        </h1>
      </header>

      {/* CONTENT */}
      <div className="space-y-4">

        {/* ================= 🔥 CHILD (ONLY ONE) ================= */}
        <div className="parent-card p-4">

          <div className="flex items-center gap-2 mb-3">
            <User size={16} />
            <span className="font-medium">
              Student Details
            </span>
          </div>

          {child ? (
            <div className="flex justify-between items-center py-2">
              <span className="text-sm font-medium">
                {child.name || trip.childName || "Student"}
              </span>

              <span
                className={`text-xs px-2 py-1 rounded-full
                  ${
                    child.status === "waiting"
                      ? "bg-yellow-100 text-yellow-700"
                      : child.status === "onboard"
                      ? "bg-blue-100 text-blue-700"
                      : child.status === "dropped"
                      ? "bg-green-100 text-green-700"
                      : "bg-gray-100 text-gray-500"
                  }
                `}
              >
                {child.status || "unknown"}
              </span>
            </div>
          ) : (
            <p className="text-sm text-[#565049]">
              No student found
            </p>
          )}
        </div>

        {/* ================= ROUTE ================= */}
        <div className="parent-card p-4">

          <div className="flex items-center gap-2">
            <MapPin size={16} />
            <span>
              {trip.route?.from || "--"} → {trip.route?.to || "--"}
            </span>
          </div>

          <div className="flex items-center gap-2 mt-3">
            <Clock size={16} />
            <span>ETA: {eta}</span>
          </div>

          <div className="mt-3 text-[14px] text-[#565049]">
            Started: {formatTime(trip.startTime)}
          </div>

          <div className="mt-1 text-[14px] text-gray-500">
            Status: {trip.status}
          </div>

        </div>

        {/* ================= BUTTON ================= */}
        <button
          onClick={() =>
            navigate("/tracking", { state: { trip } })
          }
          className="parent-button parent-button--brand w-full"
        >
          Open Live Tracking
        </button>

      </div>
      </div>
    </div>
  );
}

export default TripDetails;