import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import vm from "node:vm";
import {fresh,status,pause,execute} from "../server/automation-core.js";
import {integrationCommand,setDivision} from "../server/automation-command.js";
import {schedulerReport} from "../server/automation-task-scheduler.js";
import {workforceCoordination} from "../server/automation-workforce.js";

class Element {
 constructor(tag="div"){this.tagName=tag;this.children=[];this.dataset={};this.style={setProperty(){}};this.classList={toggle(){}};this.disabled=false;this.hidden=false;this.open=false;this.value="";this.checked=false;this.textContent="";}
 append(...els){this.children.push(...els)}
 replaceChildren(...els){this.children=els;this.textContent=""}
 setAttribute(){}
 addEventListener(event,fn){this["on"+event]=fn}
 showModal(){this.open=true}
 close(){this.open=false}
}
const wait=async(fn)=>{for(let i=0;i<100;i++){if(fn())return;await new Promise(r=>setTimeout(r,5))}throw Error("UI state did not settle")};
test("Matrix browser-logic harness: 15 clickable nodes, owner connect, 30-role inspector, local GO, pause, division toggles and authorization loss",async()=>{
 const html=await readFile(new URL("../public/index.html",import.meta.url),"utf8");
 const elements=new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],new Element()]));
 const $=id=>elements.get(id),s=fresh(),requests=[];
 let deny=false,cookie=false;
 const original={document:globalThis.document,fetch:globalThis.fetch,confirm:globalThis.confirm,setInterval:globalThis.setInterval};
 const data=()=>({...status(s,"memory-only"),integrationCommand:integrationCommand(s,{owner:true}),taskScheduler:schedulerReport(s),workforceCoordination:workforceCoordination(s)});
 globalThis.document={getElementById:$,createElement:tag=>new Element(tag),createElementNS:(_,tag)=>new Element(tag),querySelectorAll:()=>[],hidden:false};
 globalThis.confirm=()=>true;globalThis.setInterval=()=>0;
 globalThis.fetch=async(path,o)=>{
  const body=o.body?JSON.parse(o.body):null;requests.push({path,method:o.method,body,auth:o.headers.Authorization});
  const json=(x,code=200)=>new Response(JSON.stringify(x),{status:code,headers:{"Content-Type":"application/json"}});
  if(path==="/api/status")return json({ok:true,agents:6,externalAiCallsAllowed:false,dailyAiBudgetUsd:0,approvalRequired:true});
  if(path==="/api/automation/session"&&o.method==="POST"&&o.headers.Authorization==="Bearer synthetic-ui-token"){cookie=true;return json({ok:true});}
  if(deny||(!cookie&&o.headers.Authorization!=="Bearer synthetic-ui-token"))return json({error:"Unauthorized"},401);
  if(path==="/api/automation/status")return json(data());
  if(path==="/api/automation/master-go"){assert.equal(body.confirmLocal,true);pause(s,false);execute(s,{scope:"all",topic:body.topic,key:body.key});return json({ok:true});}
  if(path==="/api/automation/pause"){pause(s,body.paused);return json({ok:true});}
  if(path.startsWith("/api/automation/divisions/")){setDivision(s,path.split("/").pop(),body.enabled);return json({ok:true});}
  throw Error("Unexpected UI request "+path);
 };
 try{
  await import("../public/matrix.mjs?audit-harness");
  await wait(()=>$("connection").textContent.includes("Owner authorization rejected"));
  const buttons=$("network").children.filter(el=>el.tagName==="button");assert.equal(buttons.length,15);
  assert.equal($("go").disabled,true);
  for(const el of buttons){el.onclick();assert.equal($("detailDialog").open,true);assert.equal($("divisionToggle").hidden,true);$("detailDialog").close();}
  $("connect").onclick();assert.equal($("authDialog").open,true);
  $("ownerToken").value="synthetic-ui-token";$("authForm").onsubmit({preventDefault(){}});
  await wait(()=>$("roles").textContent==="30"&&!$("go").disabled);
  assert.equal($("ownerToken").value,"");$("showRoster").onclick();assert.equal($("detailBody").children.length,30);$("detailDialog").close();
  $("go").onclick();assert.equal($("goDialog").open,true);$("goForm").onsubmit({preventDefault(){}});assert.equal(requests.filter(x=>x.path.endsWith("/master-go")).length,0);
  $("confirmGo").checked=true;$("goForm").onsubmit({preventDefault(){}});
  await wait(()=>s.runs.length===1&&!$("pause").disabled);
  assert.equal(s.runs[0].outputs.length,15);$("pause").onclick();await wait(()=>s.paused&&!$("go").disabled);
  buttons[0].onclick();$("divisionToggle").onclick();
  await wait(()=>s.disabledDivisions?.includes("digital")&&buttons[0].dataset.state==="disabled"&&!$("divisionToggle").disabled);
  assert.equal(buttons[0].dataset.state,"disabled");
  deny=true;$("refresh").onclick();await wait(()=>$("roles").textContent==="—"&&$("go").disabled);
  assert.equal($("detailDialog").open,false);assert.equal($("detailBody").children.length,0);
  assert.equal($("connect").textContent,"Owner access");
  assert.equal(requests.filter(x=>x.auth==="Bearer synthetic-ui-token").length,1);assert.ok(requests.some(x=>x.path==="/api/automation/status"&&!x.auth));
 }finally{for(const [k,v] of Object.entries(original)){if(v===undefined)delete globalThis[k];else globalThis[k]=v}}
});
test("legacy pages have valid scripts and memory-only owner authentication",async()=>{
 for(const page of ["commander.html","content/index.html"]){
  const html=await readFile(new URL("../public/"+page,import.meta.url),"utf8");
  assert.match(html,/id="legacyOwnerToken" type="password"/);
  const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
  assert.doesNotThrow(()=>new vm.Script(script));
  assert.match(script,/headers.Authorization="Bearer "\+ownerToken/);assert.doesNotMatch(script,/localStorage|sessionStorage/);
 }
});
