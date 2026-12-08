import {tick} from "./automation-core.js";
import {operationsTick} from "./automation-operations.js";
import {opportunities} from "./automation-intelligence.js";
import {activeDivisions,divisionEnabled} from "./automation-command.js";
import {retrySpecialists} from "./automation-workforce.js";

const DAY=86400000, LIMIT=24, COOLDOWN=300000;
const kinds=["schedule","operations","specialist_retry"];
const defaults=()=>({enabled:false,day:null,dispatches:0,cursor:0,divisionLoads:{},cooldown:{},history:[]});
const read=s=>s.taskScheduler||defaults();
const day=now=>Math.floor(now/DAY);
function daily(s,now){
 const p=read(s);
 if(p.day===null||day(now)>p.day)return {...p,day:day(now),dispatches:0,divisionLoads:{}};
 return p;
}
function audit(s,action,now){s.audit.unshift({action,at:now});s.audit=s.audit.slice(0,100);}
export function configureTaskScheduler(s,input,{durable=false,now=Date.now()}={}){
 if(typeof input?.enabled!=="boolean"||Object.keys(input).some(k=>!["enabled","confirmLocal"].includes(k)))throw Error("Invalid scheduler settings");
 if(input.enabled&&(!durable||input.confirmLocal!==true||!activeDivisions(s).length))throw Error("Invalid scheduler: durable storage and explicit local-only confirmation required");
 s.taskScheduler={...daily(s,now),enabled:input.enabled};
 audit(s,input.enabled?"task_scheduler_enabled":"task_scheduler_disabled",now);
 return schedulerReport(s,{durable,now});
}
function candidates(s,p,now){
 const due=s.schedules.filter(x=>x.enabled&&x.nextAt<=now&&(x.scope==="all"?activeDivisions(s).length>0:divisionEnabled(s,x.scope))).sort((a,b)=>a.nextAt-b.nextAt);
 const retries=s.runs.flatMap(r=>r.outputs.filter(o=>divisionEnabled(s,o.id)&&o.specialistRetryAt===undefined&&(o.specialists||[]).some(t=>t.state==="error")).map(o=>({runId:r.id,division:o.id,at:r.at})))
  .sort((a,b)=>(p.divisionLoads[a.division]||0)-(p.divisionLoads[b.division]||0)||a.at-b.at||a.division.localeCompare(b.division)||a.runId.localeCompare(b.runId));
 const op=s.operations;
 const operation=op?.enabled&&op.nextAt!==null&&op.nextAt<=now?opportunities(s,now)[0]:null;
 return {due,retries,operation};
}
export function schedulerReport(s,{durable=false,now=Date.now()}={}){
 const p=daily(s,now),q=candidates(s,p,now),enabledDivisions=activeDivisions(s).length;
 const queued={scheduled:q.due.length,operations:Number(Boolean(q.operation)),specialistRetries:q.retries.length};
 const counts=[queued.scheduled,queued.operations,queued.specialistRetries];
 const cooldowns=kinds.filter(kind=>(p.cooldown[kind]||0)>now).map(kind=>({kind,until:p.cooldown[kind]}));
 const eligible=kinds.filter((kind,i)=>counts[i]>0&&(p.cooldown[kind]||0)<=now);
 const blockers=[...(!durable?["Durable storage required"]:[]),...(!enabledDivisions?["No enabled divisions"]:[]),...(s.paused?["Master pause active"]:[]),...(p.dispatches>=LIMIT?["Daily dispatch limit reached"]:[])];
 const state=!p.enabled?"disabled":blockers.length?"blocked":eligible.length?"ready":counts.some(Boolean)?"cooldown":"idle";
 return {enabled:p.enabled,durable,paused:s.paused,ready:durable&&enabledDivisions>0,dispatches:p.dispatches,dailyLimit:LIMIT,remaining:Math.max(0,LIMIT-p.dispatches),day:p.day,queued,divisionLoads:p.divisionLoads,history:p.history,spendingEnabled:false,apiBudgetCents:0,externalActions:false,mode:"local_only",blockers,state,enabledDivisions,eligibleKinds:state==="ready"?eligible:[],cooldowns,observedAt:now};
}
// Executes at most one synchronous local job inside the existing serialized store transaction.
// No model calls, purchases, uploads, or publication. Existing manual paths are unchanged.
export function taskSchedulerTick(s,{durable=false,now=Date.now()}={}){
 if(!read(s).enabled||!durable||s.paused)return null;
 const p=daily(s,now);
 if(p.dispatches>=LIMIT)return null;
 const q=candidates(s,p,now),available={schedule:q.due.length>0,operations:Boolean(q.operation),specialist_retry:q.retries.length>0};
 const idx=Array.from({length:kinds.length},(_,i)=>(p.cursor+i)%kinds.length).find(i=>available[kinds[i]]&&(p.cooldown[kinds[i]]||0)<=now);
 if(idx===undefined)return null;
 const kind=kinds[idx],copy=structuredClone(s);
 let result=null,divisions=[],failed=false;
 try{
  if(kind==="schedule"){const run=tick(copy,now);if(run){divisions=run.outputs.map(o=>o.id);result={runId:run.id};}}
  if(kind==="operations"){const run=operationsTick(copy,{durable,now});if(run){divisions=[run.division];result={runId:run.id};}}
  if(kind==="specialist_retry"){const next=q.retries[0];divisions=[next.division];const retry=retrySpecialists(copy,next.runId,next.division,now);result={runId:next.runId,remainingErrors:retry.remainingErrors};}
 }catch{failed=true;}
 if(!result&&!failed)return null;
 if(!failed)Object.assign(s,copy);
 const loads={...p.divisionLoads};for(const id of divisions)loads[id]=(loads[id]||0)+1;
 const row={kind,at:now,divisions,state:failed?"retry_backoff":result.remainingErrors?"review_required":"completed",runId:result?.runId||null};
 s.taskScheduler={...p,dispatches:p.dispatches+1,cursor:(idx+1)%kinds.length,divisionLoads:loads,cooldown:{...p.cooldown,[kind]:failed?now+COOLDOWN:0},history:[row,...p.history].slice(0,50)};
 audit(s,failed?"task_scheduler_backoff":"task_scheduler_dispatch",now);
 return row;
}
