import test from "node:test";import assert from "node:assert/strict";import {validate,cents,totals,backup,restore} from "../public/tracker/tracker.mjs";
const r={id:"a",product:"Prompt pack",channel:"Payhip",date:"2026-12-07",stage:"published",reviewed:true,visits:20,orders:2,gross:1800,fees:90,refunds:200};
test("integer cents and net",()=>{assert.equal(cents("9.99"),999);assert.equal(totals([r]).net,1510);assert.equal(totals([{...r,refunds:2000}]).net,-290);assert.throws(()=>cents("1.001"));});
test("review and actual activity gates",()=>{assert.throws(()=>validate([{...r,reviewed:false}]));assert.throws(()=>validate([{...r,stage:"draft"}]));assert.throws(()=>validate([{...r,date:"2026-02-30"}]));});
test("backup validation",()=>{assert.deepEqual(restore(backup([r])),[r]);assert.throws(()=>validate([r,r]));assert.throws(()=>restore('{"version":2}'));});
