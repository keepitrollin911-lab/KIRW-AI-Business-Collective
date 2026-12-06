import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {once} from "node:events";
import net from "node:net";
test("owner authorization protects workflow routes",async()=>{
 const listener=net.createServer();listener.listen(0,"127.0.0.1");await once(listener,"listening");const port=listener.address().port;await new Promise(r=>listener.close(r));
 const child=spawn(process.execPath,["phase-2-multi-agent-engine/server/index.js"],{env:{...process.env,PORT:String(port),KIRW_OWNER_TOKEN:"test-only-owner-token",ALLOW_PAID_AI:"false"},stdio:"ignore"});
 try{
 const base="http://127.0.0.1:"+port;let ready=false;
 for(let i=0;i<60;i++){try{ready=(await fetch(base+"/health")).ok;if(ready)break}catch{}await new Promise(r=>setTimeout(r,100))}
 assert.ok(ready,"server started");
 assert.equal((await fetch(base+"/api/jobs")).status,401);
 assert.equal((await fetch(base+"/api/jobs",{headers:{Authorization:"Bearer wrong"}})).status,401);
 assert.equal((await fetch(base+"/api/jobs",{headers:{Authorization:"Bearer test-only-owner-token"}})).status,200);
 assert.equal((await fetch(base+"/api/run",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({goal:"test"})})).status,401);
 assert.equal((await fetch(base+"/api/status").then(r=>r.json())).freeOnly,true);
 }finally{child.kill()}
});
