import express from "express";
import crypto from "node:crypto";
import {addSchedule,toggleSchedule,deleteSchedule,pause,execute,tick,status} from "./automation-core.js";
import {createAutomationStore} from "./automation-store.js";
import {claimEnrichment,finishEnrichment,enrich} from "./automation-orchestration.js";
import {poster,captions,soundtrack,renderPreview} from "./automation-production.js";
import {recordObservation} from "./automation-growth.js";
import {verifyYouTube} from "./automation-adapters.js";
import {readiness,reviewBuyer,exportArchive,findOutput,buyerPackage} from "./automation-packaging.js";
import {storefront,verifyPayhip,prepareListing,recordListingLink,retireListing,listingStatus} from "./automation-storefront.js";
import {platforms,prepareDistribution,distributionStatus,reviewDistribution,reportPosted,cancelDistribution} from "./automation-distribution.js";
import {executeSpecialists} from "./automation-specialists.js";
import {webhookEnabled,authenticateEvent,parseEvent,ingestEvent,orderStatus,orderCapacity} from "./automation-orders.js";
export function createAutomationRouter({token="",connectionString="",intervalMs=30000,researchEnabled=false,ollamaModel="",compatibleModel="",ffmpegEnabled=false,youtubeToken="",payhipApiKey="",payhipHookSecret="",payhipIngestionEnabled=false,storeOverride=null}={}){
 const router=express.Router(),store=storeOverride||createAutomationStore({connectionString});
 const hookConfig={apiKey:payhipApiKey,hookSecret:payhipHookSecret,durable:store.mode==="postgres"};
 const configured=()=>webhookEnabled(hookConfig);
 const enabled=()=>payhipIngestionEnabled===true&&Boolean(token)&&configured();
 // The webhook is authenticated separately from owner endpoints. No customer data in responses or logs.
 router.post("/webhooks/payhip/:secret",async(req,res)=>{res.setHeader("Cache-Control","no-store");if(!enabled())return res.status(503).json({error:"Order ingestion disabled"});if(!authenticateEvent(req.body,req.params.secret,hookConfig))return res.status(401).json({error:"Unauthorized event"});let event;try{event=parseEvent(req.body);}catch{return res.status(400).json({error:"Invalid event"});}try{await store.transact(s=>ingestEvent(s,event));return res.status(200).json({ok:true});}catch{return res.status(503).json({error:"Event storage unavailable"});}});
 router.use((req,res,next)=>{
  res.setHeader("Cache-Control","no-store");
  if(!token)return res.status(503).json({error:"Automation locked: configure KIRW_OWNER_TOKEN on the server."});
  const a=Buffer.from(req.get("Authorization")||""),b=Buffer.from("Bearer "+token);
  if(a.length!==b.length||!crypto.timingSafeEqual(a,b))return res.status(401).json({error:"Owner authorization required"});
  next();
 });
 const wrap=fn=>async(req,res)=>{try{const value=await store.transact(s=>fn(s,req));res.json(value);}catch(e){const message=String(e?.message||"");const known=/^(Invalid |Topic must|Maximum |Matching |Schedule not found|Master pause|Valid request key|Request key already)/.test(message);res.status(known?400:503).json({error:known?message:"Automation storage or execution unavailable."});}};
 router.get("/status",wrap(s=>({...status(s,store.mode),upgradeReadiness:{researchEnabled,localModelConfigured:Boolean(ollamaModel||compatibleModel),ffmpegEnabled,youtubeTokenConfigured:Boolean(youtubeToken),publishingEnabled:false},storefront,listings:listingStatus(s),platforms,distribution:distributionStatus(s),orderIngestion:{enabled:enabled(),configured:configured(),durable:hookConfig.durable,databaseReachable:hookConfig.durable,capacity:orderCapacity(s)},orders:orderStatus(s)})));
 router.get("/orders/readiness",wrap(s=>({enabled:enabled(),configured:configured(),durable:hookConfig.durable,databaseReachable:hookConfig.durable,capacity:orderCapacity(s),liveEventVerified:false})));
 router.post("/pause",wrap((s,req)=>{pause(s,req.body?.paused);return status(s,store.mode)}));
 router.post("/schedules",wrap((s,req)=>addSchedule(s,req.body||{})));
 router.patch("/schedules/:id",wrap((s,req)=>toggleSchedule(s,req.params.id,req.body?.enabled)));
 router.delete("/schedules/:id",wrap((s,req)=>{deleteSchedule(s,req.params.id);return {ok:true}}));
 router.post("/run",wrap((s,req)=>{const {outputs,...result}=execute(s,req.body||{});return result;}));
 router.get("/runs/:id",wrap((s,req)=>{const run=s.runs.find(x=>x.id===req.params.id);if(!run)throw Error("Invalid run ID");return run;}));
 router.get("/runs/:id/:division/specialists",wrap((s,req)=>{const {out}=findOutput(s,req.params.id,req.params.division);return executeSpecialists(out,s);}));
 router.get("/runs/:id/:division/package",wrap((s,req)=>readiness(s,req.params.id,req.params.division)));
 router.get("/runs/:id/:division/buyer-preview",wrap((s,req)=>{const {out}=findOutput(s,req.params.id,req.params.division);return buyerPackage(out);}));
 router.post("/runs/:id/:division/review-package",wrap((s,req)=>reviewBuyer(s,req.params.id,req.params.division,req.body)));
 router.get("/runs/:id/:division/archive/:kind",async(req,res)=>{try{const z=await store.transact(s=>exportArchive(s,req.params.id,req.params.division,req.params.kind));res.attachment(z.name).type("application/zip").send(z.bytes);}catch(e){const m=String(e?.message||"");res.status(m.startsWith("Invalid ")?400:503).json({error:m.startsWith("Invalid ")?m:"Archive unavailable"});}});
 router.get("/accounts/payhip",async(req,res)=>res.json(await verifyPayhip({apiKey:payhipApiKey})));
 router.post("/store/listings",wrap((s,req)=>prepareListing(s,req.body)));
 router.post("/store/listings/:id/link",wrap((s,req)=>recordListingLink(s,req.params.id,req.body)));
 router.post("/store/listings/:id/retire",wrap((s,req)=>retireListing(s,req.params.id)));
 router.post("/distribution",wrap((s,req)=>prepareDistribution(s,req.body)));
 router.post("/distribution/:id/review",wrap((s,req)=>reviewDistribution(s,req.params.id,req.body)));
 router.post("/distribution/:id/posted",wrap((s,req)=>reportPosted(s,req.params.id,req.body)));
 router.post("/distribution/:id/cancel",wrap((s,req)=>cancelDistribution(s,req.params.id)));
 router.post("/observations",wrap((s,req)=>recordObservation(s,req.body)));
 router.get("/accounts/youtube",async(req,res)=>{res.json(await verifyYouTube({token:youtubeToken}));});
 router.get("/runs/:id/:division/media/:asset",async(req,res)=>{try{const p=await store.transact(s=>s.runs.find(r=>r.id===req.params.id)?.outputs.find(o=>o.id===req.params.division)?.production||null);if(!p)return res.status(404).json({error:"Media plan not found"});const asset=req.params.asset;let data,type;if(asset==="poster.svg"){data=poster(p);type="image/svg+xml";}else if(asset==="captions.vtt"){data=captions(p);type="text/vtt";}else if(asset==="soundtrack.wav"){data=soundtrack();type="audio/wav";}else if(asset==="preview.mp4"){data=await renderPreview(p,{enabled:ffmpegEnabled});type="video/mp4";}else return res.status(404).json({error:"Unknown asset"});res.attachment(asset).type(type).send(data);}catch{res.status(503).json({error:"Media unavailable; optional FFmpeg requires configured runtime."});}});
 let busy=false;
 // No scheduling without owner token. Master pause defaults true; no external actions are available.
 const timer=token?setInterval(async()=>{if(busy)return;busy=true;try{await store.transact(s=>tick(s));if(researchEnabled||ollamaModel||compatibleModel){const claim=await store.transact(s=>claimEnrichment(s));if(claim){let result;try{result=await enrich(claim,{researchEnabled,ollamaModel,compatibleModel});}catch{result={error:true};}await store.transact(s=>finishEnrichment(s,claim,result));}}}catch{console.error("Automation tick failed; will retry on next interval");}finally{busy=false;}},intervalMs):null;
 timer?.unref();
 router.close=async()=>{if(timer)clearInterval(timer);await store.close();};
 return router;
}
