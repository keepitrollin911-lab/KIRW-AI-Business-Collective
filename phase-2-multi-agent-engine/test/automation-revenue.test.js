import test from "node:test";
import assert from "node:assert/strict";
import {parseEvent,ingestEvent} from "../server/automation-orders.js";
import {revenueReport} from "../server/automation-revenue.js";
import {createAutomationRouter} from "../server/automation-router.js";
import express from "express";
const paid=(id,currency="USD",price=1900)=>({id,currency,price,type:"paid",date:1700000000,items:[{product_key:"p",quantity:1}]});
const refund=(p,amount)=>({...p,type:"refunded",date_refunded:1700100000,amount_refunded:amount});
const add=(s,...rows)=>rows.forEach(x=>ingestEvent(s,parseEvent(x)));
test("empty report does not imply verified zero cash or profit",()=>{
 const r=revenueReport({audit:[]});assert.deepEqual(r.currencies,[]);assert.equal(r.verifiedPayouts,null);assert.equal(r.profit,null);assert.equal(r.ingestionEnabled,false);
});
test("currency segregation, full-refund deduplication, cohorts and owner observations remain separate",()=>{
 const s={audit:[],observations:[{grossCents:999999}]},p=paid("a"),q=paid("b","EUR",1200);
 add(s,p,p,refund(p,1900),refund(p,1900),q);
 const r=revenueReport(s),usd=r.currencies.find(x=>x.currency==="USD"),eur=r.currencies.find(x=>x.currency==="EUR");
 assert.equal(usd.paidOrders,1);assert.equal(usd.reportedGrossMinor,1900);assert.equal(usd.reportedFullRefundMinor,1900);assert.equal(usd.resolvedSubtotalMinor,0);
 assert.equal(eur.resolvedSubtotalMinor,1200);assert.equal(r.dailyPurchaseCohorts.length,2);assert.equal(r.dailyPurchaseCohorts[0].date,"2023-11-14");assert.equal(r.ownerObservationCount,1);
});
test("partial, conflicting and refund-only orders do not inflate resolved subtotal",()=>{
 const s={audit:[]},p=paid("a"),q=paid("b"),z=paid("c");
 add(s,p,refund(p,100),q,{...q,price:2000},refund(z,1900));
 const r=revenueReport(s);assert.equal(r.reviewCount,3);assert.equal(r.currencies[0].reportedGrossMinor,1900);assert.equal(r.currencies[0].resolvedSubtotalMinor,0);assert.equal(r.currencies[0].unresolvedOrders,1);assert.equal(r.currencies[0].reportedFullRefundMinor,0);
 add(s,z);const next=revenueReport(s);assert.equal(next.reviewCount,2);assert.equal(next.currencies[0].reportedFullRefundMinor,1900);
});
test("revenue endpoint requires owner authorization",async t=>{
 const router=createAutomationRouter({token:"test-owner",intervalMs:3600000});
 const app=express();app.use("/api/automation",router);
 const server=await new Promise(resolve=>{const s=app.listen(0,"127.0.0.1",()=>resolve(s));});
 t.after(async()=>{server.closeAllConnections?.();await new Promise(resolve=>server.close(resolve));await router.close();});
 const url="http://127.0.0.1:"+server.address().port+"/api/automation/revenue";
 assert.equal((await fetch(url)).status,401);const response=await fetch(url,{headers:{Authorization:"Bearer test-owner"}});assert.equal(response.status,200);assert.equal(response.headers.get("cache-control"),"no-store");const data=await response.json();assert.equal(data.verifiedPayouts,null);assert.equal(data.durable,false);
});
