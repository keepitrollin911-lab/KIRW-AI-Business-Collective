import test from "node:test";
import assert from "node:assert/strict";
import {createHash,randomUUID} from "node:crypto";
import express from "express";
import {createAutomationRouter} from "../server/automation-router.js";
import {createAutomationStore} from "../server/automation-store.js";
import {ORDER_EVENT_LIMIT,orderCapacity,ingestEvent,parseEvent} from "../server/automation-orders.js";

const apiKey="test-only-api-key-000000000000000",hookSecret="s".repeat(48),token="synthetic-owner-token";
const signature=createHash("sha256").update(apiKey).digest("hex");
const paid=(id="test_order")=>({id,type:"paid",price:1900,currency:"USD",date:1700000000,items:[{product_key:"test_product",quantity:"1",license_key:"private-test"}],email:"private@example.test",signature});
const config={token,payhipApiKey:apiKey,payhipHookSecret:hookSecret,payhipIngestionEnabled:true,intervalMs:3600000};
async function serve(t,opts={}){
 const router=createAutomationRouter({...config,...opts});
 const app=express();app.use(express.json({limit:"64kb"}));app.use("/api/automation",router);
 const server=await new Promise(resolve=>{const s=app.listen(0,"127.0.0.1",()=>resolve(s));});
 t.after(async()=>{server.closeAllConnections?.();await new Promise(resolve=>server.close(resolve));await router.close();});
 const base="http://127.0.0.1:"+server.address().port+"/api/automation";
 return {post:(body,secret=hookSecret)=>fetch(base+"/webhooks/payhip/"+secret,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}),get:(path="/status",authorized=true)=>fetch(base+path,{headers:authorized?{Authorization:"Bearer "+token}:{}})};
}
function fakeDurable(){return {...createAutomationStore(),mode:"postgres"};}
test("HTTP ingestion fails closed without activation, durable storage or owner token",async t=>{
 for(const opts of [{payhipIngestionEnabled:false,storeOverride:fakeDurable()},{},{token:"",storeOverride:fakeDurable()}]){
  const c=await serve(t,opts);assert.equal((await c.post(paid())).status,503);
 }
});
test("HTTP auth, privacy, deduplication, refunds and owner readiness",async t=>{
 const c=await serve(t,{storeOverride:fakeDurable()});
 assert.equal((await c.get("/orders/readiness",false)).status,401);
 assert.equal((await c.post(paid(),"wrong")).status,401);
 assert.equal((await c.post({...paid(),signature:"wrong"})).status,401);
 assert.equal((await c.post({...paid(),price:-1})).status,400);
 const replies=await Promise.all(Array.from({length:8},()=>c.post(paid())));
 assert.ok(replies.every(r=>r.status===200));
 const ready=await (await c.get("/orders/readiness")).json();
 assert.equal(ready.capacity.retained,1);assert.equal(ready.liveEventVerified,false);
 const first=await (await c.get()).json();assert.equal(first.orders.length,1);
 assert.ok(!JSON.stringify(first).includes("private@example.test"));assert.ok(!JSON.stringify(first).includes(signature));
 const refund={...paid(),type:"refunded",date_refunded:1700000200,amount_refunded:100};
 assert.equal((await c.post(refund)).status,200);
 assert.equal((await (await c.get()).json()).orders[0].state,"refund_review_required");
 assert.equal((await c.post({...refund,date_refunded:1700000300,amount_refunded:1900})).status,200);
 assert.equal((await (await c.get()).json()).orders[0].state,"full_refund_reported");
});
test("HTTP storage outage returns generic retryable response without secrets",async t=>{
 const c=await serve(t,{storeOverride:{mode:"postgres",transact:async()=>{throw Error("private connection string")},close:async()=>{}}});
 const res=await c.post(paid());assert.equal(res.status,503);assert.deepEqual(await res.json(),{error:"Event storage unavailable"});
 assert.equal((await c.get("/orders/readiness")).status,503);
});
test("capacity warning, full rejection and duplicate acceptance at capacity",()=>{
 const s={audit:[],orderEvents:Array.from({length:ORDER_EVENT_LIMIT-1},(_,i)=>({eventId:"dummy"+i}))};
 assert.equal(orderCapacity(s).warning,true);const e=parseEvent(paid());
 ingestEvent(s,e);assert.equal(orderCapacity(s).full,true);assert.equal(ingestEvent(s,e).duplicate,true);
 assert.throws(()=>ingestEvent(s,parseEvent(paid("another"))),/Maximum retained/);
});
// Only use a disposable local CI database, never the production database URL.
const db=process.env.KIRW_ORDERS_TEST_DATABASE_URL;
test("PostgreSQL: committed event survives new connection pool and concurrent duplicates",{skip:!db},async t=>{
 const u=new URL(db);assert.ok(["localhost","127.0.0.1"].includes(u.hostname)&&u.pathname==="/kirw_orders_test","Disposable local test database required");
 const id="synthetic_"+randomUUID();const event=parseEvent(paid(id));
 const a=createAutomationStore({connectionString:db});
 const b=createAutomationStore({connectionString:db});
 try{const results=await Promise.all([a.transact(s=>ingestEvent(s,event)),b.transact(s=>ingestEvent(s,event))]);assert.equal(results.filter(x=>!x.duplicate).length,1);}
 finally{await Promise.all([a.close(),b.close()]);}
 const c=createAutomationStore({connectionString:db});try{assert.equal(await c.transact(s=>s.orderEvents.filter(e=>e.transactionId===id).length),1);}finally{await c.close();}
});
