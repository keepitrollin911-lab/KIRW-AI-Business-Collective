import test from "node:test";
import assert from "node:assert/strict";
import {fresh,execute} from "../server/automation-core.js";
import {setDivision} from "../server/automation-command.js";
import {opportunities,recoveryQueue,retryEnrichment} from "../server/automation-intelligence.js";
import {claimEnrichment,finishEnrichment} from "../server/automation-orchestration.js";
import {verifyPinterest} from "../server/automation-adapters.js";
const now=Date.parse("2026-12-07T12:00:00Z");
test("ranking uses recent owner observations, excludes disabled divisions and reports insufficient evidence",()=>{
 const s=fresh();setDivision(s,"seo",false);
 s.observations=[{division:"digital",date:"2026-12-06",visits:120,orders:4,grossCents:4000,feeCents:100,refundCents:0},{division:"music",date:"2026-01-01",visits:900,orders:50,grossCents:90000,feeCents:0,refundCents:0}];
 const result=opportunities(s,now);
 assert.equal(result.length,14);assert.equal(result[0].id,"digital");
 assert.equal(result[0].evidence,"owner_reported_sample");
 assert.equal(result.find(x=>x.id==="music").visits,0);
 assert.ok(result.every(x=>!x.externalActions&&x.id!=="seo"));
});
test("recovery is bounded across claims and disabled divisions cannot be retried",()=>{
 const s=fresh();s.paused=false;const run=execute(s,{scope:"digital",key:"recovery"},now);
 const output=run.outputs[0];output.enrichment={state:"unavailable",attempts:2};
 assert.equal(recoveryQueue(s,now)[0].retryEligible,true);
 setDivision(s,"digital",false);assert.throws(()=>retryEnrichment(s,run.id,"digital",now),/Invalid/);
 setDivision(s,"digital",true);retryEnrichment(s,run.id,"digital",now);
 const first=claimEnrichment(s,now);finishEnrichment(s,first,{error:true},now);
 const second=claimEnrichment(s,now+60001);finishEnrichment(s,second,{error:true},now+60001);
 assert.equal(output.enrichment.manualRetries,1);assert.equal(output.enrichment.state,"unavailable");
 assert.equal(recoveryQueue(s,now+60001)[0].retryEligible,false);
 assert.throws(()=>retryEnrichment(s,run.id,"digital",now+60001),/limit/);
});
test("Pinterest read test uses fixed endpoint and returns no account data or secrets",async()=>{
 let calls=0;
 const fetcher=async(url,opts)=>{calls++;assert.equal(url,"https://api.pinterest.com/v5/user_account");assert.equal(opts.method,"GET");assert.equal(opts.headers.Authorization,"Bearer synthetic");assert.equal(opts.redirect,"error");return new Response(JSON.stringify({username:"synthetic",id:"private"}));};
 assert.equal((await verifyPinterest({fetcher})).state,"not_connected");assert.equal(calls,0);
 assert.deepEqual(await verifyPinterest({token:"synthetic",fetcher}),{state:"read_verified",publishing:false});
 assert.equal(calls,1);assert.equal((await verifyPinterest({token:"synthetic",fetcher:async()=>new Response("",{status:401})})).state,"authorization_unverified");
});
