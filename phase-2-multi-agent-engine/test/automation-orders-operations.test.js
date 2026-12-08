import test from "node:test";
import assert from "node:assert/strict";
import {fresh} from "../server/automation-core.js";
import {setDivision} from "../server/automation-command.js";
import {configureOperations,operationsTick,operationsReport} from "../server/automation-operations.js";
const day=86400000,now=Date.parse("2026-12-07T12:00:00Z");
test("operations default off, require durable storage and explicit confirmation",()=>{
 const s=fresh();assert.equal(operationsReport(s).enabled,false);
 assert.throws(()=>configureOperations(s,{enabled:true,confirmLocal:true}),/durable/);
 assert.throws(()=>configureOperations(s,{enabled:true},{durable:true,now}),/confirmation/);
 assert.equal(operationsTick(s,{durable:true,now}),null);
});
test("daily operations respect pause, disabled divisions, and bounded cadence",()=>{
 const s=fresh();setDivision(s,"affiliate",false);
 configureOperations(s,{enabled:true,confirmLocal:true},{durable:true,now});
 assert.equal(operationsTick(s,{durable:true,now:now+day}),null);
 s.paused=false;
 assert.equal(operationsTick(s,{durable:false,now:now+day}),null);
 assert.equal(operationsTick(s,{durable:true,now:now+day-1}),null);
 const first=operationsTick(s,{durable:true,now:now+day*3});
 assert.ok(first);assert.notEqual(first.division,"affiliate");
 assert.equal(s.runs.length,1);assert.equal(s.runs[0].summary.costCents,0);assert.equal(s.runs[0].summary.externalActions,0);
 assert.equal(operationsTick(s,{durable:true,now:now+day*3}),null);
 const report=operationsReport(s,{durable:true,now:now+day*3});
 assert.equal(report.cycles,1);assert.ok(report.tasks.length>0);assert.equal(report.externalActions,false);
 assert.equal(report.nextAt,now+day*4);
 const second=operationsTick(s,{durable:true,now:now+day*4});assert.ok(second);assert.notEqual(second.division,first.division);
 configureOperations(s,{enabled:false},{durable:true,now:now+day*4});
 assert.equal(operationsTick(s,{durable:true,now:now+day*6}),null);
});
test("operations cannot start when every division is disabled",()=>{
 const s=fresh();
 for(const id of ["content","pinterest","digital","social","teaching","affiliate","youtube","freelance","prompts","ugc","seo","clipping","ads","music","apps"])setDivision(s,id,false);
 assert.throws(()=>configureOperations(s,{enabled:true,confirmLocal:true},{durable:true,now}),/enabled divisions/);
 assert.equal(operationsReport(s,{durable:true,now}).ready,false);
});
