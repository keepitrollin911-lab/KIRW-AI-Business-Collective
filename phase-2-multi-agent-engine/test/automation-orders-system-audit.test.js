import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {randomUUID} from "node:crypto";
import pg from "pg";
import {createAutomationStore} from "../server/automation-store.js";
import {fresh,pause,execute,addSchedule} from "../server/automation-core.js";
import {configureTaskScheduler,taskSchedulerTick} from "../server/automation-task-scheduler.js";
import {specialists,workforceStatus} from "../server/automation-specialists.js";
import {nodes} from "../public/matrix-view.mjs";
import {setDivision} from "../server/automation-command.js";
const ids=nodes.map(n=>n.id);
const root=new URL("../server/index.js",import.meta.url);
async function start(t,token){
 const child=spawn(process.execPath,[root.pathname],{env:{PATH:process.env.PATH,HOME:process.env.HOME,PORT:"0",NODE_ENV:"production",KIRW_OWNER_TOKEN:token},stdio:["ignore","pipe","pipe"]});
 t.after(async()=>{if(child.exitCode===null){child.kill();await once(child,"exit")}});
 let data="";
 const port=await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error("Server startup timeout")),15000);
  child.once("error",e=>{clearTimeout(timer);reject(e)});
  child.once("exit",code=>{clearTimeout(timer);reject(Error("Server exited "+code))});
  child.stdout.on("data",b=>{data+=b;const m=data.match(/running on port (\d+)/);if(m){clearTimeout(timer);resolve(m[1])}});
 });
 return async(path,{method="GET",body,auth=true}={})=>{
  const response=await fetch("http://127.0.0.1:"+port+path,{method,headers:{"Content-Type":"application/json",...(auth&&token?{Authorization:"Bearer "+token}:{})},body:body===undefined?undefined:JSON.stringify(body)});
  const type=response.headers.get("content-type")||"";
  return {code:response.status,body:type.includes("json")?await response.json():await response.text()};
 };
}
test("isolated real HTTP server: all six legacy profiles, fifteen divisions and 24 specialists; Master GO, pause, retry and dashboard routes",async t=>{
 const req=await start(t,"synthetic-audit-token");
 for(const route of ["/","/legacy-dashboard.html","/matrix.mjs","/matrix.css","/commander.html","/content","/automation/","/gold-rush","/health"])assert.equal((await req(route,{auth:false})).code,200,route);
 assert.equal((await req("/api/automation/status",{auth:false})).code,401);
 assert.equal((await req("/api/jobs",{auth:false})).code,401);
 const initial=await req("/api/automation/status");assert.equal(initial.code,200);assert.equal(initial.body.workforce.totalRoles,30);
 assert.equal(initial.body.paused,true);assert.equal(initial.body.externalActionsEnabled,false);assert.equal(initial.body.dailyAiBudgetCents,0);
 const agents=(await req("/api/agents")).body;assert.equal(agents.length,6);
 const job=await req("/api/run",{method:"POST",body:{goal:"Synthetic business audit"}});assert.equal(job.code,202);
 let record;for(let i=0;i<20;i++){record=(await req("/api/jobs/"+job.body.id)).body;if(record.status!=="running")break;await new Promise(r=>setTimeout(r,50));}
 assert.equal(record.status,"awaiting_approval");assert.deepEqual(record.steps.map(x=>x.agentId),agents.map(x=>x.id));assert.equal(new Set(record.steps.map(x=>x.output)).size,6);assert.ok(record.steps.every(x=>x.mode==="local-template"&&x.provider===null));
 const review=await req("/api/jobs/"+job.body.id+"/approve",{method:"POST",body:{approved:true}});assert.equal(review.code,200);
 const run=(body)=>req("/api/automation/master-go",{method:"POST",body});
 assert.equal((await run({key:"audit"})).code,400);
 assert.equal((await run({key:"audit",topic:"x".repeat(101),confirmLocal:true})).code,400);
 assert.equal((await req("/api/automation/status")).body.paused,true);
 const go=await run({key:"audit",confirmLocal:true});assert.equal(go.code,200);
 const all=(await req("/api/automation/runs/"+go.body.id)).body;
 assert.deepEqual(all.outputs.map(x=>x.id).sort(),ids.slice().sort());
 const tasks=all.outputs.flatMap(o=>o.specialists);
 assert.equal(new Set(tasks.map(x=>x.id)).size,24);assert.ok(tasks.every(x=>x.state!=="error"&&x.costCents===0&&x.externalActions===0));assert.equal(all.summary.externalActions,0);
 assert.equal((await req("/api/automation/pause",{method:"POST",body:{paused:true}})).code,200);
 assert.equal((await run({key:"audit",confirmLocal:true})).body.id,go.body.id);
 assert.equal((await req("/api/automation/status")).body.paused,true);
 assert.equal((await run({key:"audit",topic:"changed",confirmLocal:true})).code,400);
 assert.equal((await req("/api/automation/divisions/digital",{method:"PATCH",body:{enabled:false}})).code,200);
 assert.equal((await req("/api/automation/scheduler/configure",{method:"POST",body:{enabled:true,confirmLocal:true}})).code,400);
 const next=await run({key:"audit-2",confirmLocal:true});assert.equal(next.code,200);
 const partial=(await req("/api/automation/runs/"+next.body.id)).body;assert.equal(partial.outputs.length,14);assert.ok(!partial.outputs.some(x=>x.id==="digital"));
});
test("hosted server without owner token fails closed",async t=>{
 const req=await start(t,"");
 assert.equal((await req("/api/jobs")).code,503);assert.equal((await req("/api/content/jobs")).code,503);assert.equal((await req("/api/automation/status")).code,503);
 assert.equal((await req("/health")).code,200);
});
test("historical workforce counters use retained results, not newly calculated roles",()=>{
 const s=fresh();pause(s,false);const run=execute(s,{scope:"digital",key:"history"});
 const old=run.outputs[0].specialists.slice(0,2);run.outputs[0].specialists=old;
 assert.equal(workforceStatus(s).latest.tasks,2);assert.equal(workforceStatus(s).totalRoles,30);
});
const db=process.env.KIRW_ORDERS_TEST_DATABASE_URL;
test("disposable PostgreSQL: scheduler and workforce survive store restart, transaction rollback, concurrent dispatch", {skip:!db},async()=>{
 const u=new URL(db);assert.ok(["localhost","127.0.0.1"].includes(u.hostname)&&u.pathname==="/kirw_orders_test"&&u.username==="kirw_test"&&!u.search);
 const schema="audit_"+randomUUID().replaceAll("-",""),admin=new pg.Client({connectionString:db});
 await admin.connect();let a,b;
 try{
  await admin.query('CREATE SCHEMA "'+schema+'"');u.searchParams.set("options","-c search_path="+schema);
  a=createAutomationStore({connectionString:u.toString()});const now=Date.parse("2026-12-08T12:00:00Z");
  await a.transact(s=>{pause(s,false,now);setDivision(s,"digital",false,now);addSchedule(s,{scope:"prompts",startNow:true},now);configureTaskScheduler(s,{enabled:true,confirmLocal:true},{durable:true,now})});
  await a.close();a=null;b=createAutomationStore({connectionString:u.toString()});a=createAutomationStore({connectionString:u.toString()});
  const results=await Promise.all([a.transact(s=>taskSchedulerTick(s,{durable:true,now})),b.transact(s=>taskSchedulerTick(s,{durable:true,now}))]);
  assert.equal(results.filter(Boolean).length,1);
  await assert.rejects(a.transact(s=>{s.runs=[];throw Error("synthetic rollback")}),/synthetic rollback/);
  await b.transact(s=>{assert.equal(s.runs.length,1);assert.equal(s.taskScheduler.dispatches,1);assert.equal(s.runs[0].outputs[0].id,"prompts");assert.ok(s.disabledDivisions.includes("digital"));assert.equal(workforceStatus(s).latest.tasks,s.runs[0].outputs[0].specialists.length)});
 }finally{if(a)await a.close();if(b)await b.close();await admin.query('DROP SCHEMA IF EXISTS "'+schema+'" CASCADE');await admin.end()}
});
