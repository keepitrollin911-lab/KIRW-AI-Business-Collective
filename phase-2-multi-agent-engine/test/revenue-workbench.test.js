import test from "node:test";
import assert from "node:assert/strict";
import {buildCampaign,exportCampaign} from "../public/revenue/workbench.mjs";
const sample={topic:"Planner",audience:"Freelancers",benefit:"organize launches",price:"10",fee:"10",goal:"100"};
test("campaign produces all six draft sections and modeled sales",()=>{const c=buildCampaign(sample);for(const k of ["listing","seo","prompts","posts","clip","music"])assert.ok(c[k].length>40);assert.equal(c.net,9);assert.equal(c.units,12);assert.match(exportCampaign(c),/Forecast only/);});
test("zero price cannot reach a positive sales target",()=>assert.equal(buildCampaign({...sample,price:"0"}).units,null));
test("invalid inputs rejected",()=>{for(const v of [{topic:" "},{fee:"100"},{price:"-1"},{goal:""},{goal:"Infinity"}])assert.throws(()=>buildCampaign({...sample,...v}));});
test("output labels distinguish drafts and actual media",()=>{const c=buildCampaign(sample);assert.match(c.seo,/not validated/);assert.match(c.clip,/not detected highlights/);assert.match(c.music,/licenses/);});
