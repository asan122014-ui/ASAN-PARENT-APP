const ongoing = new Set(["quoted","awaiting_driver","driver_searching","driver_accepted","awaiting_payment","active"]);
const normalized = value => String(value || "").normalize("NFKC").trim().replace(/\s+/gu," ").toLocaleLowerCase("en-IN");
const childKey = child => JSON.stringify([normalized(child?.name), normalized(child?.school)]);

export function existingChildRideNames(children, bookings, now = Date.now()) {
  const existing = new Set();
  for (const booking of Array.isArray(bookings) ? bookings : []) {
    if (!ongoing.has(booking?.status)) continue;
    if (booking.serviceEndsAt && Number.isFinite(Date.parse(booking.serviceEndsAt)) && Date.parse(booking.serviceEndsAt) <= now) continue;
    const saved = Array.isArray(booking.children) && booking.children.length ? booking.children : [booking.child];
    for (const child of saved) if (normalized(child?.name) && normalized(child?.school)) existing.add(childKey(child));
  }
  return [...new Set(children.filter(child => normalized(child?.name) && normalized(child?.school) && existing.has(childKey(child))).map(child=>child.name.trim()))];
}

// Read the signed-in parent's booking pages, not just the first 50 records.
export async function readBookingHistoryForWarning(api, {signal} = {}) {
  const bookings=[], seen=new Set();
  let cursor;
  for(let page=0;page<10;page++) {
    // Match the dashboard's proven first-page request exactly. Follow cursors
    // without changing the server's default page size; never infer emptiness.
    const config={timeout:10000,...cursor&&{params:{cursor}},...signal&&{signal}};
    const response=await api.get("/bookings/mine",config);
    const payload=response?.data;
    if(payload?.success!==true || !Array.isArray(payload.data) || typeof payload.pagination?.hasMore!=="boolean")throw Error("Unable to check existing rides. Please try again.");
    bookings.push(...payload.data);
    if(!payload.pagination.hasMore)return bookings;
    cursor=payload.pagination.nextCursor;
    if(typeof cursor!=="string" || !cursor || seen.has(cursor))throw Error("Unable to check existing rides. Please try again.");
    seen.add(cursor);
  }
  throw Error("There are too many previous rides to safely check. Contact support.");
}
