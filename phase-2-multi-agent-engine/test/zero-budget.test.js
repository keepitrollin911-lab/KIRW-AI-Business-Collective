import test from "node:test";
import assert from "node:assert/strict";
import {runWithFallback} from "../server/zero-budget.js";
const p={name:"primary",key:"fake",base:"https://example.com/v1",model:"test",free:false};
test("default skips paid provider",async()=>{let calls=0;const r=await runWithFallback({providers:[p],userPrompt:"test",fetcher:async()=>{calls++;throw Error()}});assert.equal(calls,0);assert.equal(r.mode,"local-template")});
test("exhausted provider falls back",async()=>{const r=await runWithFallback({providers:[{...p,free:true}],userPrompt:"test",fetcher:async()=>({ok:false,status:429,json:async()=>({error:{message:"no credits remaining"}})})});assert.equal(r.mode,"local-template");assert.equal(r.failures[0].reason,"credits_or_quota_exhausted")});
test("second provider succeeds",async()=>{let n=0;const r=await runWithFallback({providers:[{...p,free:true},{...p,name:"second",free:true}],userPrompt:"test",fetcher:async()=>++n===1?{ok:false,status:429,json:async()=>({})}:{ok:true,json:async()=>({choices:[{message:{content:"result"}}]})}});assert.equal(r.provider,"second");assert.equal(r.content,"result")});
