import test from "node:test";import assert from "node:assert/strict";import {buildCockpitOverview,cockpitWorkspaces} from "../server/cockpit-overview.js";
test("KIRW cockpit overview never claims live income, third-party access or enabled publishing",()=>{
 const result=buildCockpitOverview({registeredAgents:36,queuedJobs:2});
 assert.equal(result.ok,true);assert.equal(result.preview,true);
 assert.deepEqual(result.agents,{registered:36,active:null});
 assert.deepEqual(result.jobs,{stored:2,running:null});
 assert.equal(result.freeOnly,true);assert.equal(result.dailyExternalBudgetUsd,0);
 assert.equal(result.externalAiCallsAllowed,false);assert.equal(result.publishingEnabled,false);
 assert.equal(result.paymentExecutionEnabled,false);assert.equal(result.automaticAccountConnections,false);
 assert.equal(result.revenueDataConnected,false);assert.equal(result.approvalsRequired,true);
 assert.ok(!("ownerToken" in result));assert.ok(!("apiKey" in result));assert.ok(!("orders" in result));
});
test("Cockpit backend sanitizes malformed counters",()=>{
 const result=buildCockpitOverview({registeredAgents:-1,queuedJobs:"secret"});
 assert.equal(result.agents.registered,0);assert.equal(result.jobs.stored,0);
});
test("Existing owner workspaces are same-origin, specifically allowlisted and properly labeled",()=>{
 assert.deepEqual(cockpitWorkspaces.map(w=>w.path),["/matrix-next/","/automation/","/content","/gold-rush"]);
 for(const w of cockpitWorkspaces){assert.match(w.path,/^\/(?!\/)[a-z0-9\/-]+$/);assert.ok(["available","owner-authorization-required"].includes(w.status))}
});
