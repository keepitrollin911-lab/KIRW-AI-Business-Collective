import assert from "node:assert/strict";
import {once} from "node:events";
import {spawn} from "node:child_process";
import {readFile} from "node:fs/promises";
import {Script} from "node:vm";
import test from "node:test";

test("owner can draft and export manual content without a source fetch or model", {timeout:15000}, async()=>{
 const server=new URL("../server/index.js",import.meta.url);
 const child=spawn(process.execPath,[server.pathname],{env:{PATH:process.env.PATH,NODE_ENV:"test",PORT:"0",KIRW_OWNER_TOKEN:"synthetic-content-owner"},stdio:["ignore","pipe","pipe"]});
 try{
  const port=await new Promise((resolve,reject)=>{
   let out="";
   const timer=setTimeout(()=>reject(Error("Server did not start")),7000);
   child.stdout.on("data",chunk=>{out+=chunk;const m=out.match(/running on port (\d+)/);if(m){clearTimeout(timer);resolve(m[1]);}});
   child.once("error",e=>{clearTimeout(timer);reject(e);});
   child.once("exit",code=>{clearTimeout(timer);reject(Error("Server exited "+code));});
  });
  const origin="http://127.0.0.1:"+port;
  const client=(path,{body,auth=true}={})=>fetch(origin+"/api/content"+path,{
   method:body===undefined?"GET":"POST",headers:{"Content-Type":"application/json",...(auth?{Authorization:"Bearer synthetic-content-owner"}:{})},body:JSON.stringify(body)
  });
  assert.equal((await client("/jobs",{auth:false})).status,401);
  const params={sourceUrl:"https://example.invalid/fictional-footage",title:"Check the flip before buying",rightsBasis:"owner",audience:"Resellers",notes:"Fictional headphones at $45 project $33.40 profit.\nStress the resale price by 15% before buying.",platforms:["youtube-shorts","instagram-reels"]};
  const job=async payload=>{
   const made=await client("/plan",{body:payload});
   assert.equal(made.status,202);
   const {id}=await made.json();
   return (await client("/jobs/"+id)).json();
  };
  const empty=await job({...params,notes:"OK"});
  assert.equal(empty.status,"needs_source_notes");
  assert.equal(empty.draft,null);
  assert.equal((await client("/jobs/"+empty.id+"/review",{body:{approved:true}})).status,409);
  const a=await job(params);
  const b=await job({...params,title:"Show a garden layout",notes:"Mark the raised-bed corners before installing the frame.",platforms:["tiktok"]});
  assert.equal(a.status,"awaiting_approval");
  assert.equal(a.mode,"local-template");
  assert.match(a.draft.hook,/headphones at \$45/);
  assert.match(a.draft.label,/Source not fetched/);
  assert.equal(a.draft.rightsReview.length,3);
  assert.match(a.draft.platforms[1].caption,/Stress the resale price/);
  assert.match(b.draft.platforms[0].hook,/garden layout/);
  assert.match(b.draft.platforms[0].editNote,/question/);
  assert.notEqual(a.draft.platforms[0].caption,b.draft.platforms[0].caption);
  const path="/jobs/"+a.id+"/export";
  assert.equal((await client(path,{auth:false})).status,401);
  assert.equal((await client(path)).status,409);
  assert.equal((await client("/jobs/"+a.id+"/review",{body:{approved:true}})).status,200);
  const exported=await client(path);
  assert.equal(exported.status,200);
  assert.match(exported.headers.get("content-disposition"),/attachment.*kirw-content-brief.txt/);
  const text=await exported.text();
  for(const pattern of [/Check the flip/,/\$33\.40/,/Shot plan/,/Instagram Reels/,/Rights checklist/,/Reference \(not fetched\)/])assert.match(text,pattern);
  assert.equal((await (await client("/status")).json()).publishingEnabled,false);
 } finally {
  if(child.pid&&child.exitCode===null&&child.signalCode===null){const exited=once(child,"exit");child.kill();await exited;}
 }
});

test("Content page download control has valid JS and stays bound to owner state",async()=>{
 const html=await readFile(new URL("../public/content/index.html",import.meta.url),"utf8");
 const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
 assert.doesNotThrow(()=>new Script(script));
 assert.match(script,/Download brief \(\.txt\)/);
 assert.match(script,/generation!==ownerGeneration/);
});
