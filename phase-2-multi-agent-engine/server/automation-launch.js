import {randomUUID,createHash} from "node:crypto";
import {revenueReport} from "./automation-revenue.js";
import {orderStatus} from "./automation-orders.js";
import {profitReport} from "./automation-profit.js";
import {publicResearch} from "./automation-adapters.js";
const day=86400000, categories=["delivery","refund","product_question","billing","other"];
const fingerprint=x=>createHash("sha256").update(JSON.stringify(x)).digest("hex");
function retained(s,id){return orderStatus(s).find(o=>o.transactionId===id)}
function requireDurable(c){if(!c?.durable)throw Error("Invalid launch action: durable storage required")}
export function launchReport(s,c={}){
 const revenue=revenueReport(s,c),reviews=(s.launchReviews||[]).map(x=>({...x,current:!!retained(s,x.transactionId)&&x.fingerprint===fingerprint(retained(s,x.transactionId))}));
 return {costCents:0,spendingEnabled:false,externalPublishing:false,refundExecution:false,durable:!!c.durable,researchAvailable:!!c.researchEnabled,paused:s.paused,advertising:{eligibilityVerified:false,paidAdsEnabled:false,requirements:["Verify channel eligibility directly with provider","Confirm rights and advertiser-friendly content","No artificial clicks or engagement","No paid advertising without authorization"]},sales:revenue,orderReview:reviews,support:s.launchSupport||[],cycle:s.launchCycle||null,security:{customerContactDataRequired:false,ownerAuthorizationRequired:true,externalWrites:false},blockers:[...(!c.durable?["Durable storage required"]:[]),...(!c.researchEnabled?["Public research disabled"]:[]),"Verify storefront payment, delivery and payout","Authorized publishing and billing adapters required","Live commercial test not verified"]};
}
export function reviewOrder(s,input,c={},now=Date.now()){
 requireDurable(c);const o=retained(s,input?.transactionId);
 if(!o||input.confirmManual!==true||!["matches_provider","needs_review"].includes(input.decision))throw Error("Invalid order review");
 const row={transactionId:o.transactionId,fingerprint:fingerprint(o),decision:input.decision,at:now,source:"owner_reported_unverified",settlementVerified:false};
 s.launchReviews??=[];const i=s.launchReviews.findIndex(x=>x.transactionId===o.transactionId);
 if(i>=0)s.launchReviews[i]=row;else{if(s.launchReviews.length>=2000)throw Error("Maximum order reviews");s.launchReviews.push(row)}return row;
}
export function supportCase(s,input,c={},now=Date.now()){
 requireDurable(c);if(!retained(s,input?.transactionId)||!categories.includes(input.category)||input.confirmLocal!==true)throw Error("Invalid support case");
 s.launchSupport??=[];const existing=s.launchSupport.find(x=>x.transactionId===input.transactionId&&x.category===input.category&&x.state==="open");if(existing)return existing;
 if(s.launchSupport.length>=200)throw Error("Maximum support cases");
 const row={id:randomUUID(),transactionId:input.transactionId,category:input.category,state:"open",at:now,replyDraft:input.category==="refund"?"Thank you for contacting us. We will review your purchase against our refund policy and confirm the next step.": "Thank you for contacting us. We will review your purchase and help resolve your request.",externalActions:false};s.launchSupport.push(row);return row;
}
export function closeSupport(s,id,input,c={},now=Date.now()){
 requireDurable(c);const x=(s.launchSupport||[]).find(x=>x.id===id);
 if(!x||x.state!=="open"||input?.confirmManualResolution!==true)throw Error("Invalid support resolution");
 x.state="owner_reported_resolved";x.resolvedAt=now;return x;
}
export function configureLaunchCycle(s,input,c={}){
 requireDurable(c);if(typeof input?.enabled!=="boolean"||input.confirmLocal!==true)throw Error("Invalid improvement cycle");
 if(input.enabled&&(!c.researchEnabled||input.confirmPublic!==true||typeof input.topic!=="string"||!input.topic.trim()||input.topic.length>100))throw Error("Invalid public research consent or topic");
 s.launchCycle={...s.launchCycle,enabled:input.enabled,topic:input.enabled?input.topic.trim():null,revision:randomUUID()};return s.launchCycle;
}
export function claimLaunchCycle(s,c={},now=Date.now()){
 const x=s.launchCycle;if(!c.durable||!c.researchEnabled||s.paused||!s.improvement?.enabled||!x?.enabled||now-(x.lastAttempt||0)<day)return null;
 x.lastAttempt=now;const id=randomUUID();x.claim=id;return {id,revision:x.revision,topic:x.topic,at:now};
}
export function finishLaunchCycle(s,claim,evidence,c={},now=Date.now()){
 const x=s.launchCycle;if(!c.durable||!c.researchEnabled||s.paused||!s.improvement?.enabled||!x?.enabled||x.claim!==claim.id||x.revision!==claim.revision)return null;
 const p=profitReport(s,now),r=revenueReport(s,c);
 x.last={at:now,topic:claim.topic,evidence,channels:p.groups.map(g=>({division:g.division,channel:g.channel,visits:g.visits,orders:g.orders,recommendation:g.recommendation})),sales:r.currencies,reviewCount:r.reviewCount,nextAction:p.groups.find(g=>g.visits>=100)?.recommendation||"Collect qualified traffic and sales observations",source:"separate_unverified_sources",externalActions:false,costCents:0};delete x.claim;return x.last;
}
export async function researchLaunch(claim,c={}){return publicResearch(claim.topic,{enabled:c.researchEnabled})}
