import {randomUUID} from "node:crypto";
import {findOutput,readiness} from "./automation-packaging.js";
export const storefront=Object.freeze({id:"payhip",name:"Payhip",storeUrl:"https://payhip.com/KeepitRollinWorldwide",productCreation:"manual_upload_required",payments:"handled_by_storefront",automaticPublishing:false});
const keyPattern=/^[A-Za-z0-9_-]{1,80}$/;
export function normalizeProductLink(value){
 if(typeof value!=="string"||value.length>250)throw Error("Invalid Payhip product link");
 let u;try{u=new URL(value);}catch{throw Error("Invalid Payhip product link");}
 const m=u.pathname.match(/^\/b\/([A-Za-z0-9_-]{1,80})\/?$/);
 if(u.protocol!=="https:"||u.hostname!=="payhip.com"||u.port||u.username||u.password||!m||u.search||u.hash)throw Error("Invalid Payhip product link");
 return {key:m[1],url:"https://payhip.com/b/"+m[1]};
}
export async function verifyPayhip({apiKey="",fetcher=fetch}={}){
 if(!apiKey)return {state:"not_connected",productCreation:"unsupported"};
 try{
  const res=await fetcher("https://payhip.com/api/v2/coupons?limit=1&offset=0",{method:"GET",headers:{"payhip-api-key":apiKey,Accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(8000)});
  if(!res.ok){await res.body?.cancel().catch(()=>{});return {state:"authorization_unverified",productCreation:"unsupported"};}
  if(!res.body)throw Error("No body");
  const reader=res.body.getReader(),chunks=[];let n=0;
  try{while(true){const {value,done}=await reader.read();if(done)break;n+=value.byteLength;if(n>32000){await reader.cancel();throw Error("Response too large");}chunks.push(Buffer.from(value));}}finally{reader.releaseLock();}
  const data=JSON.parse(Buffer.concat(chunks).toString("utf8"));
  return {state:Array.isArray(data?.data?.coupons)?"coupon_read_verified":"authorization_unverified",productCreation:"unsupported"};
 }catch{return {state:"authorization_unverified",productCreation:"unsupported"};}
}
const audit=(s,action,now)=>{s.audit.unshift({action,at:now});s.audit=s.audit.slice(0,100);};
function validated(s,runId,division){
 const {out}=findOutput(s,runId,division),p=readiness(s,runId,division);
 if(!p.buyer?.approved||p.quality.failures)throw Error("Invalid listing: buyer package and quality checks must be reviewed first");
 if(p.quality.checks.some(c=>c.id==="seller_claims"&&c.state==="review"))throw Error("Invalid listing: seller claims flagged; resolve before handoff");
 return {out,p};
}
export function prepareListing(s,input,now=Date.now()){
 const {runId,division,priceCents}=input||{};
 if(!Number.isSafeInteger(priceCents)||priceCents<0||priceCents>1000000)throw Error("Invalid price in USD cents");
 const {out,p}=validated(s,runId,division);
 s.storeListings??=[];
 const previous=s.storeListings.find(x=>x.runId===runId&&x.division===division&&x.state!=="retired");
 if(previous){if(previous.fingerprint===p.buyer.fingerprint&&previous.priceCents===priceCents)return previous;throw Error("Invalid listing: retire previous handoff before replacing it");}
 if(s.storeListings.length>=100)throw Error("Maximum 100 store listings");
 const title=out.topic+" "+(p.buyer.format==="prompts"?"Prompt Pack":"Business Template Kit");
 // Exclude internal seller notes from the customer-facing listing copy.
 const description=out.artifacts.listing.split(/\n\nSeller:/i)[0].trim();
 const row={id:randomUUID(),runId,division,fingerprint:p.buyer.fingerprint,platform:"payhip",title,description,priceCents,currency:"USD",files:p.buyer.files.map(f=>f.name),state:"handoff_ready",createdAt:now,productKey:null,productUrl:null};
 s.storeListings.push(row);audit(s,"store_handoff_prepared",now);return row;
}
export function recordListingLink(s,id,input,now=Date.now()){
 const row=(s.storeListings||[]).find(x=>x.id===id);if(!row||row.state==="retired")throw Error("Invalid listing ID");
 const {p}=validated(s,row.runId,row.division);
 if(p.buyer.fingerprint!==row.fingerprint)throw Error("Invalid listing: package changed");
 if(input?.uploadedExactFiles!==true||input?.verifiedStorefront!==true)throw Error("Invalid listing: upload and storefront attestations required");
 const link=normalizeProductLink(input.productUrl);
 if(s.storeListings.some(x=>x.id!==id&&x.state!=="retired"&&x.productKey===link.key))throw Error("Invalid listing: duplicate product key");
 Object.assign(row,{productKey:link.key,productUrl:link.url,state:"owner_reported_listed",reportedAt:now});audit(s,"store_listing_owner_reported",now);return row;
}
export function retireListing(s,id,now=Date.now()){
 const row=(s.storeListings||[]).find(x=>x.id===id);if(!row)throw Error("Invalid listing ID");
 row.state="retired";row.retiredAt=now;audit(s,"store_listing_retired_locally",now);return row;
}
export function listingStatus(s){
 return (s.storeListings||[]).map(row=>{
  let current=false;
  try{const {p}=validated(s,row.runId,row.division);current=p.buyer.fingerprint===row.fingerprint;}catch{}
  return {...row,packageCurrent:current,state:row.state==="retired"?"retired":current?row.state:"review_required",publicationVerified:false,externalActions:false};
 });
}
