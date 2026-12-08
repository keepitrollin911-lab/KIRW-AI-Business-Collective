import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import {fresh,execute,addSchedule,tick} from "../server/automation-core.js";
import {claimEnrichment} from "../server/automation-orchestration.js";
import {integrationCommand,setDivision} from "../server/automation-command.js";
import {createAutomationRouter} from "../server/automation-router.js";

test("command registry reports configuration only, never external readiness",()=>{
 const s=fresh(),r=integrationCommand(s,{owner:true,payhip:true,youtube:true});
 assert.equal(r.divisions.length,15);assert.equal(r.master.enabledCount,15);
 assert.equal(r.master.canRunLocal,true);assert.equal(r.master.externalReady,false);assert.equal(r.master.spendingEnabled,false);
 assert.equal(r.integrations.find(i=>i.id==="store").state,"configured_unverified");
 assert.equal(r.integrations.find(i=>i.id==="social").state,"adapter_not_implemented");
 assert.equal(integrationCommand(s).master.canRunLocal,false);
 assert.throws(()=>setDivision(s,"unknown",true),/Invalid/);assert.throws(()=>setDivision(s,"seo","false"),/Invalid/);
});
test("disabled divisions are blocked in new local runs and skipped in schedules and enrichment",()=>{
 const s=fresh();s.paused=false;
 const old=execute(s,{scope:"seo",key:"old"});
 setDivision(s,"seo",false);assert.equal(claimEnrichment(s),null);
 assert.throws(()=>execute(s,{scope:"seo",key:"new"}),/disabled/);
 const run=execute(s,{scope:"all",key:"all"});assert.equal(run.outputs.length,14);assert.ok(run.outputs.every(o=>o.id!=="seo"));
 const scheduled=addSchedule(s,{scope:"seo",startNow:true},1);addSchedule(s,{scope:"digital",startNow:true},2);
 assert.equal(tick(s,3).scope,"digital");assert.equal(scheduled.lastRunAt,null);
 setDivision(s,"seo",true);assert.equal(tick(s,4).scope,"seo");
 assert.equal(old.outputs[0].id,"seo");
});
test("all-disabled master command cannot generate drafts",()=>{
 const s=fresh();s.paused=false;
 for(const d of integrationCommand(s).divisions)setDivision(s,d.id,false);
 assert.equal(integrationCommand(s,{owner:true}).master.canRunLocal,false);
 assert.throws(()=>execute(s,{scope:"all",key:"empty"}),/no enabled/);
});
test("owner authorization and explicit confirmation gate Master GO",async t=>{
 const token="test-owner-only",router=createAutomationRouter({token,intervalMs:3600000});
 const app=express();app.use(express.json());app.use("/api/automation",router);
 const server=await new Promise(resolve=>{const s=app.listen(0,"127.0.0.1",()=>resolve(s))});
 t.after(async()=>{server.closeAllConnections?.();await new Promise(resolve=>server.close(resolve));await router.close()});
 const base="http://127.0.0.1:"+server.address().port+"/api/automation";
 const req=(path,method="GET",body,auth=true)=>fetch(base+path,{method,headers:{...(auth?{Authorization:"Bearer "+token}:{}),...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{})});
 assert.equal((await req("/integrations","GET",null,false)).status,401);
 assert.equal((await req("/master-go","POST",{confirmLocal:true,key:"unauthorized"},false)).status,401);
 assert.equal((await req("/master-go","POST",{key:"not-confirmed"})).status,400);
 assert.equal((await (await req("/status")).json()).paused,true);
 assert.equal((await req("/divisions/seo","PATCH",{enabled:false})).status,200);
 const response=await req("/master-go","POST",{confirmLocal:true,key:"confirmed"});assert.equal(response.status,200);
 const status=await (await req("/status")).json();assert.equal(status.paused,false);assert.equal(status.integrationCommand.master.enabledCount,14);assert.equal(status.integrationCommand.master.externalReady,false);
 const run=await (await req("/runs/"+status.runs[0].id)).json();assert.equal(run.outputs.length,14);assert.ok(run.outputs.every(o=>o.id!=="seo"));assert.equal(run.summary.externalActions,0);assert.equal(run.summary.costCents,0);
 const retry=await (await req("/master-go","POST",{confirmLocal:true,key:"confirmed"})).json();assert.equal(retry.id,run.id);
});
