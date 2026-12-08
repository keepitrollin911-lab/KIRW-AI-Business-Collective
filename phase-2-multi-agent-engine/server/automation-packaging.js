import {createHash} from "node:crypto";
import {zipFiles} from "../public/gold-rush/zip.mjs";
import {validateBuyerFiles} from "../public/revenue/product-bundle.mjs";
import {inspectOutput} from "./automation-quality.js";
const hash=x=>createHash("sha256").update(x).digest("hex");
const text=(v,max=24000)=>{if(typeof v!=="string"||!v.trim()||v.length>max)throw Error("Invalid package text");return v;};
export function findOutput(s,runId,division){const run=s.runs.find(r=>r.id===runId),out=run?.outputs.find(o=>o.id===division);if(!out)throw Error("Invalid run or division");return {run,out};}
export function buyerPackage(out){
 const format=out.artifacts?.format;if(!["business","prompts"].includes(format))throw Error("Invalid buyer package: this division has no customer product files");
 const files=validateBuyerFiles(format,out.artifacts.buyerFiles).map(f=>({name:f.name,content:f.content}));
 const fingerprint=hash(JSON.stringify({format,files}));return {format,files,fingerprint,bytes:Buffer.byteLength(JSON.stringify(files))};
}
export function sellerPackage(out){
 const a=out.artifacts;
 const files=[
 {name:"START-HERE.txt",content:"KIRW INTERNAL SELLER DRAFT — "+text(out.name,200)+"\nReview independently before publishing. No market validation, final quality approval, or account authorization is implied. Never send this archive to a buyer."},
 {name:"LISTING.md",content:text(a.listing)},
 {name:"SEO.md",content:text(a.seo)},
 {name:"ORGANIC-PLAN.md",content:text(a.organicPlan)},
 {name:"SCRIPT-PLAN.md",content:text(a.scriptPlan)},
 {name:"MUSIC-BRIEF.md",content:text(a.musicBrief)},
 {name:"PROMPT-DRAFT.md",content:text(a.promptDraft)},
 {name:"PUBLISHING-STATUS.json",content:JSON.stringify({division:out.id,channels:out.channels,state:"blocked",reason:"No authorized publication adapter or independently verified final assets"},null,2)}
 ];
 return {files,fingerprint:hash(JSON.stringify(files))};
}
export function readiness(s,runId,division){
 const {out}=findOutput(s,runId,division);const quality=inspectOutput(out);let buyer=null;
 if(["business","prompts"].includes(out.artifacts?.format)){const p=buyerPackage(out),approval=(s.packageApprovals||[]).find(x=>x.runId===runId&&x.division===division&&x.fingerprint===p.fingerprint);buyer={format:p.format,files:p.files.map(f=>({name:f.name,bytes:Buffer.byteLength(f.content)})),fingerprint:p.fingerprint,approved:Boolean(approval)&&!quality.buyerBlocked,reviewedAt:approval?.at??null};}
 return {runId,division,buyer,quality,seller:{files:sellerPackage(out).files.map(f=>f.name)},publication:"blocked",externalActions:false};
}
export function reviewBuyer(s,runId,division,input,now=Date.now()){
 const {out}=findOutput(s,runId,division),p=buyerPackage(out);
 if(input?.fingerprint!==p.fingerprint)throw Error("Invalid or stale package fingerprint");
 if(input.approved!==true&&input.approved!==false)throw Error("Invalid review decision");
 if(input.approved&&inspectOutput(out).buyerBlocked)throw Error("Invalid review: automated buyer checks failed");
 if(input.approved&&!(input.reviewedContents===true&&input.reviewedRights===true&&input.reviewedClaims===true))throw Error("Invalid review: contents, rights and claims must be confirmed");
 s.packageApprovals=(s.packageApprovals||[]).filter(a=>s.runs.some(r=>r.id===a.runId)&&!(a.runId===runId&&a.division===division));
 if(input.approved)s.packageApprovals.push({runId,division,fingerprint:p.fingerprint,at:now});
 s.audit.unshift({action:input.approved?"buyer_package_reviewed":"buyer_package_review_revoked",at:now});s.audit=s.audit.slice(0,100);
 return readiness(s,runId,division);
}
export function exportArchive(s,runId,division,kind){
 const {out}=findOutput(s,runId,division);
 if(kind==="seller")return {name:"KIRW-"+division+"-SELLER-DRAFT.zip",bytes:Buffer.from(zipFiles(sellerPackage(out).files))};
 if(kind!=="buyer")throw Error("Invalid archive type");
 const p=buyerPackage(out);
 if(inspectOutput(out).buyerBlocked)throw Error("Invalid export: automated buyer checks failed");
 if(!(s.packageApprovals||[]).some(a=>a.runId===runId&&a.division===division&&a.fingerprint===p.fingerprint))throw Error("Invalid export: review this exact buyer package first");
 return {name:"KIRW-"+division+"-BUYER.zip",bytes:Buffer.from(zipFiles(p.files))};
}
