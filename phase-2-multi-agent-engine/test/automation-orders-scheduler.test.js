import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import {fresh,execute,addSchedule} from "../server/automation-core.js";
import {setDivision} from "../server/automation-command.js";
import {configureOperations} from "../server/automation-operations.js";
import {configureTaskScheduler,taskSchedulerTick,schedulerReport} from "../server/automation-task-scheduler.js";
import {createAutomationRouter} from "../server/automation-router.js";
import {createAutomationStore} from "../server/automation-store.js";
const DAY=86400000, now=DAY*10, durable=true;
function ready(){const s=fresh();s.paused=false;configureTaskScheduler(s,{enabled:true,confirmLocal:true},{durable,now});return s;}
function failedRun(s,scope,key,at){const r=execute(s,{scope,key},at);r.outputs[0].specialists[0].state="error";return r;}
test("scheduler opt-in, zero cost and durable master pause gates",()=>{
 const s=fresh();assert.equal(schedulerReport(s).enabled,false);
 assert.throws(()=>configureTaskScheduler(s,{enabled:true,confirmLocal:true}),/Invalid/);
 assert.throws(()=>configureTaskScheduler(s,{enabled:true},{durable}),/Invalid/);
 assert.throws(()=>configureTaskScheduler(s,{enabled:true,confirmLocal:true,budgetCents:1},{durable}),/Invalid/);
 configureTaskScheduler(s,{enabled:true,confirmLocal:true},{durable,now});
 addSchedule(s,{scope:"digital",startNow:true},now);
 assert.equal(taskSchedulerTick(s,{durable,now}),null);
 s.paused=false;assert.equal(taskSchedulerTick(s,{durable:false,now}),null);
 setDivision(s,"digital",false);assert.equal(taskSchedulerTick(s,{durable,now}),null);
 setDivision(s,"digital",true);assert.equal(taskSchedulerTick(s,{durable,now}).kind,"schedule");
 const p=schedulerReport(s,{durable,now});assert.equal(p.apiBudgetCents,0);assert.equal(p.externalActions,false);assert.equal(p.dispatches,1);
});
test("round robin coordinates recurring, autonomous and recovery work without duplicating jobs",()=>{
 const s=ready();const r=failedRun(s,"digital","error",now-20);
 addSchedule(s,{scope:"prompts",startNow:true},now);
 configureOperations(s,{enabled:true,confirmLocal:true},{durable,now:now-DAY});
 assert.equal(taskSchedulerTick(s,{durable,now}).kind,"schedule");
 assert.equal(taskSchedulerTick(s,{durable,now}).kind,"operations");
 const third=taskSchedulerTick(s,{durable,now});assert.equal(third.kind,"specialist_retry");assert.equal(third.runId,r.id);
 assert.equal(taskSchedulerTick(s,{durable,now}),null);
 assert.equal(s.runs.find(x=>x.id===r.id).outputs[0].specialistRetryAt,now);
 assert.equal(schedulerReport(s,{durable,now}).dispatches,3);
});
test("recovery balances divisions by dispatch count and never repeats exhausted specialist pass",()=>{
 const s=ready();failedRun(s,"digital","d1",now-40);failedRun(s,"digital","d2",now-30);failedRun(s,"prompts","p1",now-20);
 assert.deepEqual(taskSchedulerTick(s,{durable,now}).divisions,["digital"]);
 assert.deepEqual(taskSchedulerTick(s,{durable,now}).divisions,["prompts"]);
 assert.deepEqual(taskSchedulerTick(s,{durable,now}).divisions,["digital"]);
 s.runs[0].outputs[0].specialists[0].state="error";
 assert.equal(taskSchedulerTick(s,{durable,now}),null);
});
test("daily cap persists across configuration toggles and resets only on a later UTC day",()=>{
 const s=ready();s.taskScheduler.dispatches=24;addSchedule(s,{scope:"digital",startNow:true},now);
 configureTaskScheduler(s,{enabled:false},{durable,now});
 configureTaskScheduler(s,{enabled:true,confirmLocal:true},{durable,now});
 assert.equal(taskSchedulerTick(s,{durable,now}),null);
 assert.equal(taskSchedulerTick(s,{durable,now:now-1}),null);
 assert.equal(taskSchedulerTick(s,{durable,now:now+DAY}).kind,"schedule");
 assert.equal(schedulerReport(s,{durable,now:now+DAY}).dispatches,1);
});
test("failed dispatch rolls back partial changes and backs off",()=>{
 const s=ready();const schedule=addSchedule(s,{scope:"digital",startNow:true},now);schedule.topic="x".repeat(101);
 assert.equal(taskSchedulerTick(s,{durable,now}).state,"retry_backoff");
 assert.equal(s.runs.length,0);assert.equal(schedulerReport(s,{durable,now}).dispatches,1);
 assert.equal(taskSchedulerTick(s,{durable,now:now+1000}),null);
 assert.equal(taskSchedulerTick(s,{durable,now:now+300000}).state,"retry_backoff");
});
test("scheduler HTTP owner gate and legacy memory mode",async t=>{
 const store={...createAutomationStore(),mode:"postgres"};const router=createAutomationRouter({token:"synthetic-only",storeOverride:store,intervalMs:3600000});
 const app=express();app.use(express.json());app.use("/api/automation",router);
 const server=await new Promise(resolve=>{const srv=app.listen(0,"127.0.0.1",()=>resolve(srv));});
 t.after(async()=>{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));await router.close();});
 const url="http://127.0.0.1:"+server.address().port+"/api/automation/scheduler",headers={Authorization:"Bearer synthetic-only","Content-Type":"application/json"};
 assert.equal((await fetch(url)).status,401);
 assert.equal((await fetch(url+"/configure",{method:"POST",headers,body:JSON.stringify({enabled:true})})).status,400);
 const res=await fetch(url+"/configure",{method:"POST",headers,body:JSON.stringify({enabled:true,confirmLocal:true})});
 assert.equal(res.status,200);assert.equal((await res.json()).enabled,true);
 const status=await (await fetch(url,{headers})).json();assert.equal(status.paused,true);assert.equal(status.apiBudgetCents,0);
});

test("scheduler diagnostics distinguish disabled, blocked, idle, ready and cooldown",()=>{
 const s=fresh(),report=(at=now,d=true)=>schedulerReport(s,{durable:d,now:at});
 assert.equal(report().state,"disabled");
 configureTaskScheduler(s,{enabled:true,confirmLocal:true},{durable,now});
 assert.equal(report().state,"blocked");
 assert.ok(report().blockers.includes("Master pause active"));
 s.paused=false;assert.equal(report().state,"idle");
 assert.equal(report(now,false).state,"blocked");
 addSchedule(s,{scope:"digital",startNow:true},now);
 assert.equal(report().state,"ready");assert.deepEqual(report().eligibleKinds,["schedule"]);
 const schedule=s.schedules[0];schedule.topic="x".repeat(101);
 assert.equal(taskSchedulerTick(s,{durable,now}).state,"retry_backoff");
 assert.equal(report().state,"cooldown");assert.deepEqual(report().cooldowns,[{kind:"schedule",until:now+300000}]);
 assert.deepEqual(report().eligibleKinds,[]);
 assert.equal(report(now+300000).state,"ready");
 s.taskScheduler.dispatches=24;assert.equal(report().state,"blocked");
 assert.deepEqual(report().eligibleKinds,[]);
});
