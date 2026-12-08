import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import pg from "pg";
import {createAutomationStore} from "../server/automation-store.js";
import {parseEvent,ingestEvent,orderStatus} from "../server/automation-orders.js";

const db=process.env.KIRW_ORDERS_TEST_DATABASE_URL;
test("PostgreSQL logical recovery drill preserves order and refund history and deduplication", {skip:!db}, async ()=>{
 const u=new URL(db);
 assert.ok(["localhost","127.0.0.1"].includes(u.hostname)&&u.pathname==="/kirw_orders_test"&&u.username==="kirw_test","Disposable local CI database required");
 assert.equal(u.search,"","Unexpected test database options");
 const suffix=randomUUID().replaceAll("-","");
 const schemas=["recovery_source_"+suffix,"recovery_target_"+suffix];
 const admin=new pg.Client({connectionString:db});
 const scoped=name=>{const url=new URL(db);url.searchParams.set("options","-c search_path="+name);return url.toString()};
 let source,target;
 await admin.connect();
 try {
  for(const name of schemas)await admin.query('CREATE SCHEMA "'+name+'"');
  source=createAutomationStore({connectionString:scoped(schemas[0])});
  const paid=parseEvent({id:"synthetic_recovery",type:"paid",price:1900,currency:"USD",date:1700000000,items:[{product_key:"test_product",quantity:1}]});
  const refund=parseEvent({id:"synthetic_recovery",type:"refunded",price:1900,currency:"USD",date_refunded:1700000100,amount_refunded:100,items:[{product_key:"test_product",quantity:1}]});
  await source.transact(s=>{ingestEvent(s,paid);ingestEvent(s,refund)});
  await source.close();source=null;
  const snapshot=(await admin.query('SELECT state::text AS snapshot FROM "'+schemas[0]+'".kirw_automation_state WHERE id=1')).rows[0].snapshot;
  const expected=JSON.parse(snapshot);
  target=createAutomationStore({connectionString:scoped(schemas[1])});
  await target.transact(s=>assert.equal((s.orderEvents||[]).length,0));
  await target.close();target=null;
  await admin.query('UPDATE "'+schemas[1]+'".kirw_automation_state SET state=$1::jsonb WHERE id=1',[snapshot]);
  target=createAutomationStore({connectionString:scoped(schemas[1])});
  await target.transact(s=>{
   assert.deepEqual(s,expected);
   assert.equal(orderStatus(s)[0].state,"refund_review_required");
   assert.equal(ingestEvent(s,paid).duplicate,true);
   assert.equal(ingestEvent(s,refund).duplicate,true);
   assert.equal(s.orderEvents.length,2);
  });
 }finally{
  try {if(source)await source.close();if(target)await target.close();
   for(const name of schemas)await admin.query('DROP SCHEMA IF EXISTS "'+name+'" CASCADE');
  }finally{await admin.end()}
 }
});
