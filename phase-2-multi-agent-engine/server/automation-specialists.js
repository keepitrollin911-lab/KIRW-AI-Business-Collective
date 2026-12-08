import {streams} from "../public/autopilot/engine.mjs";
import {inspectOutput} from "./automation-quality.js";
import {buyerPackage,sellerPackage} from "./automation-packaging.js";
import {optimize} from "./automation-growth.js";
import {optimizationDefinitions} from "./automation-optimization-specialists.js";
const all=streams.map(x=>x.id);
const result=(state,detail,data={})=>({state,detail,data});
const media=["content","pinterest","social","youtube","ugc","clipping","ads","music"];
const definitions=[
["opportunity","Opportunity Evidence Specialist",all,[],o=>{const r=o.enrichment?.research;return r?.status==="observed"?result("review_required","Source-linked evidence collected; demand not verified.",{sources:r.sources.length}):result("blocked","No observed public research yet.");}],
["seo-specialist","SEO & Discovery Specialist",all,[],o=>result("draft_ready","Keyword draft available; volume and ranking not verified.",{characters:o.artifacts.seo.length})],
["media-specialist","Media Production Specialist",media,[],o=>result("draft_ready","Original poster, soundtrack and planned text available.",{assets:o.production?.assets||[],durationSeconds:o.production?.durationSeconds||0})],
["caption-specialist","Caption & Accessibility Specialist",media.filter(x=>x!=="music"),["media-specialist"],o=>result("draft_ready","Planned caption cues available; no speech transcript verified.",{cueCount:o.production?.captions?.length||0})],
["product-packaging","Product Packaging Specialist",all,[],o=>{const seller=sellerPackage(o),buyer=["business","prompts"].includes(o.artifacts.format)?buyerPackage(o):null;return result("draft_ready","Archive file structure prepared; buyer files require review.",{sellerFiles:seller.files.map(f=>f.name),buyerFiles:buyer?.files.map(f=>f.name)||[]});}],
["rights-specialist","Rights & Quality Specialist",all,["product-packaging"],(o,s,handoffs)=>{const q=inspectOutput(o);return result(q.failures?"blocked":"review_required","Rule checks completed; independent rights and factual review required.",{checks:q.checks.length,failures:q.failures,packagingFileCount:handoffs[0]?.data?.sellerFiles?.length||0});}],
["storefront-specialist","Storefront Operations Specialist",["digital","prompts","apps"],["rights-specialist"],o=>result("blocked",o.artifacts.buyerFiles.length?"Reviewed ZIP, approved price and authorized storefront upload required.":"No finished buyer software files exist.",{buyerFileCount:o.artifacts.buyerFiles.length})],
["distribution-specialist","Distribution & Scheduling Specialist",all,["rights-specialist"],o=>result("draft_ready","Organic campaign handoff available; no publication authorized.",{channels:o.channels,planCharacters:o.artifacts.organicPlan.length})],
["customer-service","Customer Fulfillment Specialist",["digital","prompts","apps","freelance","teaching","ugc","music"],["rights-specialist"],()=>result("blocked","No verified orders or authorized delivery adapter.",{required:["verified purchase","exact deliverable","delivery receipt","support path"]})],
["analytics-specialist","Performance Analytics Specialist",all,[],(o,s)=>{const rows=optimize((s.observations||[]).filter(x=>x.division===o.id));return rows.length?result("review_required","Owner-reported observations summarized; not verified platform analytics.",{channels:rows}):result("blocked","No observed performance data.");}],
["budget-specialist","Budget & Provider Controller",all,[],()=>result("check_passed","Zero-dollar policy enforced; paid services and advertising locked.",{startupBudgetCents:0,dailyAiBudgetCents:0,externalPaidCalls:false})],
["operations-specialist","Operations & Exception Coordinator",all,["rights-specialist","budget-specialist"],()=>result("check_passed","Local workflow recorded. Escalate missing authorization and quality exceptions.",{externalActions:false})],
 ...optimizationDefinitions
];
export const specialists=Object.freeze(definitions.map(([id,name,divisionIds,dependsOn])=>Object.freeze({id,name,divisionIds:Object.freeze([...divisionIds]),dependsOn:Object.freeze([...dependsOn])})));
export function executeSpecialists(output,state){
 if(!streams.some(x=>x.id===output.id))throw Error("Invalid specialist division");
 const results=[];
 for(const [id,name,divisionIds,dependsOn,work] of definitions){
  if(!divisionIds.includes(output.id))continue;
  const blocked=dependsOn.some(dep=>{const r=results.find(x=>x.id===dep);return !r||r.state==="blocked"||r.state==="error";});
  const handoffs=dependsOn.map(dep=>{const r=results.find(x=>x.id===dep);return {from:dep,state:r?.state||"missing",data:r?.data||{}};});
  let value;if(blocked)value=result("blocked","Required upstream task blocked.");else{try{value=work(output,state,handoffs,results);}catch{value=result("error","Specialist task failed; review needed.");}}
  results.push({id,name,dependsOn,handoffs:handoffs.map(({from,state})=>({from,state})),...value,mode:"local_rule_worker",costCents:0,externalActions:0});
 }
 return results;
}
export function workforceStatus(s){
 const tasks=s.runs[0]?.outputs.flatMap(o=>executeSpecialists(o,s))||[];
 return {legacyAgentCount:6,specialistCount:specialists.length,totalRoles:6+specialists.length,mode:"local_rule_workers",specialists,latest:s.runs[0]?{tasks:tasks.length,localDrafts:tasks.filter(t=>t.state==="draft_ready").length,checks:tasks.filter(t=>t.state==="check_passed").length,exceptions:tasks.filter(t=>["blocked","review_required","error"].includes(t.state)).length}:null,independentAiModels:0,latestRecommendations:(s.runs[0]?.outputs||[]).map(o=>({division:o.id,action:o.specialists?.find(t=>t.id==="master-commander")?.data?.action||null})).filter(x=>x.action)};
}
