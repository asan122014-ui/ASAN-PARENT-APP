const validId=value=>typeof value==='string'&&/^[a-f0-9]{24}$/.test(value);
// A push event may contain an ID, but never trust its URL, body or target route.
export function parentNotificationEntry(event){const item=event?.notification||event||{}; const id=item.data?.notificationId||item._id; return validId(id)?'/notification/'+id:'/app?tab=notifications';}
export function parentNotificationAction(ownedNotice,booking){const key=String(ownedNotice?.notificationKey||ownedNotice?.type||'').toUpperCase();const meta=ownedNotice?.meta||{};
 if(['RIDE_ATTENDANCE_CONFIRM','CAPTAIN_AVAILABILITY_CONFIRMED','CAPTAIN_AVAILABILITY_UNAVAILABLE'].includes(key))return {to:'/daily-attendance',label:'View ride attendance'};
 if(['DIRECT_OFFER_DECLINED','DIRECT_OFFER_EXPIRED','CAPTAIN_REQUEST_DECLINED','CAPTAIN_REQUEST_EXPIRED'].includes(key))return {to:'/app?tab=home',label:'View your request'};
 if(['BOOKING_RENEWAL_ACCEPTED','BOOKING_RENEWAL_DECLINED','BOOKING_RENEWAL_EXPIRED'].includes(key))return {to:'/app?tab=home',label:'View renewal options'};
 if(validId(meta.invoiceId))return {to:'/invoice/'+meta.invoiceId,label:'View invoice'};
 if(validId(meta.bookingId)&&booking?._id===meta.bookingId&&['awaiting_payment','active','expired'].includes(booking.status)&&(/PAY|PAID|COUPON|RENEW|SERVICE|ACCEPTED|CONFIRMED/.test(key)))return {to:'/booking-payment/'+meta.bookingId,label:booking.status==='awaiting_payment'?'Review payment':'View ride payment'};
 if(/TRIP_COMPLETED|TRIP_ENDED|TRIP_CANCELLED|DROPPED|DROP_OFF/.test(key))return {to:'/app?tab=trips',label:'View ride history'};
 if(/TRIP|PICKUP|DROP|APPROACH|ARRIV|EMERGENCY/.test(key))return {to:'/app?tab=tracking',label:'View ride tracking'};
 if(/PAYMENT|INVOICE|COUPON|REFUND/.test(key))return {to:'/app?tab=billing',label:'View payments'};
 if(/BOOKING|DRIVER|ROUTE|COMMUTE|ASSIGNMENT|ATTENDANCE|HOLIDAY/.test(key))return {to:'/app?tab=home',label:'View your rides'};
 if(/ACCOUNT_SECURITY/.test(key))return {to:'/app?tab=profile',label:'View profile'};
 return null;
}
export {validId as isNotificationReference};
