import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {nodes,ownerView,count,percent,money} from "../public/matrix-view.mjs";
import {streams} from "../public/autopilot/engine.mjs";
import {fresh,status,execute} from "../server/automation-core.js";
import {integrationCommand,setDivision} from "../server/automation-command.js";
import {schedulerReport} from "../server/automation-task-scheduler.js";
const view=s=>({...status(s,"memory"),integrationCommand:integrationCommand(s,{owner:true}),taskScheduler:schedulerReport(s)});
test("matrix covers every business division with unique bounded positions",()=>{
 assert.deepEqual(nodes.map(n=>n.id).sort(),streams.map(d=>d.id).sort());
 assert.equal(nodes.length,15);
 for(const n of nodes){assert.ok(n.x>=10&&n.x<=90&&n.y>=10&&n.y<=90);}
 assert.equal(new Set(nodes.map(n=>n.x+":"+n.y)).size,15);
});
test("matrix projects live 30-role workforce and scheduler state, never invents numbers",()=>{
 assert.equal(ownerView(null),null);assert.equal(ownerView({}),null);
 const s=fresh(),v=ownerView(view(s));assert.equal(v.roles,30);assert.equal(v.specialists,24);assert.equal(v.core,6);assert.equal(v.divisions,15);assert.equal(v.paused,true);assert.equal(v.canGo,true);assert.equal(v.latest,null);
 setDivision(s,"digital",false);assert.equal(ownerView(view(s)).enabled,14);
 const unsafe={...view(s),dailyAiBudgetCents:1};assert.equal(ownerView(unsafe).canGo,false);
 for(const d of streams)setDivision(s,d.id,false);assert.equal(ownerView(view(s)).canGo,false);
 assert.equal(count(undefined),"—");assert.equal(percent(2,0),0);assert.equal(percent(30,15),100);assert.match(money(1234,"USD"),/12\.34/);
});
test("matrix markup keeps controls, access, legacy screen and existing pages; client uses text content",async()=>{
 const html=await readFile(new URL("../public/index.html",import.meta.url),"utf8");
 const js=await readFile(new URL("../public/matrix.mjs",import.meta.url),"utf8");
 const css=await readFile(new URL("../public/matrix.css",import.meta.url),"utf8");
 const legacy=await readFile(new URL("../public/legacy-dashboard.html",import.meta.url),"utf8");
 const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length);
 for(const m of js.matchAll(/\$\("([^"]+)"\)/g))assert.ok(ids.includes(m[1]),m[1]);
 for(const route of ["/automation/","/commander.html","/gold-rush#products","/legacy-dashboard.html","/content","/launch/","/autopilot/","/divisions/","/revenue/"])assert.ok(html.includes(route),route);
 assert.match(html,/id="go" disabled/);assert.match(html,/id="confirmGo" required/);assert.match(html,/type="password"/);
 assert.ok(js.includes('api("/master-go"'));assert.ok(js.includes("confirmLocal:true"));assert.ok(js.includes("headers.Authorization"));
 assert.doesNotMatch(js,/innerHTML|localStorage|sessionStorage/);assert.match(css,/prefers-reduced-motion/);assert.match(css,/max-width:600px/);
 assert.match(legacy,/buildKit/);
});
