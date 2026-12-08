import express from "express";
import crypto from "node:crypto";
import {addSchedule,toggleSchedule,deleteSchedule,pause,execute,tick,status} from "./automation-core.js";
import {createAutomationStore} from "./automation-store.js";
export function createAutomationRouter({token="",connectionString="",intervalMs=30000}={}){
 const router=express.Router(),store=createAutomationStore({connectionString});
 router.use((req,res,next)=>{
  res.setHeader("Cache-Control","no-store");
  if(!token)return res.status(503).json({error:"Automation locked: configure KIRW_OWNER_TOKEN on the server."});
  const a=Buffer.from(req.get("Authorization")||""),b=Buffer.from("Bearer "+token);
  if(a.length!==b.length||!crypto.timingSafeEqual(a,b))return res.status(401).json({error:"Owner authorization required"});
  next();
 });
 const wrap=fn=>async(req,res)=>{try{const value=await store.transact(s=>fn(s,req));res.json(value);}catch(e){const message=String(e?.message||"");const known=/^(Invalid |Topic must|Maximum |Matching |Schedule not found|Master pause|Valid request key|Request key already)/.test(message);res.status(known?400:503).json({error:known?message:"Automation storage or execution unavailable."});}};
 router.get("/status",wrap(s=>status(s,store.mode)));
 router.post("/pause",wrap((s,req)=>{pause(s,req.body?.paused);return status(s,store.mode)}));
 router.post("/schedules",wrap((s,req)=>addSchedule(s,req.body||{})));
 router.patch("/schedules/:id",wrap((s,req)=>toggleSchedule(s,req.params.id,req.body?.enabled)));
 router.delete("/schedules/:id",wrap((s,req)=>{deleteSchedule(s,req.params.id);return {ok:true}}));
 router.post("/run",wrap((s,req)=>{const {outputs,...result}=execute(s,req.body||{});return result;}));
 router.get("/runs/:id",wrap((s,req)=>{const run=s.runs.find(x=>x.id===req.params.id);if(!run)throw Error("Invalid run ID");return run;}));
 let busy=false;
 // No scheduling without owner token. Master pause defaults true; no external actions are available.
 const timer=token?setInterval(async()=>{if(busy)return;busy=true;try{await store.transact(s=>tick(s));}catch{console.error("Automation tick failed; will retry on next interval");}finally{busy=false;}},intervalMs):null;
 timer?.unref();
 router.close=async()=>{if(timer)clearInterval(timer);await store.close();};
 return router;
}
