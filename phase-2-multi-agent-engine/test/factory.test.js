import test from "node:test";
import assert from "node:assert/strict";
import {buildKit} from "../public/gold-rush/factory.mjs";
test("kit contains four nonempty distinct files and requires approval",()=>{const k=buildKit("Mobile Business");assert.equal(k.status,"awaiting_approval");assert.equal(k.files.length,4);assert.equal(new Set(k.files.map(f=>f.name)).size,4);assert.ok(k.files.every(f=>f.content.trim().length>0));assert.ok(k.content.includes("Day 7"));assert.equal(k.files.find(f=>f.name==="tracker.csv").content.split("\n").length,8);assert.equal(k.quality.editorialReviewRequired,true)});
test("reject invalid topics",()=>{for(const t of ["","   ","x".repeat(121),"a\nb"])assert.throws(()=>buildKit(t))});
