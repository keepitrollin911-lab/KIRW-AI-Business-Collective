import {execute} from "./automation-core.js";
import {opportunities,recoveryQueue} from "./automation-intelligence.js";
import {activeDivisions} from "./automation-command.js";
const DAY=86400000;
const state=s=>s.operations??{enabled:false,nextAt:null,lastRunAt:null,lastRunId:null,lastDivision:null,cycles:0};
export function configureOperations(s,input,{durable=false,now=Date.now()}={}){
 if(typeof input?.enabled!=="boolean")throw Error("Invalid operations setting");
 if(input.enabled&&(!durable||input.confirmLocal!==true||!activeDivisions(s).length))throw Error("Invalid operations: durable storage, enabled divisions and local-only confirmation required");
 const old=state(s);
 s.operations={...old,enabled:input.enabled,nextAt:input.enabled?(old.enabled&&old.nextAt!==null?old.nextAt:now+DAY):null};
 s.audit.unshift({action:input.enabled?"operations_enabled":"operations_disabled",at:now});s.audit=s.audit.slice(0,100);
 return s.operations;
}
// Called inside the existing serialized store transaction. No external writes or catch-up bursts.
export function operationsTick(s,{durable=false,now=Date.now()}={}){
 const op=state(s);
 if(!durable||s.paused||!op.enabled||op.nextAt===null||op.nextAt>now)return null;
 const next=opportunities(s,now)[0];
 if(!next)return null;
 const key="operations:"+op.nextAt;
 const run=execute(s,{scope:next.id,key},now);
 s.operations={...op,nextAt:now+DAY,lastRunAt:now,lastRunId:run.id,lastDivision:next.id,cycles:op.cycles+1};
 return {id:run.id,division:next.id};
}
export function operationsReport(s,{durable=false,now=Date.now()}={}){
 const op=state(s),next=opportunities(s,now)[0]||null;
 const latest=s.runs.find(r=>r.id===op.lastRunId);
 const tasks=latest?.outputs.flatMap(o=>(o.specialists||[]).map(t=>({division:o.id,role:t.name,state:t.state})))||[];
 const exceptions=recoveryQueue(s,now).map(r=>({kind:"enrichment",division:r.division,state:r.state,runId:r.runId}));
 return { ...op,durable,ready:durable&&activeDivisions(s).length>0,paused:s.paused,
 nextOpportunity:next?{id:next.id,name:next.name,evidence:next.evidence}:null,tasks,
 exceptions:[...exceptions,...tasks.filter(t=>["blocked","review_required","error"].includes(t.state)).map(t=>({kind:"specialist",...t}))].slice(0,100),
 externalActions:false,spendingEnabled:false,mode:"local_drafts_only",cadence:"at_most_one_automatic_cycle_per_24_hours",
 blockers:[...(!durable?["Durable storage required"]:[]),...(s.paused?["Master pause active"]:[]),...(!next?["No enabled division"]:[]),"External publishing and paid actions locked"]};
}
