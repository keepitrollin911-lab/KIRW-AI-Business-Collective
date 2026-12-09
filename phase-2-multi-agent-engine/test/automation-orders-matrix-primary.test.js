import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {readFileSync} from "node:fs";
import {modules} from "../public/matrix-next/modules.mjs";
test("primary Matrix and every directory destination serve the intended existing page",async()=>{
 const child=spawn(process.execPath,[new URL("../server/index.js",import.meta.url).pathname],{env:{PATH:process.env.PATH,PORT:"0",NODE_ENV:"test",KIRW_OWNER_TOKEN:"isolated-test-owner",KIRW_AUTOMATION_DATABASE_URL:"",KIRW_PUBLIC_RESEARCH:"false",KIRW_PAYHIP_INGESTION_ENABLED:"false"},stdio:["ignore","pipe","pipe"]});
 try{
 const port=await new Promise((resolve,reject)=>{let buf="";const timer=setTimeout(()=>reject(Error("Server did not start")),15000);child.stdout.on("data",chunk=>{buf+=chunk;const m=buf.match(/running on port (\d+)/);if(m){clearTimeout(timer);resolve(m[1])}});child.once("error",e=>{clearTimeout(timer);reject(e)});child.once("exit",code=>{clearTimeout(timer);reject(Error("Server exited "+code))})});
 const base="http://127.0.0.1:"+port;
 const get=async path=>{const response=await fetch(base+path);assert.equal(response.status,200,path);return response.text()};
 const read=name=>readFileSync(new URL("../public/"+name,import.meta.url),"utf8");
 assert.equal(await get("/"),read("matrix-next/index.html"));
 assert.equal(await get("/matrix-next/"),read("matrix-next/index.html"));
 assert.equal(await get("/matrix-classic/"),read("index.html"));
 assert.equal(await get("/matrix-quantum/"),read("matrix-quantum/index.html"));
 assert.equal(await get("/matrix-quantum/quantum.css"),read("matrix-quantum/quantum.css"));
 for(const m of modules){const name=m.path==="/matrix-classic/"?"index.html":m.path.endsWith("/")?m.path.slice(1)+"index.html":m.path.endsWith(".html")?m.path.slice(1):m.path.slice(1)+"/index.html";assert.equal(await get(m.path),read(name),m.path+" must not silently fall back to the wrong page");}
 assert.equal((await fetch(base+"/api/automation/status")).status,401);
 const auth=await fetch(base+"/api/automation/status",{headers:{Authorization:"Bearer isolated-test-owner"}});assert.equal(auth.status,200);const data=await auth.json();assert.equal(data.paused,true);assert.equal(data.externalActionsEnabled,false);
 assert.equal(JSON.parse(await get("/health")).ok,true);
 }finally{if(child.exitCode===null){child.kill();await once(child,"exit");}}
});
