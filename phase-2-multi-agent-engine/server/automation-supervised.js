import {fresh,pause,execute} from "./automation-core.js";
import {factoryCatalog,factoryProduct,reviewFactory,factoryArchive,factoryListing} from "./automation-factory.js";
import {listingStatus} from "./automation-storefront.js";
import {makeBackup,restoreEmptyState} from "./automation-backup.js";
import {crc32} from "../public/gold-rush/zip.mjs";
function zipEntries(bytes){
 const entries=[];let offset=0;
 while(offset+30<=bytes.length&&bytes.readUInt32LE(offset)===0x04034b50){
 const n=bytes.readUInt16LE(offset+26),extra=bytes.readUInt16LE(offset+28),size=bytes.readUInt32LE(offset+18),start=offset+30+n+extra,end=start+size;
 if(end>bytes.length)throw Error("Invalid rehearsal archive");
 const name=bytes.subarray(offset+30,offset+30+n).toString(),data=bytes.subarray(start,end);
 if(crc32(data)!==bytes.readUInt32LE(offset+14))throw Error("Invalid rehearsal checksum");
 entries.push({name,content:data.toString()});offset=end;
 }
 if(!entries.length||offset+4>bytes.length||bytes.readUInt32LE(offset)!==0x02014b50)throw Error("Invalid rehearsal ZIP");
 return entries;
}
export function supervisedReport(s,c={}){
 const products=factoryCatalog(s).products,listings=listingStatus(s),storage=c.storage||{};
 return {mode:"supervised_only",costCents:0,spendingEnabled:false,externalPublishing:false,liveCheckoutVerified:false,verifiedRevenue:null,paused:s.paused,products:products.map(p=>({runId:p.runId,division:p.division,title:p.title,approved:p.approved===true,qualityFailures:p.qualityFailures??null})),listings:listings.map(l=>({id:l.id,title:l.title,state:l.state,packageCurrent:l.packageCurrent,publicationVerified:false})),gates:[
 {id:"owner",state:"authorized_request",note:"Owner-authenticated endpoint; not an independent account audit."},
 {id:"storage",state:c.durable?"transaction_available":"blocked",note:c.durable?"Database transaction succeeded; permanent retention not established.":"Connect private durable storage."},
 {id:"backup",state:"manual_verification_required",note:"Protect a downloaded backup and verify separate restore."},
 {id:"expiry",state:storage.expirationStatus||"unknown",note:"Confirm migration before database expiry."},
 {id:"product",state:products.some(p=>p.approved&&p.qualityFailures===0)?"reviewed_retained_candidate":"review_required",note:"Review exact contents, cover, claims and rights."},
 {id:"store",state:listings.some(l=>l.state==="owner_reported_listed"&&l.packageCurrent)?"owner_reported_only":"manual_upload_required",note:"Verify actual storefront listing and payment account."},
 {id:"delivery",state:"manual_verification_required",note:"Verify customer download; never fabricate transactions."},
 {id:"orders",state:c.ingestionEnabled?"configured_unverified":"blocked",note:"Verify authentic provider notification and reconciliation."},
 {id:"market",state:c.researchEnabled?"opt_in_required":"disabled",note:"Public discussion evidence is not buying intent."},
 {id:"publishing",state:"locked",note:"No authorized automatic publishing adapter."}
 ]};
}
export function rehearseLaunch(input){
 if(input?.confirmSimulation!==true)throw Error("Invalid rehearsal consent");
 // Separate ephemeral state, fixed synthetic topic, no production approvals or network.
 const s=fresh(),checks=[];const check=(id,ok)=>{checks.push({id,passed:!!ok});if(!ok)throw Error("Invalid rehearsal check: "+id)};
 pause(s,false);const run=execute(s,{scope:"digital",topic:"Synthetic garden planning rehearsal",key:"phase9-rehearsal"});
 const p=factoryProduct(s,run.id,"digital");check("quality",p.quality.failures===0);let blocked=false;try{factoryArchive(s,run.id,"digital","buyer")}catch{blocked=true}check("review_gate",blocked);
 reviewFactory(s,run.id,"digital",{fingerprint:p.fingerprint,approved:true,reviewedCover:true,reviewedContents:true,reviewedRights:true,reviewedClaims:true});
 const buyer=zipEntries(factoryArchive(s,run.id,"digital","buyer").bytes);check("buyer_zip",JSON.stringify(buyer)===JSON.stringify(p.files));
 const seller=zipEntries(factoryArchive(s,run.id,"digital","seller").bytes);check("seller_zip",seller.some(f=>f.name==="COVER.svg"&&f.content===p.cover)&&seller.some(f=>f.name==="LISTING.txt"));
 const listing=factoryListing(s,run.id,"digital",{fingerprint:p.fingerprint,priceCents:p.suggestedPriceCents});check("manual_handoff_only",listing.state==="handoff_ready"&&listing.productUrl===null);
 const dest=fresh();restoreEmptyState(dest,makeBackup(s));check("isolated_restore_paused",dest.paused&&dest.runs.length===1);check("restored_package",factoryProduct(dest,run.id,"digital").fingerprint===p.fingerprint);
 reviewFactory(s,run.id,"digital",{fingerprint:p.fingerprint,approved:false});blocked=false;try{factoryArchive(s,run.id,"digital","buyer")}catch{blocked=true}check("revocation",blocked);
 return {mode:"synthetic_rehearsal",checks,passed:checks.every(x=>x.passed),productionStateChanged:false,externalActions:false,liveSalesVerified:false,costCents:0};
}
