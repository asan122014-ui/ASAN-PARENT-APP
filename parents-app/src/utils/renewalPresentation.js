export function renewalPresentation(booking, now=Date.now()) {
 const ended=Number.isFinite(Date.parse(booking.serviceEndsAt))&&Date.parse(booking.serviceEndsAt)<=now;
 const offer=booking.renewalOffer;
 const base={canPay:false,canReplace:false};
 if(booking.renewalDecision==='end')return {...base,title:'Renewal stopped',message:'You chose to end after this month. No renewal payment is scheduled.'};
 if(booking.renewalWorkflow!=='enabled')return {...base,title:'Renewal unavailable',message:'Renewal is temporarily unavailable. No payment will be requested.'};
 if(offer?.status==='accepted')return {...base,canPay:ended,title:'Captain confirmed',message:ended?'Your Captain has accepted. Review the next service period and price before paying.':'Your Captain has accepted. You can pay for the next month after the current paid period ends.'};
 if(offer?.status==='declined'||offer?.status==='expired'||(!offer&&ended)||(offer?.status==='pending'&&Date.parse(offer.expiresAt)<=now))return {...base,canReplace:true,title:'Your Captain will not continue next month',message:'Find another Captain using your saved child and route details. No renewal payment has been taken.'};
 return {...base,title:'Waiting for Captain confirmation',message:'Your Captain has until the end of this service period to respond. You will be notified before any renewal payment is requested.'};
}