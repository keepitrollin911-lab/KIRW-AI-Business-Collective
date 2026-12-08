import {activeDivisions,divisionEnabled} from "./automation-command.js";
const DAY=86400000;
export function opportunities(s,now=Date.now()){
 return activeDivisions(s).map(d=>{
  const observations=(s.observations||[]).filter(o=>o.division===d.id&&Date.parse(o.date)>=now-30*DAY&&Date.parse(o.date)<=now);
  const visits=observations.reduce((n,o)=>n+o.visits,0),orders=observations.reduce((n,o)=>n+o.orders,0),netCents=observations.reduce((n,o)=>n+o.grossCents-o.feeCents-o.refundCents,0);
  const last=s.runs.filter(r=>r.outputs.some(o=>o.id===d.id)).reduce((n,r)=>Math.max(n,r.at),0);
  const ageDays=last?Math.max(0,Math.floor((now-last)/DAY)):30;
  const evidence=visits>=100?"owner_reported_sample":"insufficient_data";
  const score=Math.min(ageDays,30)+(visits>=100&&netCents>0?10:0)+(last?0:5);
  return {id:d.id,name:d.name,score,visits,orders,netCents,evidence,lastRunAt:last||null,nextAction:visits<100?"Collect evidence with a local draft":orders===0?"Test a clearer offer":"Compare one organic variation",externalActions:false};
 }).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
}
export function recoveryQueue(s,now=Date.now()){
 return s.runs.flatMap(r=>r.outputs.filter(o=>o.enrichment&&(o.enrichment.state==="unavailable"||(o.enrichment.state==="pending"&&o.enrichment.attempts>0)||(o.enrichment.state==="running"&&o.enrichment.until<=now))).map(o=>({runId:r.id,division:o.id,state:o.enrichment.state,attempts:o.enrichment.attempts,enabled:divisionEnabled(s,o.id),retryEligible:divisionEnabled(s,o.id)&&o.enrichment.state==="unavailable"&&(o.enrichment.manualRetries||0)<1,retryAt:o.enrichment.retryAt||null}))).slice(0,300);
}
export function retryEnrichment(s,runId,division,now=Date.now()){
 const output=s.runs.find(r=>r.id===runId)?.outputs.find(o=>o.id===division);
 if(!divisionEnabled(s,division)||output?.enrichment?.state!=="unavailable")throw Error("Invalid recovery: disabled or not exhausted");
 if((output.enrichment.manualRetries||0)>=1)throw Error("Invalid recovery: manual retry limit reached");
 output.enrichment={state:"pending",attempts:0,manualRetries:1,retryAt:now};
 s.audit.unshift({action:"enrichment_retry_authorized",at:now});s.audit=s.audit.slice(0,100);
 return {ok:true};
}
export function intelligenceReport(s,now=Date.now()){
 const ranked=opportunities(s,now);
 return {opportunities:ranked,recommended:ranked[0]||null,recovery:recoveryQueue(s,now),method:"bounded rules using retained run age and owner-reported observations; not a profit forecast",externalActions:false};
}
