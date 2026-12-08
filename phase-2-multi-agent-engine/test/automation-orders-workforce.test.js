import test from "node:test";
import assert from "node:assert/strict";
import {fresh,execute} from "../server/automation-core.js";
import {setDivision} from "../server/automation-command.js";
import {workforceCoordination,retrySpecialists,preferredProvider} from "../server/automation-workforce.js";
import {localIntelligence} from "../server/automation-adapters.js";
import {claimEnrichment,finishEnrichment} from "../server/automation-orchestration.js";
test("workforce tracks all divisions and structured specialist handoffs",()=>{
 const s=fresh();s.paused=false;const run=execute(s,{scope:"digital",key:"handoff"},1000);
 const o=run.outputs[0],rights=o.specialists.find(t=>t.id==="rights-specialist");
 assert.equal(rights.handoffs[0].from,"product-packaging");assert.ok(rights.data.packagingFileCount>0);
 const w=workforceCoordination(s);assert.equal(w.divisions.length,15);assert.equal(w.knowledge.length,1);
 assert.equal(w.externalActions,false);assert.equal(w.divisions.find(d=>d.id==="digital").runs,1);
});
test("specialist errors have one authorized retry without bypassing pause or division gates",()=>{
 const s=fresh();s.paused=false;const run=execute(s,{scope:"digital",key:"retry"},1000);
 const o=run.outputs[0];o.specialists[0].state="error";
 assert.equal(workforceCoordination(s).recovery[0].retryEligible,true);
 s.paused=true;assert.throws(()=>retrySpecialists(s,run.id,"digital"),/Invalid/);
 s.paused=false;setDivision(s,"digital",false);assert.throws(()=>retrySpecialists(s,run.id,"digital"),/Invalid/);
 setDivision(s,"digital",true);assert.equal(retrySpecialists(s,run.id,"digital",2000).ok,true);
 o.specialists[0].state="error";assert.throws(()=>retrySpecialists(s,run.id,"digital"),/Invalid/);
});
test("completed enrichment refreshes specialist handoffs and prefers better retained provider outcomes",()=>{
 const s=fresh();s.paused=false;const run=execute(s,{scope:"digital",key:"refresh"},1000);
 const c=claimEnrichment(s,1001);assert.equal(c.preferredProvider,"ollama");
 finishEnrichment(s,c,{research:{status:"observed",sources:[{}]},intelligence:{provider:"local-compatible",failures:["ollama"]}},1002);
 assert.equal(run.outputs[0].specialists.find(t=>t.id==="opportunity").state,"review_required");
 assert.equal(preferredProvider(s),"local-compatible");
});
test("provider preference and fallback stay on configured loopback endpoints",async()=>{
 const calls=[];const fetcher=async(url)=>{calls.push(url);if(url.includes(":8080"))return new Response("",{status:503});return new Response(JSON.stringify({response:"synthetic local draft"}))};
 const r=await localIntelligence("test",{sources:[]},{ollama:"test",compatible:"test",preferred:"local-compatible",fetcher});
 assert.deepEqual(calls,["http://127.0.0.1:8080/v1/chat/completions","http://127.0.0.1:11434/api/generate"]);assert.equal(r.provider,"ollama");assert.equal(r.apiCostCents,0);
 calls.length=0;const fallback=await localIntelligence("test",{sources:[]},{fetcher});assert.equal(fallback.mode,"template-fallback");assert.equal(calls.length,0);
});
