import {createHash,timingSafeEqual} from "node:crypto";
export const ORDER_EVENT_LIMIT=2000;
export function orderCapacity(s){const retained=(s.orderEvents||[]).length;return {retained,limit:ORDER_EVENT_LIMIT,remaining:Math.max(0,ORDER_EVENT_LIMIT-retained),warning:retained>=ORDER_EVENT_LIMIT*0.8,full:retained>=ORDER_EVENT_LIMIT};}
const sha=x=>createHash("sha256").update(x).digest("hex");
const safeId=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,100}$/.test(x);
const cents=x=>Number.isSafeInteger(x)&&x>=0&&x<=1000000000;
const time=x=>Number.isSafeInteger(x)&&x>0&&x<4102444800;
const equal=(a,b)=>typeof a==="string"&&typeof b==="string"&&Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
export function webhookEnabled({apiKey="",hookSecret="",durable=false}={}){
 return durable===true&&typeof apiKey==="string"&&apiKey.length>=16&&typeof hookSecret==="string"&&/^[A-Za-z0-9_-]{43,128}$/.test(hookSecret);
}
export function authenticateEvent(body,provided,config){
 return webhookEnabled(config)&&equal(provided,config.hookSecret)&&equal(body?.signature,sha(config.apiKey));
}
export function parseEvent(body){
 if(!body||!["paid","refunded"].includes(body.type)||!safeId(body.id)||!cents(body.price)||typeof body.currency!=="string"||!/^[A-Z]{3}$/.test(body.currency)||!Array.isArray(body.items)||body.items.length<1||body.items.length>50)throw Error("Invalid order event");
 const items=body.items.map(x=>{const q=typeof x?.quantity==="string"&&/^\d{1,4}$/.test(x.quantity)?Number(x.quantity):x?.quantity;if(!safeId(x?.product_key)||!Number.isSafeInteger(q)||q<1||q>9999)throw Error("Invalid order item");return {productKey:x.product_key,quantity:q};});
 items.sort((a,b)=>a.productKey.localeCompare(b.productKey)||a.quantity-b.quantity);
 const at=body.type==="paid"?body.date:body.date_refunded;
 if(!time(at))throw Error("Invalid event time");
 if(body.type==="refunded"&&(!cents(body.amount_refunded)||body.amount_refunded<1||body.amount_refunded>body.price))throw Error("Invalid refund amount");
 // No customer names, email addresses, IP addresses, license keys or signatures retained.
 const event={transactionId:body.id,type:body.type,currency:body.currency,priceCents:body.price,items,at,refundCents:body.type==="refunded"?body.amount_refunded:null};
 return {...event,eventId:sha(JSON.stringify(event))};
}
export function ingestEvent(s,event,now=Date.now()){
 s.orderEvents??=[];
 if(s.orderEvents.some(x=>x.eventId===event.eventId))return {duplicate:true};
 if(s.orderEvents.length>=ORDER_EVENT_LIMIT)throw Error("Maximum retained order events");
 const listings=s.storeListings||[];
 const matches=event.items.map(item=>({productKey:item.productKey,listingId:listings.find(l=>l.productKey===item.productKey&&l.state!=="retired")?.id??null}));
 s.orderEvents.push({...event,matches,receivedAt:now,source:"payhip_authenticated_notification"});
 s.audit.unshift({action:"payhip_order_notification_received",at:now});s.audit=s.audit.slice(0,100);
 return {duplicate:false};
}
export function orderStatus(s){
 const groups=new Map();
 for(const e of s.orderEvents||[]){const a=groups.get(e.transactionId)||[];a.push(e);groups.set(e.transactionId,a);}
 return [...groups.entries()].map(([transactionId,events])=>{
  const paid=events.filter(e=>e.type==="paid"),refunds=events.filter(e=>e.type==="refunded");
  const first=paid[0]||refunds[0],conflict=paid.length>1||events.some(e=>e.currency!==first.currency||e.priceCents!==first.priceCents||JSON.stringify(e.items)!==JSON.stringify(first.items));
  const full=refunds.some(e=>e.refundCents===first.priceCents);
  const state=conflict||!paid.length?"reconciliation_required":full?"full_refund_reported":refunds.length?"refund_review_required":paid.length?"payment_reported":"reconciliation_required";
  return {transactionId,currency:first.currency,priceCents:first.priceCents,items:first.items,matches:first.matches,state,refundEvents:refunds.length,receivedAt:Math.max(...events.map(e=>e.receivedAt)),delivery:"managed_by_payhip_not_verified",source:"authenticated_webhook_report",settlementVerified:false};
 }).sort((a,b)=>b.receivedAt-a.receivedAt);
}
