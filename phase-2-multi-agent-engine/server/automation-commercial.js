import {factoryProduct,factoryCatalog} from "./automation-factory.js";
import {listingStatus} from "./automation-storefront.js";
import {socialReport} from "./automation-social.js";
import {createHash} from "node:crypto";
export function commercialReview(s,runId,division){
 const p=factoryProduct(s,runId,division);
 const checks=[{id:"package",passed:p.quality.failures===0},{id:"owner_review",passed:p.approved},{id:"nonempty_description",passed:p.description.trim().length>=40},{id:"buyer_content",passed:p.files.every(f=>f.content.trim().length>=40)}];
 return {runId,division,fingerprint:p.fingerprint,checks,readyForManualHandoff:checks.every(c=>c.passed),publicationVerified:false,deliveryVerified:false,costCents:0};
}
export function commercialReport(s){
 return {products:factoryCatalog(s).products,listings:listingStatus(s),social:socialReport(s),deliveryChecks:s.deliveryChecks||[],publishingEnabled:false,spendingEnabled:false,costCents:0};
}
export function recordDeliveryCheck(s,input,now=Date.now()){
 const l=listingStatus(s).find(x=>x.id===input?.listingId&&x.state==="owner_reported_listed"&&x.packageCurrent);
 if(!l||input.confirmManualTest!==true||input.downloadOpened!==true||input.exactFiles!==true)throw Error("Invalid delivery check");
 const p=commercialReview(s,l.runId,l.division);if(!p.readyForManualHandoff)throw Error("Invalid delivery check: commercial review required");
 const row={listingId:l.id,fingerprint:p.fingerprint,at:now,source:"owner_reported_unverified",deliveryVerified:false};
 s.deliveryChecks=(s.deliveryChecks||[]).filter(x=>x.listingId!==l.id);if(s.deliveryChecks.length>=100)throw Error("Maximum delivery checks");s.deliveryChecks.push(row);return row;
}
export function clipPlan(input){
 const {durationSeconds,cues}=input||{};
 if(!Number.isFinite(durationSeconds)||durationSeconds<=0||durationSeconds>14400||!Array.isArray(cues)||cues.length>1000)throw Error("Invalid clip input");
 const clean=cues.map(c=>{if(!Number.isFinite(c.start)||!Number.isFinite(c.end)||c.start<0||c.end<=c.start||c.end>durationSeconds||typeof c.text!=="string"||!c.text.trim()||c.text.length>500)throw Error("Invalid caption cue");return {start:c.start,end:c.end,text:c.text.trim()}}).sort((a,b)=>a.start-b.start);
 const candidates=clean.map((c,i)=>{const end=Math.min(durationSeconds,c.start+30);const captions=clean.slice(i).filter(x=>x.start<end).map(x=>({start:x.start-c.start,end:Math.min(x.end,end)-c.start,text:x.text}));return {start:c.start,end,captions,score:captions.map(x=>x.text).join(" ").split(/\s+/).length}}).filter(x=>x.end-x.start>=5).sort((a,b)=>b.score-a.score);
 const clips=[];for(const c of candidates){if(clips.length>=10)break;if(clips.every(x=>c.end<=x.start||c.start>=x.end))clips.push(c)}
 return {clips,method:"transcript_density_heuristic",mediaRendered:false,costCents:0};
}
