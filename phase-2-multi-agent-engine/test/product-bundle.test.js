import test from "node:test";
import assert from "node:assert/strict";
import {buildCampaign} from "../public/revenue/workbench.mjs";
import {makeProductBundle,exportBuyerZip,validateBuyerFiles} from "../public/revenue/product-bundle.mjs";
const c=buildCampaign({topic:"Mobile detailing",audience:"Solo creators",benefit:"plan one launch",price:9,fee:0,goal:50});
test("builds distinct, editable buyer packages and keeps seller material outside",()=>{
 const prompts=makeProductBundle(c,"prompts"), business=makeProductBundle(c,"business");
 assert.deepEqual(prompts.files.map(f=>f.name),["START-HERE.txt","PROMPT-PACK.md","WORKED-EXAMPLE.md"]);
 assert.deepEqual(business.files.map(f=>f.name),["START-HERE.txt","LAUNCH-PLAN.md","EXPERIMENT-TRACKER.csv","QUALITY-CHECKLIST.md"]);
 assert.equal((prompts.files[1].content.match(/^## /gm)??[]).length,9);
 for(const pack of [prompts,business]){
  assert.ok(pack.listing.includes(pack.files[1].name));
  const content=pack.files.map(f=>f.content).join("");
  assert.ok(!content.includes("Sales scenario")&&!content.includes(c.seo));
  assert.match(pack.filename,/^[a-z0-9-]+\.zip$/);
 }
});
test("buyer ZIP requires explicit approval and rejects empty or renamed buyer files",()=>{
 const pack=makeProductBundle(c,"prompts");
 assert.throws(()=>exportBuyerZip(pack),/approve/);
 assert.throws(()=>makeProductBundle(c,"constructor"),/product type/);
 const approved={...pack,approved:true};
 assert.deepEqual(Array.from(exportBuyerZip(approved).slice(0,4)),[80,75,3,4]);
 pack.files[1].content="   ";
 assert.throws(()=>exportBuyerZip(approved),/nonempty/);
 pack.files[1].content="valid";pack.files[1].name="seller.md";
 assert.throws(()=>validateBuyerFiles(pack.type,pack.files),/buyer file/);
});
