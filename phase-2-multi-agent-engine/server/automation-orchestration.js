import {preferredProvider} from "./automation-workforce.js";
import {executeSpecialists} from "./automation-specialists.js";
import {divisionEnabled} from "./automation-command.js";
import {publicResearch,localIntelligence} from "./automation-adapters.js";
import {mediaPlan} from "./automation-production.js";
import {publishManifest} from "./automation-growth.js";
import {randomUUID} from "node:crypto";
export function augment(run){return {...run,production:mediaPlan(run),publication:publishManifest(run),enrichment:{state:"pending",attempts:0}};}
// Lease protects against duplicate work between workers; no external writes occur.
export function claimEnrichment(s,now=Date.now()){
 if(s.paused)return null;
 for(const run of [...s.runs].reverse())for(const output of run.outputs){
  const e=output.enrichment;if(!e||!divisionEnabled(s,output.id))continue;
  if(e.state==="complete"||e.state==="unavailable"||(e.state==="running"&&e.until>now)||(e.retryAt&&e.retryAt>now))continue;
  if(e.attempts>=2){e.state="unavailable";continue;}
  const lease=randomUUID();output.enrichment={state:"running",attempts:e.attempts+1,manualRetries:e.manualRetries||0,until:now+60000,lease};
  return {runId:run.id,division:output.id,topic:output.topic,lease,preferredProvider:preferredProvider(s)};
 }
 return null;
}
export function finishEnrichment(s,claim,result,now=Date.now()){
 const output=s.runs.find(r=>r.id===claim.runId)?.outputs.find(o=>o.id===claim.division);
 if(!output||output.enrichment?.lease!==claim.lease)return false;
 const attempts=output.enrichment.attempts;
 if(result.error){output.enrichment={state:attempts>=2?"unavailable":"pending",attempts,manualRetries:output.enrichment.manualRetries||0,retryAt:now+60000,note:"Enrichment unavailable; existing draft retained."};}
 else output.enrichment={state:"complete",attempts,manualRetries:output.enrichment.manualRetries||0,research:result.research,intelligence:result.intelligence,note:"Evidence and AI drafts are not verified market demand or publication approval."};
 if(!result.error)output.specialists=executeSpecialists(output,s);
 return true;
}
export async function enrich(claim,config){
 const research=await publicResearch(claim.topic,{enabled:config.researchEnabled});
 const intelligence=await localIntelligence(claim.topic,research,{ollama:config.ollamaModel,compatible:config.compatibleModel,preferred:claim.preferredProvider});
 if(research.status==="unavailable"&&intelligence.mode==="template-fallback")return {error:true};
 return {research,intelligence};
}
