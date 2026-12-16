import test from "node:test";
import assert from "node:assert/strict";
import {fresh,addSchedule,editSchedule,toggleSchedule,deleteSchedule,tick,pause} from "../server/automation-core.js";
import {createOwnerClient} from "../public/owner-client.mjs";
import {setDivision} from "../server/automation-command.js";

test("editing keeps the plan ID, next due time, pause and history, and runs the updated topic",()=>{
  const s=fresh();
  const plan=addSchedule(s,{scope:"digital",topic:"Garden"},1);
  const previous=structuredClone(plan);
  const change={previous,scope:"prompts",topic:" Garden journal "};
  editSchedule(s,plan.id,change);
  assert.deepEqual(plan,{...previous,scope:"prompts",topic:"Garden journal"});
  assert.equal(s.audit[0].action,"schedule_edited");
  assert.equal(tick(s,plan.nextAt),null);
  assert.equal(s.runs.length,0);
  assert.throws(()=>editSchedule(s,plan.id,change),/stale/);
  pause(s,false);
  const run=tick(s,plan.nextAt);
  assert.equal(run.topic,"Garden journal");
  assert.equal(run.scope,"prompts");
  assert.throws(()=>editSchedule(s,plan.id,{...change,previous:{...plan,nextAt:previous.nextAt}}),/stale/);
});
test("invalid, disabled, duplicate and stale schedule edits preserve the saved state",()=>{
  const s=fresh(),plan=addSchedule(s,{scope:"digital",topic:"A"});
  addSchedule(s,{scope:"digital",topic:"B"});
  setDivision(s,"prompts",false);
  const previous=structuredClone(plan);
  for(const [scope,topic] of [["digital","B"],["prompts","D"],["unknown","Z"],["digital"," "],["digital","a".repeat(101)]]){
    const before=structuredClone(s);
    assert.throws(()=>editSchedule(s,plan.id,{scope,topic,previous}));
    assert.deepEqual(s,before);
  }
  toggleSchedule(s,plan.id,false);
  assert.throws(()=>deleteSchedule(s,plan.id,Date.now(),previous),/stale/);
  assert.throws(()=>toggleSchedule(s,plan.id,true,Date.now(),previous),/stale/);
  assert.throws(()=>editSchedule(s,plan.id,{scope:"all",topic:"C",previous}),/stale/);
});
test("schedule commands require safe IDs and the owner session mutation header",async()=>{
  const calls=[];
  const api=createOwnerClient(async(url,options)=>{calls.push([url,options]);return {ok:true,json:async()=>({})}});
  const id="12345678-abcd-4321-9876-123456789abc";
  for(const action of ["createPlan","togglePlan","editPlan","deletePlan","run"])await api(action,{id});
  assert.deepEqual(calls.map(([,r])=>r.method),["POST","PATCH","PUT","DELETE","POST"]);
  assert.ok(calls.every(([url,r])=>url.startsWith("/api/automation/")&&r.headers["X-KIRW-Session"]==="1"&&r.credentials==="same-origin"));
  await assert.rejects(api("editPlan",{id:"../run"}));
  assert.equal(calls.length,5);
});
