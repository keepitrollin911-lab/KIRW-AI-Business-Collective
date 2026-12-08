import {randomUUID,createHash} from "node:crypto";
import {findOutput} from "./automation-packaging.js";
import {inspectOutput} from "./automation-quality.js";
import {listingStatus} from "./automation-storefront.js";
export const platforms=Object.freeze([{id:"youtube",name:"YouTube Shorts",format:"vertical video",url:"https://studio.youtube.com/"},{id:"tiktok",name:"TikTok",format:"vertical video",url:"https://www.tiktok.com/upload"},{id:"instagram",name:"Instagram Reels",format:"vertical video",url:"https://www.instagram.com/"},{id:"facebook",name:"Facebook Reels",format:"vertical video",url:"https://business.facebook.com/"},{id:"pinterest",name:"Pinterest",format:"image or video pin",url:"https://www.pinterest.com/"}]);
const DAY=86400000,HOUR=3600000;
const clean=(v,n)=>String(v??"").replace(/[\x00-\x1f\x7f<>]/g," ").trim().slice(0,n);
const hash=x=>createHash("sha256").update(JSON.stringify(x)).digest("hex");
const note=(s,action,at)=>{s.audit.unshift({action,at});s.audit=s.audit.slice(0,100);};
function destination(id){const p=platforms.find(x=>x.id===id);if(!p)throw Error("Invalid platform");return p;}
function makeDraft(s,runId,division,platform){
 const {out}=findOutput(s,runId,division),p=destination(platform),q=inspectOutput(out);
 if(q.failures||q.checks.some(c=>c.id==="seller_claims"&&c.state==="review"))throw Error("Invalid distribution: quality checks failed or claims require review");
 const topic=clean(out.topic,100);if(!topic)throw Error("Invalid distribution topic");
 const tags=[...new Set(topic.normalize("NFKD").match(/[A-Za-z0-9]{3,}/g)?.map(x=>"#"+x.toLowerCase())||[])].slice(0,4);
 const listing=listingStatus(s).find(l=>l.runId===runId&&l.division===division&&l.packageCurrent&&l.state==="owner_reported_listed");
 const cta=listing?.productUrl?"Product details: "+listing.productUrl:"Try the idea and evaluate your own results.";
 const copy={youtube:["A small experiment: "+topic,"Explore "+topic+". Start with one useful step. "+cta],tiktok:[topic,"Try a small experiment with "+topic+". "+cta],instagram:[topic,"One idea, one practical step: "+topic+". "+cta],facebook:[topic,"Here is a starting point for "+topic+". "+cta],pinterest:["Explore "+topic,"Save this idea for your next project. "+cta]}[platform];
 const disclosure=listing?"Disclosure: promotional content for our own product.":division==="affiliate"?"No affiliate link included. Add any required affiliate disclosure before posting.":"";
 const draft={title:clean(copy[0],100),caption:[copy[1],disclosure,tags.join(" ")].filter(Boolean).join("\n\n"),hashtags:tags,format:p.format,assetPlan:out.production||null,destination:p.url,productLink:listing?.productUrl||null,linkVerification:listing?"owner_reported":"none",publication:"blocked",costCents:0};
 return {...draft,fingerprint:hash(draft)};
}
export function prepareDistribution(s,input,now=Date.now()){
 const {runId,division,platformIds,startAt}=input||{};
 if(!Array.isArray(platformIds)||!platformIds.length||platformIds.length>platforms.length||new Set(platformIds).size!==platformIds.length)throw Error("Invalid platform selection");
 platformIds.forEach(destination);
 if(!Number.isSafeInteger(startAt)||startAt<now||startAt>now+30*DAY)throw Error("Invalid schedule time: choose a future time within 30 days");
 s.distribution??=[];
 const rows=platformIds.map((platform,i)=>{const draft=makeDraft(s,runId,division,platform),scheduledAt=startAt+i*HOUR;return {id:randomUUID(),runId,division,platform,scheduledAt,createdAt:now,draft,state:"scheduled_draft"};});
 for(const row of rows){if(s.distribution.some(x=>x.state!=="cancelled"&&x.platform===row.platform&&(x.draft.fingerprint===row.draft.fingerprint||Math.abs(x.scheduledAt-row.scheduledAt)<DAY)))throw Error("Invalid distribution: duplicate content or less than 24 hours between posts on a platform");}
 if(s.distribution.length+rows.length>100)throw Error("Maximum 100 distribution records");
 s.distribution.push(...rows);note(s,"distribution_drafts_scheduled",now);return rows;
}
function freshDraft(s,row){try{return makeDraft(s,row.runId,row.division,row.platform).fingerprint===row.draft.fingerprint;}catch{return false;}}
export function distributionStatus(s,now=Date.now()){
 return (s.distribution||[]).map(row=>({...row,reviewCurrent:freshDraft(s,row),state:row.state==="cancelled"||row.state==="owner_reported_posted"?row.state:!freshDraft(s,row)?"review_required":row.scheduledAt<=now?"due_for_manual_handoff":"scheduled_draft",publicationVerified:false,externalActions:false}));
}
export function reviewDistribution(s,id,input,now=Date.now()){
 const row=(s.distribution||[]).find(x=>x.id===id);
 if(!row||row.state==="cancelled"||row.state==="owner_reported_posted"||!freshDraft(s,row))throw Error("Invalid distribution record or stale draft");
 if(input?.fingerprint!==row.draft.fingerprint||input?.rights!==true||input?.accuracy!==true||input?.finalMedia!==true||input?.disclosures!==true)throw Error("Invalid review: confirm exact draft, media, rights, accuracy and disclosures");
 row.review={fingerprint:row.draft.fingerprint,at:now};note(s,"distribution_owner_reviewed",now);return row;
}
export function reportPosted(s,id,input,now=Date.now()){
 const row=(s.distribution||[]).find(x=>x.id===id);
 if(!row||row.state!=="scheduled_draft"||row.scheduledAt>now||s.paused||!freshDraft(s,row)||row.review?.fingerprint!==row.draft.fingerprint||input?.posted!==true)throw Error("Invalid distribution: due, reviewed draft and owner confirmation required");
 row.state="owner_reported_posted";row.reportedAt=now;note(s,"distribution_owner_reported_posted",now);return row;
}
export function cancelDistribution(s,id,now=Date.now()){
 const row=(s.distribution||[]).find(x=>x.id===id);if(!row||row.state==="owner_reported_posted")throw Error("Invalid distribution record");
 row.state="cancelled";note(s,"distribution_cancelled_locally",now);return row;
}
