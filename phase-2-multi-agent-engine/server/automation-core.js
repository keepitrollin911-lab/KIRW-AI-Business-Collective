import {streams,runPrototype,runCollective,summarize,capabilities} from "../public/autopilot/engine.mjs";
import {activeDivisions,divisionEnabled} from "./automation-command.js";
import {randomUUID} from "node:crypto";
import {augment} from "./automation-orchestration.js";
import {optimize} from "./automation-growth.js";
import {inspectOutput} from "./automation-quality.js";
import {nextRunSlot} from "./automation-run-retention.js";
import {executeSpecialists,workforceStatus} from "./automation-specialists.js";
export const DAY=86400000;
export const integrations=Object.freeze([
["research","Public source research"],["ai","AI text and reasoning"],["render","Graphics, video, audio and captions"],["youtube","YouTube"],["social","TikTok / Instagram / Facebook"],["pinterest","Pinterest"],["store","Digital storefront"],["affiliate","Affiliate networks"],["course","Course platforms"],["marketplace","Freelance / UGC marketplaces"],["website","SEO / websites"],["music","Music distribution"],["analytics","Verified analytics"],["ads","Paid advertising"],["billing","Subscriptions"]
].map(([id,name])=>Object.freeze({id,name,state:"not_connected",externalActions:false,paid:id==="ads"||id==="billing"})));
export const fresh=()=>({version:1,paused:true,schedules:[],runs:[],audit:[]});
const note=(s,action,now)=>{s.audit.unshift({action,at:now});s.audit=s.audit.slice(0,100);};
function scope(input){if(input!=="all"&&!streams.some(s=>s.id===input))throw Error("Invalid division");return input;}
function topic(input){if(input===undefined)return "";if(typeof input!=="string"||input.length>100)throw Error("Topic must be text up to 100 characters");return input.trim();}
export function addSchedule(s,input,now=Date.now()){
 if(s.schedules.length>=10)throw Error("Maximum 10 schedules");
 const name=scope(input.scope),idea=topic(input.topic);
 if(s.schedules.some(x=>x.scope===name&&x.topic===idea))throw Error("Matching schedule already exists");
 const nextAt=input.startNow===true?now:now+DAY;
 const row={id:randomUUID(),scope:name,topic:idea,nextAt,intervalMs:DAY,enabled:true,lastRunAt:null};
 s.schedules.push(row);note(s,"schedule_created",now);return row;
}
export function toggleSchedule(s,id,enabled,now=Date.now(),previous){
 if(previous!==undefined)checkPlan(s,id,previous);
 if(typeof enabled!=="boolean")throw Error("Invalid schedule state");
 const x=s.schedules.find(x=>x.id===id);if(!x)throw Error("Schedule not found");x.enabled=enabled;if(enabled&&x.nextAt<now)x.nextAt=now+DAY;note(s,enabled?"schedule_enabled":"schedule_disabled",now);return x;
}
export function deleteSchedule(s,id,now=Date.now(),previous){
 if(previous!==undefined)checkPlan(s,id,previous);
 const i=s.schedules.findIndex(x=>x.id===id);if(i<0)throw Error("Schedule not found");s.schedules.splice(i,1);note(s,"schedule_deleted",now);
}
export function pause(s,value,now=Date.now()){
 if(typeof value!=="boolean")throw Error("Invalid pause state");s.paused=value;note(s,value?"paused":"resumed",now);
}
export function execute(s,input,now=Date.now()){
 if(s.paused)throw Error("Master pause is active");
 const name=scope(input.scope),idea=topic(input.topic),key=input.key;
 if(typeof key!=="string"||!/^[a-zA-Z0-9:_-]{1,120}$/.test(key))throw Error("Valid request key required");
 const previous=s.runs.find(x=>x.key===key);if(previous){if(previous.scope!==name||previous.topic!==idea)throw Error("Request key already used for another input");return previous;}
 // Bound storage and CPU. Local deterministic execution has no external side effects.
 if(name!=="all"&&!divisionEnabled(s,name))throw Error("Invalid division: disabled");
 const selected=name==="all"?activeDivisions(s).map(d=>d.id):[name];
 if(!selected.length)throw Error("Invalid division: no enabled divisions");
 const slot=nextRunSlot(s.runs);
 const out=selected.map(id=>runPrototype(id,{topic:idea})).map(augment).map(o=>({...o,quality:inspectOutput(o)})).map(o=>({...o,specialists:executeSpecialists(o,s)}));
 const row={id:randomUUID(),key,scope:name,topic:idea,at:now,status:"local_drafts_only",summary:summarize(out),outputs:out};
 if(slot!==-1)s.runs.splice(slot,1);
 s.runs.unshift(row);note(s,"local_run_completed",now);return row;
}
export function tick(s,now=Date.now()){
 if(s.paused)return null;
 const due=s.schedules.filter(x=>x.enabled&&x.nextAt<=now&&(x.scope==="all"?activeDivisions(s).length>0:divisionEnabled(s,x.scope))).sort((a,b)=>a.nextAt-b.nextAt)[0];
 if(!due)return null;
 const slot=due.nextAt;
 const result=execute(s,{scope:due.scope,topic:due.topic,key:"schedule:"+due.id+":"+slot},now);
 // Catch up once after downtime, then return to the original daily cadence.
 due.lastRunAt=now;due.lastDueAt=slot;
 due.nextAt=slot+(Math.floor((now-slot)/DAY)+1)*DAY;
 return result;
}
export function status(s,persistence){
 return {workforce:workforceStatus(s),paused:s.paused,persistence,externalActionsEnabled:false,subscriptionsEnabled:false,startupBudgetCents:0,dailyAiBudgetCents:0,divisions:streams.map(({id,name})=>({id,name})),capabilities,integrations,observations:s.observations||[],optimization:optimize(s.observations),schedules:s.schedules,runs:s.runs.map(({outputs,...r})=>r),audit:s.audit};
}

// Update a daily plan in place. Editing must not run it or change its next due time.
function checkPlan(s,id,old){
 const row=s.schedules.find(x=>x.id===id);
 if(!row)throw Error("Schedule not found");

 if(!old||old.scope!==row.scope||old.topic!==row.topic||old.enabled!==row.enabled||old.nextAt!==row.nextAt)
   throw Error("Invalid stale schedule. Refresh before editing.");
 return row;
}
export function editSchedule(s,id,input,now=Date.now()){
 const row=checkPlan(s,id,input?.previous);
 if(typeof input.topic!=="string"||!input.topic.trim()||typeof input.scope!=="string")
   throw Error("Invalid schedule topic or division");
 const name=scope(input.scope),idea=topic(input.topic);
 if(name!=="all"&&!divisionEnabled(s,name))throw Error("Invalid division: disabled");
 if(s.schedules.some(x=>x!==row&&x.scope===name&&x.topic===idea))throw Error("Matching schedule already exists");
 row.scope=name;
 row.topic=idea;
 note(s,"schedule_edited",now);
 return row;
}
