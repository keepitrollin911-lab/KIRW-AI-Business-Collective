import {streams} from "../public/autopilot/engine.mjs";
import {divisionEnabled} from "./automation-command.js";
import {executeSpecialists,specialists} from "./automation-specialists.js";
const providers=["ollama","local-compatible"];
export function providerPerformance(s){
 const counts=Object.fromEntries(providers.map(id=>[id,{id,successes:0,failures:0}]));
 for(const run of s.runs)for(const o of run.outputs){
  const i=o.enrichment?.intelligence;
  if(providers.includes(i?.provider))counts[i.provider].successes++;
  for(const id of new Set(i?.failures||[]))if(providers.includes(id))counts[id].failures++;
 }
 return Object.values(counts);
}
export function preferredProvider(s){
 const [a,b]=providerPerformance(s);
 return b.successes-b.failures>a.successes-a.failures?"local-compatible":"ollama";
}
export function workforceCoordination(s){
 const rows=s.runs.flatMap(r=>r.outputs.map(o=>({runId:r.id,division:o.id,at:r.at,output:o})));
 const metrics=specialists.map(w=>{
  const tasks=rows.flatMap(r=>(r.output.specialists||[]).filter(t=>t.id===w.id));
  return {id:w.id,name:w.name,tasks:tasks.length,drafts:tasks.filter(t=>t.state==="draft_ready").length,checks:tasks.filter(t=>t.state==="check_passed").length,exceptions:tasks.filter(t=>["blocked","review_required","error"].includes(t.state)).length};
 });
 const divisions=streams.map(d=>{
  const history=rows.filter(r=>r.division===d.id);
  const latest=history[0];
  return {id:d.id,name:d.name,manager:"Local division coordinator",enabled:divisionEnabled(s,d.id),runs:history.length,latestRunId:latest?.runId||null,reviewRequired:latest?(latest.output.specialists||[]).filter(t=>["blocked","review_required","error"].includes(t.state)).length:0};
 });
 const knowledge=rows.slice(0,60).map(r=>({runId:r.runId,division:r.division,at:r.at,researchState:r.output.enrichment?.research?.status||"not_observed",provider:r.output.enrichment?.intelligence?.provider||null,qualityFailures:r.output.quality?.failures??null,taskStates:(r.output.specialists||[]).map(t=>({id:t.id,state:t.state}))}));
 const recovery=rows.filter(r=>(r.output.specialists||[]).some(t=>t.state==="error")).slice(0,60).map(r=>({runId:r.runId,division:r.division,retryEligible:!s.paused&&divisionEnabled(s,r.division)&&r.output.specialistRetryAt===undefined}));
 return {metrics,divisions,knowledge,recovery,providers:providerPerformance(s),preferredProvider:preferredProvider(s),externalActions:false,mode:"local_rule_coordination",history:"retained runs only"};
}
export function retrySpecialists(s,runId,division,now=Date.now()){
 const o=s.runs.find(r=>r.id===runId)?.outputs.find(o=>o.id===division);
 if(s.paused||!divisionEnabled(s,division)||!o||o.specialistRetryAt!==undefined||!(o.specialists||[]).some(t=>t.state==="error"))throw Error("Invalid specialist retry: eligible error, enabled division and resumed master required");
 o.specialists=executeSpecialists(o,s);o.specialistRetryAt=now;
 s.audit.unshift({action:"specialist_retry_authorized",at:now});s.audit=s.audit.slice(0,100);
 return {ok:true,remainingErrors:o.specialists.filter(t=>t.state==="error").length};
}
