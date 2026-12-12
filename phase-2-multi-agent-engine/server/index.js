import express from "express";
import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import crypto from "node:crypto";
import { createCreditRecoveryRouter } from "./credit-recovery.js";
import { createContentRouter } from "./content-engine.js";
import { createAutomationRouter } from "./automation-router.js";
import { buildCockpitOverview } from "./cockpit-overview.js";

dotenv.config();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const app = express();
app.use(express.json({limit:"8mb"}));
app.use((req,res,next)=>{res.setHeader("X-Content-Type-Options","nosniff");res.setHeader("X-Frame-Options","DENY");res.setHeader("Referrer-Policy","no-referrer");res.setHeader("Permissions-Policy","camera=(), microphone=(), geolocation=()");next();});
// Promote the tested Matrix UI; keep the original index and every existing API intact.
app.get("/", (req,res)=>res.sendFile(path.join(root,"public","matrix-next","index.html")));
app.get("/matrix-classic", (req,res)=>res.sendFile(path.join(root,"public","index.html")));
app.get("/matrix-classic/", (req,res)=>res.sendFile(path.join(root,"public","index.html")));
// Only allowlisted, same-origin graphics assets; no general node_modules access.
const graphicsAssets = new Map([
 ["three.module.js","three/build/three.module.js"],["three.core.js","three/build/three.core.js"],
 ["gsap.min.js","gsap/dist/gsap.min.js"],["echarts.min.js","echarts/dist/echarts.min.js"],
 ["three-LICENSE","three/LICENSE"],["gsap-LICENSE","gsap/LICENSE"],["echarts-LICENSE","echarts/LICENSE"],["echarts-NOTICE","echarts/NOTICE"]
]);
app.get("/quantum-assets/:asset",(req,res)=>{
 const asset=graphicsAssets.get(req.params.asset);
 if(!asset)return res.sendStatus(404);
 const file=path.resolve(root,"..","node_modules",asset);
 if(!fs.existsSync(file))return res.sendStatus(404);
 res.sendFile(file);
});
app.use(express.static(path.join(root, "public")));
const agents = JSON.parse(fs.readFileSync(path.join(root,"config","agents.json"),"utf8"));
const jobs = new Map();
const approvals = new Map();
const MAX_JOBS=100;
const MAX_RUNNING=2;
function getProviderConfig() { const rawKey=process.env.OPENAI_API_KEY || process.env.OPENAI_COMPAT_API_KEY || ""; const key=rawKey.trim().replace(/^[\"']|[\"']$/g,"").replace(/\s+/g,""); return {base:process.env.OPENAI_COMPAT_BASE_URL || "https://api.openai.com/v1",key,model:process.env.OPENAI_MODEL || process.env.OPENAI_COMPAT_MODEL || "gpt-4.1-mini"}; }
import { runWithFallback } from "./zero-budget.js";
import {legacyRoleDraft} from "./legacy-role-drafts.js";
// Hard zero-budget policy: never send a model request to an external provider.
// Existing fallback adapter remains available for a future explicitly authorized upgrade.
function freeOnly(){return true;}
async function callModel(systemPrompt,userPrompt){
 return runWithFallback({providers:[],systemPrompt,userPrompt,freeOnly:true});
}
// Read-only cinematic cockpit status; never returns owner tokens or private job details.
app.get("/api/cockpit/overview",(req,res)=>{res.setHeader("Cache-Control","no-store");res.json(buildCockpitOverview({registeredAgents:agents.length,queuedJobs:jobs.size}));});
app.get("/api/status",(req,res)=>{const cfg=getProviderConfig();res.json({ok:true,providerConnected:Boolean(cfg.key),providerActive:false,freeOnly:freeOnly(),providerModel:null,aiMode:"local-template",startupBudgetUsd:0,dailyAiBudgetUsd:0,externalAiCallsAllowed:false,approvalRequired:true,agents:agents.length,jobs:jobs.size,note:"Zero-budget lock: local templates only; no external AI, publishing, payment or spending actions enabled."});});
function ownerGuard(req,res,next){
 const secret=process.env.KIRW_OWNER_TOKEN;
 res.setHeader("Cache-Control","no-store");
 if(!secret){if(process.env.RENDER==="true"||process.env.NODE_ENV==="production")return res.status(503).json({error:"Owner access not configured"});return next();}
 const actual=Buffer.from(req.get("Authorization")||"");
 const expected=Buffer.from("Bearer "+secret);
 if(actual.length!==expected.length||!crypto.timingSafeEqual(actual,expected))return res.status(401).json({error:"Owner authorization required"});
 next();
}
app.use("/api/jobs",ownerGuard);
app.use("/api/run",ownerGuard);
app.use("/api/content",ownerGuard);
app.get("/api/agents",(req,res)=>res.json(agents.map(({id,name,purpose})=>({id,name,purpose}))));
app.get("/api/jobs",(req,res)=>res.json([...jobs.values()].sort((a,b)=>b.createdAt-a.createdAt)));
app.post("/api/run",async(req,res)=>{const {goal,evidence="",productContext=""}=req.body||{};if(!goal||typeof goal!=="string"||goal.length>4000)return res.status(400).json({error:"Provide a goal up to 4,000 characters."});if([...jobs.values()].filter(j=>j.status==="running").length>=MAX_RUNNING)return res.status(429).json({error:"Workflow capacity reached. Try again later."});if(jobs.size>=MAX_JOBS){const oldest=[...jobs.values()].find(j=>j.status!=="running");if(!oldest)return res.status(429).json({error:"Job capacity reached"});jobs.delete(oldest.id);approvals.delete(oldest.id);}const id=crypto.randomUUID();const job={id,goal,evidence:String(evidence).slice(0,8000),productContext:String(productContext).slice(0,8000),status:"running",createdAt:Date.now(),steps:[],approval:null};jobs.set(id,job);res.status(202).json({id,status:"running",message:"Workflow started. Check /api/jobs for results."});try{let carry="GOAL:\n"+goal+"\n\nUSER-PROVIDED EVIDENCE:\n"+job.evidence+"\n\nPRODUCT CONTEXT:\n"+job.productContext;for(const agent of agents){const result=legacyRoleDraft(agent.id,goal);job.steps.push({agentId:agent.id,agentName:agent.name,mode:result.mode,provider:result.provider,failures:result.failures,output:result.content});carry+="\n\n--- "+agent.name+" OUTPUT ---\n"+result.content;}job.status="awaiting_approval";job.approval={required:true,approved:false,message:"Human review required before any external publication or spending."};approvals.set(id,false);}catch(err){job.status="error";job.error="Workflow failed; inspect server diagnostics.";}});
app.post("/api/jobs/:id/approve",(req,res)=>{const job=jobs.get(req.params.id);if(!job)return res.status(404).json({error:"Job not found"});if(job.status!=="awaiting_approval")return res.status(409).json({error:"Job is not ready for approval"});job.approval={...job.approval,reviewed:true,approved:Boolean(req.body?.approved),reviewedAt:Date.now()};job.status=req.body?.approved?"reviewed":"changes_requested";approvals.set(job.id,Boolean(req.body?.approved));res.json({ok:true,status:job.status,note:"Review recorded only. No external action was taken."});});

app.get("/api/jobs/:id",(req,res)=>{const job=jobs.get(req.params.id);if(!job)return res.status(404).json({error:"Job not found"});res.json(job);});
// Additive Credit Command Center module; Phase 2 agent routes remain intact.
app.use("/api/credit", createCreditRecoveryRouter());
// Additive rights-aware faceless content module; existing Phase 2 and credit routes remain intact.
app.use("/api/content", createContentRouter({ callModel }));
app.get("/content", (req,res)=>res.sendFile(path.join(root,"public","content","index.html")));
app.get("/credit", (req,res)=>res.sendFile(path.join(root,"public","credit","index.html")));
app.get("/gold-rush",(req,res)=>res.sendFile(path.join(root,"public","gold-rush","index.html")));
app.use("/api/automation",createAutomationRouter({token:process.env.KIRW_OWNER_TOKEN||"",connectionString:process.env.KIRW_AUTOMATION_DATABASE_URL||"",researchEnabled:process.env.KIRW_PUBLIC_RESEARCH==="true",ollamaModel:process.env.KIRW_OLLAMA_MODEL||"",compatibleModel:process.env.KIRW_LOCAL_COMPAT_MODEL||"",ffmpegEnabled:process.env.KIRW_FFMPEG_ENABLED==="true",youtubeToken:process.env.KIRW_YOUTUBE_ACCESS_TOKEN||"",pinterestToken:process.env.KIRW_PINTEREST_ACCESS_TOKEN||"",payhipApiKey:process.env.KIRW_PAYHIP_API_KEY||"",payhipHookSecret:process.env.KIRW_PAYHIP_WEBHOOK_SECRET||"",payhipIngestionEnabled:process.env.KIRW_PAYHIP_INGESTION_ENABLED==="true",storageMetadata:{expiration:process.env.KIRW_DATABASE_EXPIRATION_DATE||"",lastBackup:process.env.KIRW_LAST_BACKUP_DATE||"",lastRestoreDrill:process.env.KIRW_LAST_RESTORE_DRILL_DATE||""}}));
app.get("/health",(req,res)=>res.json({ok:true,service:"kirw-ai-business-collective-phase-2",release:"8.13"}));
app.get("*",(req,res)=>res.sendFile(path.join(root,"public","index.html")));
const port=Number(process.env.PORT||3000);
const server=app.listen(port,"0.0.0.0",()=>console.log("KIRW Phase 2 running on port "+server.address().port));
