import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {createBudget} from "../server/budget.js";
import {runWithFallback} from "../server/zero-budget.js";
const provider={name:"primary",base:"https://api.openai.com/v1",model:"gpt-4.1-mini-2025-04-14",key:"fake",free:false};
const call={provider,systemPrompt:"test",userPrompt:"test"};
function setup(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),"kirw-budget-"));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));const file=path.join(dir,"ledger.json");fs.writeFileSync(file,JSON.stringify({version:1,entries:[],approvals:[]}));let now=new Date("2026-12-06T20:00:00Z");const options={file,enabled:true,clock:()=>now};return {budget:createBudget(options),options,file,next:()=>{now=new Date("2026-12-07T20:00:00Z")}}}
test("locks without ledger or explicit approval",t=>{const {budget,file}=setup(t);assert.equal(budget.reserve(call),false);fs.unlinkSync(file);assert.equal(budget.status().available,false);assert.equal(budget.reserve(call),false)});
test("daily cap survives reinitialization and approval reset",t=>{const {budget,options,next}=setup(t);budget.approve(100);for(let i=0;i<10;i++)assert.equal(budget.reserve(call),true);const restarted=createBudget(options);assert.equal(restarted.reserve(call),false);restarted.approve(100);assert.equal(restarted.reserve(call),false);next();assert.equal(restarted.reserve(call),false);restarted.approve(10);assert.equal(restarted.reserve(call),true);assert.equal(restarted.reserve(call),false)});
test("total budget includes manual expenses and reservations",t=>{const {budget}=setup(t);budget.recordExternal(9990);budget.approve(100);assert.equal(budget.reserve(call),true);assert.equal(budget.reserve(call),false);assert.throws(()=>budget.recordExternal(1));assert.equal(budget.status().remainingCents,0)});
test("rejects unapproved model and oversized input",t=>{const {budget}=setup(t);budget.approve(100);assert.equal(budget.reserve({...call,provider:{...provider,model:"other"}}),false);assert.equal(budget.reserve({...call,userPrompt:"a".repeat(64001)}),false)});
test("free provider is attempted first; paid cannot bypass reservation",async()=>{let calls=0;const fetcher=async()=>{calls++;return {ok:true,json:async()=>({choices:[{message:{content:"ok"}}]})}};const blocked=await runWithFallback({providers:[provider],freeOnly:false,fetcher});assert.equal(blocked.mode,"local-template");assert.equal(calls,0);const free=await runWithFallback({providers:[provider,{...provider,name:"free",free:true}],freeOnly:false,fetcher});assert.equal(free.provider,"free");assert.equal(calls,1)});
test("paid attempt is reserved even on network failure",async t=>{const {budget}=setup(t);budget.approve(10);const result=await runWithFallback({providers:[provider],freeOnly:false,reservePaid:budget.reserve,systemPrompt:"test",userPrompt:"test",fetcher:async()=>{throw Error("timeout")}});assert.equal(result.mode,"local-template");assert.equal(budget.status().todayReservedCents,10);assert.equal(budget.reserve(call),false)});
