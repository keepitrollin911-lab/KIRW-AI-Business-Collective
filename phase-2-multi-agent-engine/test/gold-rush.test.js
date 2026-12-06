import test from "node:test";
import assert from "node:assert/strict";
import {buildProduct,reviewProduct,salesTotal} from "../server/gold-rush-core.js";
test("creates downloadable planner and marketing draft",()=>{const p=buildProduct("Mobile detailing");assert.equal(p.status,"awaiting_approval");assert.match(p.product,/Mobile detailing/);assert.ok(p.marketing.post);});
test("requires explicit review",()=>{const p=buildProduct("Budget");assert.throws(()=>reviewProduct(p,"true"));const a=reviewProduct(p,true);assert.equal(a.status,"approved");assert.throws(()=>reviewProduct(a,true));});
test("rejects invalid topic and sales",()=>{assert.throws(()=>buildProduct(""));assert.throws(()=>salesTotal([{amountCents:-1}]));assert.equal(salesTotal([]),0);assert.equal(salesTotal([{amountCents:900},{amountCents:500}]),1400);});
