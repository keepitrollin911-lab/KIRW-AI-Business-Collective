import express from "express";
import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import crypto from "node:crypto";
import { createCreditRecoveryRouter } from "./credit-recovery.js";
import { createContentRouter } from "./content-engine.js";

dotenv.config();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const app = express();
app.use(express.json({limit:"8mb"}));
app.use((req,res,next)=>{res.setHeader("X-Content-Type-Options","nosniff");res.setHeader("X-Frame-Options","DENY");res.setHeader("Referrer-Policy","no-referrer");res.setHeader("Permissions-Policy","camera=(), microphone=(), geolocation=()");next();});
app.use(express.static(path.join(root, "public")));
const agents = JSON.parse(fs.readFileSync(path.join(root,"config","agents.json"),"utf8"));
const jobs = new Map();
const approvals = new Map();
const MAX_JOBS=100;
const MAX_RUNNING=2;
function getProviderConfig() { const rawKey=process.env.OPENAI_API_KEY || process.env.OPENAI_COMPAT_API_KEY || ""; const key=rawKey.trim().replace(/^[\"']|[\"']$/g,"").replace(/\s+/g,""); return {base:process.env.OPENAI_COMPAT_BASE_URL || "https://api.openai.com/v1",key,model:process.env.OPENAI_MODEL || process.env.OPENAI_COMPAT_MODEL || "gpt-4.1-mini"}; }
import { runWithFallback } from "./zero-budget.js";
import { createBudget } from "./budget.js";
const budget=createBudget({file:process.env.KIRW_BUDGET_FILE,enabled:process.env.ALLOW_PAID_AI==="true"&&process.env.KIRW_BUDGET_DURABLE==="true"&&Boolean(process.env.KIRW_OWNER_TOKEN)});
function freeOnly(){return budget.status().availableTodayCents<10;}
async function callModel(systemPrompt,userPrompt){
 const cfg=getProviderConfig();
 if(!process.env.KIRW_OWNER_TOKEN)return runWithFallback({providers:[],systemPrompt,userPrompt,freeOnly:true});
 const providers=[{...cfg,name:"primary",free:false}];
 for(const n of [1,2,3]){
 const prefix="FREE_AI_"+n+"_";
 if(process.env[prefix+"CONFIRMED_FREE"]==="true" && process.env[prefix+"BASE_URL"] && process.env[prefix+"MODEL"])providers.push({name:"free-"+n,free:true,base:process.env[prefix+"BASE_URL"],model:process.env[prefix+"MODEL"],key:process.env[prefix+"KEY"]});
 }
 return runWithFallback({providers,systemPrompt,userPrompt,freeOnly:freeOnly(),reservePaid:budget.reserve});
}
app.get("/api/status",(req,res)=>{const cfg=getProviderConfig();res.json({ok:true,providerConnected:Boolean(cfg.key),freeOnly:freeOnly(),providerModel:cfg.key?cfg.model:null,approvalRequired:process.env.APPROVAL_REQUIRED!=="false",agents:agents.length,jobs:jobs.size,note:"No publishing, payment, or external account actions are enabled."});});
function ownerGuard(req,res,next){
 const secret=process.env.KIRW_OWNER_TOKEN;
 if(!secret)return next();
 const actual=Buffer.from(req.get("Authorization")||"");
 const expected=Buffer.from("Bearer "+secret);
 if(actual.length!==expected.length||!crypto.timingSafeEqual(actual,expected))return res.status(401).json({error:"Owner authorization required"});
 next();
}
app.use("/api/budget",(req,res,next)=>{if(!process.env.KIRW_OWNER_TOKEN)return res.status(403).json({error:"Owner authentication must be configured"});return ownerGuard(req,res,next)});
app.get("/api/budget",(req,res)=>res.json(budget.status()));
app.post("/api/budget/approve",(req,res)=>{try{if(req.body?.confirm!==true)throw Error("Explicit approval required");res.json(budget.approve(req.body.cents))}catch(e){res.status(400).json({error:e.message})}});
app.post("/api/budget/external",(req,res)=>{try{if(req.body?.confirm!==true)throw Error("Explicit confirmation required");res.json(budget.recordExternal(req.body.cents))}catch(e){res.status(400).json({error:e.message})}});
app.use("/api/jobs",ownerGuard);
app.use("/api/run",ownerGuard);
app.use("/api/content",ownerGuard);
app.get("/api/agents",(req,res)=>res.json(agents.map(({id,name,purpose})=>({id,name,purpose}))));
app.get("/api/jobs",(req,res)=>res.json([...jobs.values()].sort((a,b)=>b.createdAt-a.createdAt)));
app.post("/api/run",async(req,res)=>{const {goal,evidence="",productContext=""}=req.body||{};if(!goal||typeof goal!=="string"||goal.length>4000)return res.status(400).json({error:"Provide a goal up to 4,000 characters."});if([...jobs.values()].filter(j=>j.status==="running").length>=MAX_RUNNING)return res.status(429).json({error:"Workflow capacity reached. Try again later."});if(jobs.size>=MAX_JOBS){const oldest=[...jobs.values()].find(j=>j.status!=="running");if(!oldest)return res.status(429).json({error:"Job capacity reached"});jobs.delete(oldest.id);approvals.delete(oldest.id);}const id=crypto.randomUUID();const job={id,goal,evidence:String(evidence).slice(0,8000),productContext:String(productContext).slice(0,8000),status:"running",createdAt:Date.now(),steps:[],approval:null};jobs.set(id,job);res.status(202).json({id,status:"running",message:"Workflow started. Check /api/jobs for results."});try{let carry="GOAL:\n"+goal+"\n\nUSER-PROVIDED EVIDENCE:\n"+job.evidence+"\n\nPRODUCT CONTEXT:\n"+job.productContext;for(const agent of agents){const result=await callModel(agent.prompt,carry);job.steps.push({agentId:agent.id,agentName:agent.name,mode:result.mode,provider:result.provider,failures:result.failures,output:result.content});carry+="\n\n--- "+agent.name+" OUTPUT ---\n"+result.content;}job.status="awaiting_approval";job.approval={required:process.env.APPROVAL_REQUIRED!=="false",approved:false,message:"Human review required before any external publication or spending."};approvals.set(id,false);}catch(err){job.status="error";job.error="Workflow failed; inspect server diagnostics.";}});
app.post("/api/jobs/:id/approve",(req,res)=>{const job=jobs.get(req.params.id);if(!job)return res.status(404).json({error:"Job not found"});if(job.status!=="awaiting_approval")return res.status(409).json({error:"Job is not ready for approval"});job.approval={...job.approval,reviewed:true,approved:Boolean(req.body?.approved),reviewedAt:Date.now()};job.status=req.body?.approved?"reviewed":"changes_requested";approvals.set(job.id,Boolean(req.body?.approved));res.json({ok:true,status:job.status,note:"Review recorded only. No external action was taken."});});

app.get("/api/jobs/:id",(req,res)=>{const job=jobs.get(req.params.id);if(!job)return res.status(404).json({error:"Job not found"});res.json(job);});
// Additive Credit Command Center module; Phase 2 agent routes remain intact.
app.use("/api/credit", createCreditRecoveryRouter());
// Additive rights-aware faceless content module; existing Phase 2 and credit routes remain intact.
app.use("/api/content", createContentRouter({ callModel }));
app.get("/content", (req,res)=>res.sendFile(path.join(root,"public","content","index.html")));
app.get("/credit", (req,res)=>res.sendFile(path.join(root,"public","credit","index.html")));
app.get("/gold-rush",(req,res)=>res.sendFile(path.join(root,"public","gold-rush","index.html")));
app.get("/health",(req,res)=>res.json({ok:true,service:"kirw-ai-business-collective-phase-2"}));
app.get("*",(req,res)=>res.sendFile(path.join(root,"public","index.html")));
const port=Number(process.env.PORT||3000);
app.listen(port,"0.0.0.0",()=>console.log("KIRW Phase 2 running on port "+port));
