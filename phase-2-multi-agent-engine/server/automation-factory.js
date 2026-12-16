import {randomUUID} from "node:crypto";
import {divisionEnabled} from "./automation-command.js";
import {inspectOutput} from "./automation-quality.js";
import {summarize} from "../public/autopilot/engine.mjs";
import {nextRunSlot} from "./automation-run-retention.js";
import {createHash} from "node:crypto";
import {buyerPackage,findOutput,readiness,reviewBuyer,exportArchive} from "./automation-packaging.js";
import {prepareListing} from "./automation-storefront.js";
import {zipFiles} from "../public/gold-rush/zip.mjs";
import {isFactoryOutput as eligible,runCapacity} from "./automation-run-retention.js";
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[c]));
export function cover(out){
 const words=String(out.topic||"Business").slice(0,100).split(/\s+/),lines=[];
 for(const word of words){for(const chunk of word.match(/.{1,22}/gu)||[]){if(lines.length&&lines.at(-1).length+chunk.length<23)lines[lines.length-1]+=" "+chunk;else lines.push(chunk)}}
 return '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200" viewBox="0 0 1200 1200"><rect width="1200" height="1200" fill="#071510"/><rect x="60" y="60" width="1080" height="1080" rx="36" fill="none" stroke="#48e994" stroke-width="5"/><g font-family="sans-serif" fill="#eafff2"><text x="100" y="150" font-size="32" fill="#48e994">KEEP IT ROLLIN WORLDWIDE</text>'+lines.slice(0,8).map((line,i)=>'<text x="100" y="'+(270+i*75)+'" font-size="58" font-weight="bold">'+esc(line)+'</text>').join("")+'<text x="100" y="990" font-size="40">'+(out.artifacts.format==="prompts"?"PROMPT PACK":"BUSINESS TEMPLATE KIT")+'</text><text x="100" y="1060" font-size="28" fill="#48e994">DIGITAL DOWNLOAD</text></g></svg>';
}
export function factoryProduct(s,runId,division){
 const {out}=findOutput(s,runId,division);if(!eligible(out))throw Error("Invalid factory product type");
 const p=buyerPackage(out),q=readiness(s,runId,division),svg=cover(out);
 const fingerprint=createHash("sha256").update(JSON.stringify([p.fingerprint,svg,out.artifacts.listing,out.artifacts.organicPlan,out.artifacts.seo,p.format==="prompts"?700:1200])).digest("hex");
 const approval=(s.factoryApprovals||[]).find(a=>a.runId===runId&&a.division===division&&a.fingerprint===fingerprint);
 return {runId,division,revisionOf:s.runs.find(r=>r.id===runId)?.revisionOf,title:out.topic,format:p.format,files:p.files,cover:svg,fingerprint,buyerFingerprint:p.fingerprint,quality:q.quality,approved:!!approval&&q.buyer.approved&&!q.quality.failures,suggestedPriceCents:p.format==="prompts"?700:1200,priceBasis:"Unvalidated starting-price hypothesis",description:out.artifacts.listing.split(/\n\nSeller:/i)[0],promotion:out.artifacts.organicPlan,seo:out.artifacts.seo,workers:(out.specialists||[]).map(({id,state})=>({id,state})),externalActions:false,costCents:0};
}
export function factoryCatalog(s){return {products:s.runs.flatMap(r=>r.outputs.filter(eligible).map(o=>{try{const {files,cover,promotion,seo,description,workers,quality,...p}=factoryProduct(s,r.id,o.id);return {...p,fileCount:files.length,qualityFailures:quality.failures};}catch{return {runId:r.id,division:o.id,title:o.topic,blocked:true}}})),paused:s.paused,retention:runCapacity(s.runs),externalActions:false,costCents:0};}
export function reviewFactory(s,runId,division,input){
 const p=factoryProduct(s,runId,division);
 if(input?.fingerprint!==p.fingerprint||typeof input.approved!=="boolean")throw Error("Invalid factory review fingerprint or decision");
 if(input.approved&&(input.reviewedCover!==true||p.quality.failures))throw Error("Invalid factory review: cover and quality checks required");
 reviewBuyer(s,runId,division,{...input,fingerprint:p.buyerFingerprint});
 s.factoryApprovals=(s.factoryApprovals||[]).filter(a=>s.runs.some(r=>r.id===a.runId)&&!(a.runId===runId&&a.division===division));
 if(input.approved)s.factoryApprovals.push({runId,division,fingerprint:p.fingerprint});
 return factoryProduct(s,runId,division);
}
export function factoryListing(s,runId,division,input){
 const p=factoryProduct(s,runId,division);if(!p.approved||input?.fingerprint!==p.fingerprint)throw Error("Invalid factory listing: review exact product first");
 return prepareListing(s,{runId,division,priceCents:input.priceCents});
}
export function factoryArchive(s,runId,division,kind){
 const p=factoryProduct(s,runId,division);
 if(!p.approved)throw Error("Invalid factory export: review exact product first");
 if(kind==="buyer")return exportArchive(s,runId,division,"buyer");
 if(kind!=="seller")throw Error("Invalid factory archive");
 return {name:"KIRW-"+division+"-STOREFRONT.zip",bytes:Buffer.from(zipFiles([{name:"COVER.svg",content:p.cover},{name:"LISTING.txt",content:p.description},{name:"SEO.md",content:p.seo},{name:"PROMOTION.md",content:p.promotion},{name:"START-HERE.txt",content:"Seller materials only. Upload the separate reviewed buyer ZIP. Suggested USD cents: "+p.suggestedPriceCents+". Price is not market validated. Manual Payhip upload required."}]))};
}

// Revisions are independent protected runs. Never mutate a reviewed package or its handoff.
export function reviseFactory(s,runId,division,input){
  if(s.paused)throw Error("Master pause is active");
  if(!divisionEnabled(s,division))throw Error("Invalid division: disabled");
  const original=factoryProduct(s,runId,division);
  if(!input || original.fingerprint!==input.fingerprint)throw Error("Invalid or stale product. Reopen the draft.");
  const {contents,key}=input;
  if(typeof key!=="string"||!/^[a-f0-9-]{36}$/.test(key))throw Error("Invalid revision key");
  if(!Array.isArray(contents)||contents.length!==original.files.length||
    contents.some(t=>typeof t!=="string"||!t.trim()||t.length>24000||t.includes("\0")))
    throw Error("Invalid files. Use 1 to 24,000 characters in each file.");
  if(original.files.some((f,i)=>f.name.endsWith(".csv")&&contents[i]!==f.content))
    throw Error("Invalid change. The spreadsheet template is read-only.");
  const out=structuredClone(findOutput(s,runId,division).out);
  out.artifacts.buyerFiles=original.files.map(({name},i)=>({name,content:contents[i]}));
  out.quality=inspectOutput(out);
  if(out.quality.buyerBlocked)throw Error("Invalid buyer files. Check instructions, duplicates, tracker format, private data and active markup.");
  const fingerprint=buyerPackage(out).fingerprint;
  if(fingerprint===original.buyerFingerprint)throw Error("Invalid revision. Edit at least one file first.");
  const request="revision:"+key;
  const previous=s.runs.find(r=>r.key===request);
  if(previous){
    if(previous.revisionOf!==runId||previous.scope!==division||buyerPackage(previous.outputs[0]).fingerprint!==fingerprint)
      throw Error("Request key already used for another revision");
    return factoryProduct(s,previous.id,division);
  }
  const slot=nextRunSlot(s.runs);
  const at=Date.now(), id=randomUUID();
  const row={id,key:request,revisionOf:runId,scope:division,topic:out.topic,at,
    status:"local_drafts_only",summary:summarize([out]),outputs:[out]};
  if(slot!==-1)s.runs.splice(slot,1);
  s.runs.unshift(row);
  s.audit.unshift({at,action:"factory_revision_saved",runId:id,revisionOf:runId});
  s.audit=s.audit.slice(0,100);
  return factoryProduct(s,id,division);
}
