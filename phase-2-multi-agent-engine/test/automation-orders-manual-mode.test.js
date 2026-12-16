import test from "node:test";
import assert from "node:assert/strict";
import {createAutomationRouter} from "../server/automation-router.js";
import {DAY,addSchedule,execute,fresh,pause,tick} from "../server/automation-core.js";

test("manual mode starts no background storage work even with optional workers configured",async t=>{
 t.mock.timers.enable({apis:["setInterval"]});
 const state=fresh();
 pause(state,false);
 addSchedule(state,{scope:"digital",startNow:true},1);
 let transactions=0;
 const store={mode:"postgres",transact:async fn=>{transactions++;return fn(state)},close:async()=>{}};
 const manual=createAutomationRouter({token:"fixture",storeOverride:store,manualOnly:true,intervalMs:10,researchEnabled:true,ollamaModel:"unused"});
 try {
  t.mock.timers.tick(100);
  assert.equal(transactions,0);
  assert.deepEqual(state.runs,[]);
 } finally {await manual.close()}
 const automatic=createAutomationRouter({token:"fixture",storeOverride:store,intervalMs:10});
 try {
  t.mock.timers.tick(10);
  assert.equal(transactions,1);
  assert.equal(state.runs.length,1);
 } finally {await automatic.close()}
});

test("72-hour outage catches up once per due schedule and maintains its daily cadence",()=>{
 const state=fresh(), first=1000, wake=first+3*DAY+60000;
 const a=addSchedule(state,{scope:"digital",startNow:true},first);
 const b=addSchedule(state,{scope:"prompts",startNow:true},first+30000);
 assert.equal(tick(state,wake),null);
 pause(state,false,wake);
 assert.equal(tick(state,wake).scope,"digital");
 assert.equal(tick(state,wake).scope,"prompts");
 assert.equal(tick(state,wake),null);
 assert.equal(tick(state,wake+1),null);
 assert.deepEqual([a.lastDueAt,b.lastDueAt],[first,first+30000]);
 assert.deepEqual([a.lastRunAt,b.lastRunAt],[wake,wake]);
 assert.deepEqual([a.nextAt,b.nextAt],[first+4*DAY,first+30000+4*DAY]);
 assert.equal(new Set(state.runs.map(run=>run.key)).size,2);
});

test("an overdue schedule at protected capacity is left due and keeps every draft intact",()=>{
 const state=fresh();
 pause(state,false);
 for(let i=0;i<20;i++)execute(state,{scope:"digital",key:"capacity:"+i});
 addSchedule(state,{scope:"prompts",startNow:true},1000);
 const before=structuredClone(state);
 assert.throws(()=>tick(state,1000+3*DAY),/Maximum 20 protected Product Factory runs reached/);
 assert.deepEqual(state,before);
});
