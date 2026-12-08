export const rideCategoryLabels = Object.freeze({
  school: "School",
  office: "Office",
  tuition: "Tuition",
  unclassified: "Unclassified",
});

export const rideHistoryFilters = Object.freeze(["all", "school", "office", "tuition"]);

export function completedRideHistory(trips) {
  return trips
    .filter(trip => String(trip?.status || "").trim().toLowerCase() === "completed")
    .map(trip => {
      // The existing parent trip endpoint was built for school transport.
      // Only a completed trip carrying an explicit category can represent another ride type.
      const recorded = typeof trip.rideCategory === "string" ? trip.rideCategory.trim().toLowerCase() : "";
      const category = !recorded ? "school" : rideHistoryFilters.slice(1).includes(recorded) ? recorded : "unclassified";
      return { trip, category };
    })
    .sort(({ trip: a }, { trip: b }) =>
      (Date.parse(b.startTime || b.createdAt) || 0) - (Date.parse(a.startTime || a.createdAt) || 0));
}

export function filterRideHistory(history, category) {
  return category === "all" ? history : history.filter(ride => ride.category === category);
}
