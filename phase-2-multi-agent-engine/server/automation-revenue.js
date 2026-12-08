import {orderStatus,orderCapacity} from "./automation-orders.js";
// Report retained notification cohorts, not cash, accounting revenue or verified payouts.
// Never combine currencies or add owner observations to webhook totals.
export function revenueReport(s,{durable=false,ingestionEnabled=false}={}){
 const events=s.orderEvents||[], groups=new Map();
 for(const e of events){const g=groups.get(e.transactionId)||[];g.push(e);groups.set(e.transactionId,g);}
 const currencies=new Map(),daily=new Map(),review=[];
 const zero=()=>({paidOrders:0,reportedGrossMinor:0,fullRefundOrders:0,reportedFullRefundMinor:0,unresolvedOrders:0,resolvedSubtotalMinor:0});
 function bucket(map,key,meta){if(!map.has(key))map.set(key,{...meta,...zero()});return map.get(key);}
 for(const o of orderStatus(s)){
  const history=groups.get(o.transactionId),paid=history.find(e=>e.type==="paid");
  if(o.state==="reconciliation_required"){review.push({transactionId:o.transactionId,state:o.state,reason:paid?"conflicting_notifications":"missing_purchase_notification"});continue;}
  const date=new Date(paid.at*1000).toISOString().slice(0,10);
  const a=bucket(currencies,o.currency,{currency:o.currency}),d=bucket(daily,date+":"+o.currency,{date,currency:o.currency});
  for(const g of [a,d]){
   g.paidOrders++;g.reportedGrossMinor+=o.priceCents;
   if(o.state==="full_refund_reported"){g.fullRefundOrders++;g.reportedFullRefundMinor+=o.priceCents;}
   else if(o.state==="refund_review_required"){g.unresolvedOrders++;}
   else if(o.state==="payment_reported"){g.resolvedSubtotalMinor+=o.priceCents;}
  }
  if(o.state==="refund_review_required")review.push({transactionId:o.transactionId,state:o.state,reason:"partial_or_ambiguous_refund"});
 }
 const rows=[...currencies.values()].sort((a,b)=>a.currency.localeCompare(b.currency));
 return {source:"retained_payhip_notifications_unverified",coverage:"retained_events_only",durable,ingestionEnabled,capacity:orderCapacity(s),
  currencies:rows,dailyPurchaseCohorts:[...daily.values()].sort((a,b)=>a.date.localeCompare(b.date)||a.currency.localeCompare(b.currency)),
  reviewCount:review.length,review:review.sort((a,b)=>a.transactionId.localeCompare(b.transactionId)),
  verifiedPayouts:null,fees:null,profit:null,ownerObservationCount:(s.observations||[]).length,
  notes:["Amounts are raw provider minor units, grouped by currency; no exchange conversion.","Full refunds are assigned to original purchase cohorts, not refund dates. Partial or conflicting events require review.","Resolved subtotal excludes unresolved orders and fees. No payout, settlement, or delivery verification.","Owner observations are separate and are never added to notification totals."]};
}
