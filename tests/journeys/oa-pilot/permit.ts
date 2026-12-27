export type PilotReview={
  tenant:string;provider:'dingtalk'|'feishu';actor:string;applicant:string;claim:string;
  revision:number;confirmedRevision:number;amountMinor:number;verifiedAmount:number;ceiling:number;
  enterprise:boolean;finance:boolean;noPayment:boolean;read:boolean;send:boolean;
  verified:boolean;priorAttempts:number;stopped:boolean;
};

// This verdict applies only to a rehearsal. It cannot enable a connector.
export function checkPilot(tenant:string,provider:PilotReview['provider'],capMinor:number,review:PilotReview){
  if(!tenant||review.tenant!==tenant||review.provider!==provider||!review.read||
    !review.actor||review.actor!==review.applicant)return {permit:false,reason:'denied'};
  if(review.stopped!==false||review.priorAttempts!==0||!review.verified)return {permit:false,reason:'reconcile'};
  if(!review.enterprise||!review.finance||!review.noPayment||!review.send)return {permit:false,reason:'permission'};
  if(!review.claim||!Number.isSafeInteger(review.revision)||review.revision<1||review.confirmedRevision!==review.revision)
    return {permit:false,reason:'confirm'};
  if(![capMinor,review.ceiling,review.amountMinor].every(value=>Number.isSafeInteger(value)&&value>0)||
    review.amountMinor!==review.verifiedAmount||review.amountMinor>Math.min(capMinor,review.ceiling))
    return {permit:false,reason:'amount'};
  return {permit:true,reason:'rehearsal'};
}
