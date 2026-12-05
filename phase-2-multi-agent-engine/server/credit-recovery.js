import express from "express";
import crypto from "node:crypto";
import pg from "pg";
const { Pool } = pg;
const router = express.Router();
let pool;
let schemaPromise;
const failedLogins = new Map();
const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(["application/pdf","image/jpeg","image/png"]);

export const WORKFLOW_TASKS = [
 {key:"FTC_REPORT",title:"Create and save FTC Identity Theft Report",description:"Complete IdentityTheft.gov truthfully and save the report and recovery plan.",approval:false},
 {key:"SECURITY_FREEZE",title:"Confirm all three credit freezes and fraud alert",description:"Record confirmation from Equifax, Experian, and TransUnion. Manage freezes directly with each bureau.",approval:false},
 {key:"REPORTS_UPLOAD",title:"Upload the three current credit reports",description:"Upload original Equifax, Experian, and TransUnion reports to the encrypted document vault.",approval:false},
 {key:"REPORT_REVIEW",title:"Review report entries and identify possible inaccuracies",description:"Compare ownership, balances, status, dates, inquiries, and personal information. Flags are leads, not proof.",approval:false},
 {key:"ITEM_CLASSIFICATION",title:"Classify each negative item",description:"Mark each item as identity theft, inaccurate, legitimate, or unresolved. Do not dispute an accurate debt solely because it is negative.",approval:true},
 {key:"DRAFT_PACKAGE",title:"Prepare evidence-based dispute drafts",description:"Prepare only the procedure supported by the facts and evidence. No letter is sent automatically.",approval:true},
 {key:"MANUAL_SUBMISSION",title:"Review and manually submit approved correspondence",description:"You personally verify, sign, and submit through the recipient's official channel. The app does not send disputes.",approval:true},
 {key:"RESPONSE_TRACKING",title:"Record responses and compare updated reports",description:"Upload responses, record delivery dates, and verify claimed corrections against a fresh report.",approval:false}
];

export function validateCaseTitle(title) {
 return typeof title==="string" && title.trim().length>=2 && title.trim().length<=80;
}
export function validateDocumentPayload(payload) {
 if(!payload || typeof payload!=="object") return {ok:false,error:"Choose a document to upload."};
 const filename=typeof payload.filename==="string"?payload.filename.trim():"";
 const mimeType=payload.mimeType, base64=payload.base64;
 if(!filename || filename.length>180 || filename.includes("/") || filename.includes("\\") || filename.includes("\0")) return {ok:false,error:"Invalid file name."};
 if(!ALLOWED_MIME_TYPES.has(mimeType)) return {ok:false,error:"Only PDF, JPG, and PNG documents are accepted."};
 if(typeof base64!=="string" || base64.length>Math.ceil(MAX_DOCUMENT_BYTES*4/3)+8 || !/^[A-Za-z0-9+/]*={0,2}$/.test(base64)) return {ok:false,error:"Invalid or oversized file data."};
 const bytes=Buffer.from(base64,"base64");
 const signatureOk = mimeType==="application/pdf" ? bytes.subarray(0,5).toString()==="%PDF-" : mimeType==="image/jpeg" ? bytes[0]===0xff && bytes[1]===0xd8 && bytes[2]===0xff : bytes.subarray(0,8).toString("hex")==="89504e470d0a1a0a";
 if(!signatureOk) return {ok:false,error:"File contents do not match the selected document type."};
 if(!bytes.length || bytes.length>MAX_DOCUMENT_BYTES || bytes.toString("base64").replace(/=+$/,"")!==base64.replace(/=+$/,"")) return {ok:false,error:"The file is empty, invalid, or larger than 5 MB."};
 return {ok:true,filename:filename.replace(/[^A-Za-z0-9._ -]/g,"_"),mimeType,bytes};
}
function getPool() {
 if(!process.env.DATABASE_URL) return null;
 if(!pool) pool=new Pool({connectionString:process.env.DATABASE_URL,ssl:process.env.DATABASE_SSL==="true"?{rejectUnauthorized:false}:undefined,max:5,idleTimeoutMillis:30000,connectionTimeoutMillis:5000});
 return pool;
}
async function ensureSchema() {
 if(schemaPromise) return schemaPromise;
 const db=getPool();
 if(!db) throw new Error("DATABASE_NOT_CONFIGURED");
 const statements = [
 "CREATE TABLE IF NOT EXISTS credit_recovery_cases (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), title varchar(80) NOT NULL, status varchar(24) NOT NULL DEFAULT 'active', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now())",
 "CREATE TABLE IF NOT EXISTS credit_workflow_runs (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), case_id uuid NOT NULL REFERENCES credit_recovery_cases(id) ON DELETE CASCADE, request_key varchar(100) NOT NULL, status varchar(24) NOT NULL DEFAULT 'active', created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(case_id,request_key))",
 "CREATE TABLE IF NOT EXISTS credit_tasks (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), case_id uuid NOT NULL REFERENCES credit_recovery_cases(id) ON DELETE CASCADE, run_id uuid REFERENCES credit_workflow_runs(id) ON DELETE SET NULL, task_key varchar(48) NOT NULL, title varchar(160) NOT NULL, description text NOT NULL, status varchar(32) NOT NULL DEFAULT 'pending', requires_approval boolean NOT NULL DEFAULT false, sort_order integer NOT NULL DEFAULT 0, completion_note varchar(1000), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now())",
 "CREATE INDEX IF NOT EXISTS credit_tasks_case_idx ON credit_tasks(case_id,sort_order)",
 "CREATE TABLE IF NOT EXISTS credit_documents (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), case_id uuid NOT NULL REFERENCES credit_recovery_cases(id) ON DELETE CASCADE, filename varchar(180) NOT NULL, mime_type varchar(80) NOT NULL, byte_size integer NOT NULL, iv bytea NOT NULL, auth_tag bytea NOT NULL, ciphertext bytea NOT NULL, created_at timestamptz NOT NULL DEFAULT now())",
 "CREATE TABLE IF NOT EXISTS credit_approvals (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), case_id uuid NOT NULL REFERENCES credit_recovery_cases(id) ON DELETE CASCADE, task_id uuid NOT NULL REFERENCES credit_tasks(id) ON DELETE CASCADE, decision varchar(32) NOT NULL, note varchar(1000) NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now())",
 "CREATE TABLE IF NOT EXISTS credit_audit_logs (id bigserial PRIMARY KEY, case_id uuid NOT NULL REFERENCES credit_recovery_cases(id) ON DELETE CASCADE, actor varchar(40) NOT NULL DEFAULT 'owner', action varchar(80) NOT NULL, details jsonb NOT NULL DEFAULT '{}'::jsonb, created_at timestamptz NOT NULL DEFAULT now())",
 "CREATE INDEX IF NOT EXISTS credit_audit_case_idx ON credit_audit_logs(case_id,created_at DESC)"
 ];
 schemaPromise=(async()=>{for(const sql of statements) await db.query(sql);return true;})().catch(err=>{schemaPromise=null;throw err;});
 return schemaPromise;
}
function encryptionKey() {
 const raw=process.env.KIRW_DOCUMENT_ENCRYPTION_KEY||"";
 if(!raw) return null;
 try {const key=Buffer.from(raw,"base64");return key.length===32?key:null;} catch{return null;}
}
function encryptDocument(bytes) {
 const key=encryptionKey();if(!key)throw new Error("DOCUMENT_KEY_NOT_CONFIGURED");
 const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv("aes-256-gcm",key,iv);
 return {iv,authTag:cipher.getAuthTag(),ciphertext:Buffer.concat([cipher.update(bytes),cipher.final()])};
}
function decryptDocument(doc) {
 const key=encryptionKey();if(!key)throw new Error("DOCUMENT_KEY_NOT_CONFIGURED");
 const decipher=crypto.createDecipheriv("aes-256-gcm",key,doc.iv);decipher.setAuthTag(doc.auth_tag);
 return Buffer.concat([decipher.update(doc.ciphertext),decipher.final()]);
}
function safeEqual(a,b) {
 const left=Buffer.from(String(a||"")),right=Buffer.from(String(b||""));
 return left.length===right.length && left.length>0 && crypto.timingSafeEqual(left,right);
}
async function audit(db,caseId,action,details={}) {
 await db.query("INSERT INTO credit_audit_logs(case_id,action,details) VALUES($1,$2,$3::jsonb)",[caseId,action,JSON.stringify(details)]);
}
function asyncRoute(fn) {
 return (req,res,next)=>Promise.resolve(fn(req,res,next)).catch(err=>{
  console.error("credit_recovery_request_failed",String(err?.code||err?.message||"UNKNOWN").slice(0,80));
  if(!res.headersSent)res.status(500).json({error:"The request could not be completed. Check configuration and server logs."});
 });
}
router.get("/health",asyncRoute(async(req,res)=>{
 let databaseReachable=false;
 if(getPool()){try{await getPool().query("SELECT 1");databaseReachable=true;}catch{}}
 const adminAuthConfigured=Boolean(process.env.KIRW_ADMIN_TOKEN&&process.env.KIRW_ADMIN_TOKEN.length>=32);
 const documentEncryptionConfigured=Boolean(encryptionKey()),databaseConfigured=Boolean(process.env.DATABASE_URL);
 res.json({ok:true,databaseConfigured,databaseReachable,adminAuthConfigured,documentEncryptionConfigured,ready:databaseReachable&&adminAuthConfigured&&documentEncryptionConfigured});
}));
router.post("/session",(req,res)=>{
 const expected=process.env.KIRW_ADMIN_TOKEN||"";
 if(expected.length<32)return res.status(503).json({error:"Admin access is not configured. Set KIRW_ADMIN_TOKEN in Render."});
 const ip=req.ip||"unknown",attempt=failedLogins.get(ip)||{count:0,until:0};
 if(attempt.until>Date.now()&&attempt.count>=10)return res.status(429).json({error:"Too many attempts. Wait 15 minutes and try again."});
 if(!safeEqual(req.body?.token,expected)){
  const next=attempt.until>Date.now()?attempt:{count:0,until:Date.now()+15*60*1000};next.count++;failedLogins.set(ip,next);
  return res.status(401).json({error:"Access token was not accepted."});
 }
 failedLogins.delete(ip);res.json({ok:true,session:"valid"});
});
router.use(asyncRoute(async(req,res,next)=>{
 if(req.path==="/health"||req.path==="/session")return next();
 const expected=process.env.KIRW_ADMIN_TOKEN||"",supplied=(req.headers.authorization||"").replace(/^Bearer\s+/i,"");
 if(expected.length<32||!safeEqual(supplied,expected))return res.status(401).json({error:"Sign in to access the Credit Command Center."});
 if(!getPool())return res.status(503).json({error:"Persistent database is not configured. No case or document data has been accepted."});
 await ensureSchema();next();
}));
router.get("/cases",asyncRoute(async(req,res)=>{
 const result=await getPool().query("SELECT id,title,status,created_at,updated_at FROM credit_recovery_cases ORDER BY updated_at DESC");res.json({cases:result.rows});
}));
router.post("/cases",asyncRoute(async(req,res)=>{
 const title=req.body?.title;if(!validateCaseTitle(title))return res.status(400).json({error:"Case title must be 2–80 characters."});
 const db=getPool(),result=await db.query("INSERT INTO credit_recovery_cases(title) VALUES($1) RETURNING id,title,status,created_at,updated_at",[title.trim()]);
 await audit(db,result.rows[0].id,"case_created",{});res.status(201).json({case:result.rows[0]});
}));
router.get("/cases/:caseId",asyncRoute(async(req,res)=>{
 const result=await getPool().query("SELECT id,title,status,created_at,updated_at FROM credit_recovery_cases WHERE id=$1",[req.params.caseId]);
 if(!result.rowCount)return res.status(404).json({error:"Case not found."});res.json({case:result.rows[0]});
}));
router.post("/cases/:caseId/go",asyncRoute(async(req,res)=>{
 const db=getPool(),caseId=req.params.caseId,exists=await db.query("SELECT id FROM credit_recovery_cases WHERE id=$1",[caseId]);
 if(!exists.rowCount)return res.status(404).json({error:"Case not found."});
 const requestKey=String(req.body?.requestKey||crypto.randomUUID()).slice(0,100),client=await db.connect();
 try{
  await client.query("BEGIN");
  const inserted=await client.query("INSERT INTO credit_workflow_runs(case_id,request_key) VALUES($1,$2) ON CONFLICT(case_id,request_key) DO NOTHING RETURNING id",[caseId,requestKey]);
  let runId=inserted.rows[0]?.id;
  if(runId){
   for(let i=0;i<WORKFLOW_TASKS.length;i++){const t=WORKFLOW_TASKS[i];await client.query("INSERT INTO credit_tasks(case_id,run_id,task_key,title,description,requires_approval,sort_order) VALUES($1,$2,$3,$4,$5,$6,$7)",[caseId,runId,t.key,t.title,t.description,t.approval,i+1]);}
   await client.query("UPDATE credit_recovery_cases SET updated_at=now() WHERE id=$1",[caseId]);
   await client.query("INSERT INTO credit_audit_logs(case_id,action,details) VALUES($1,'recovery_workflow_started',$2::jsonb)",[caseId,JSON.stringify({runId,taskCount:WORKFLOW_TASKS.length})]);
  }else{const prior=await client.query("SELECT id FROM credit_workflow_runs WHERE case_id=$1 AND request_key=$2",[caseId,requestKey]);runId=prior.rows[0].id;}
  const tasks=await client.query("SELECT id,task_key,title,description,status,requires_approval,sort_order,created_at FROM credit_tasks WHERE run_id=$1 ORDER BY sort_order",[runId]);
  await client.query("COMMIT");res.status(inserted.rowCount?201:200).json({runId,tasks:tasks.rows,idempotent:!inserted.rowCount,note:"GO created a guided recovery checklist. It does not contact bureaus, submit disputes, or make legal declarations."});
 }catch(err){await client.query("ROLLBACK");throw err;}finally{client.release();}
}));
router.get("/cases/:caseId/tasks",asyncRoute(async(req,res)=>{
 const result=await getPool().query("SELECT id,task_key,title,description,status,requires_approval,sort_order,completion_note,created_at,updated_at FROM credit_tasks WHERE case_id=$1 ORDER BY sort_order,created_at",[req.params.caseId]);res.json({tasks:result.rows});
}));
router.patch("/tasks/:taskId",asyncRoute(async(req,res)=>{
 const allowed=new Set(["pending","in_progress","blocked","completed"]),status=req.body?.status;
 if(!allowed.has(status))return res.status(400).json({error:"Unsupported task status."});
 const note=String(req.body?.note||"").slice(0,1000),db=getPool();
 const current=await db.query("SELECT id,case_id,requires_approval FROM credit_tasks WHERE id=$1",[req.params.taskId]);
 if(!current.rowCount)return res.status(404).json({error:"Task not found."});
 if(status==="completed" && current.rows[0].requires_approval){
  const approved=await db.query("SELECT id FROM credit_approvals WHERE task_id=$1 AND decision='approve_manual_step' ORDER BY created_at DESC LIMIT 1",[req.params.taskId]);
  if(!approved.rowCount)return res.status(409).json({error:"This task requires an explicit approval decision before it can be marked complete."});
 }
 const result=await db.query("UPDATE credit_tasks SET status=$1,completion_note=$2,updated_at=now() WHERE id=$3 RETURNING id,case_id,title,status,requires_approval,completion_note,updated_at",[status,note,req.params.taskId]);
 await audit(db,result.rows[0].case_id,"task_status_changed",{taskId:result.rows[0].id,status});res.json({task:result.rows[0]});
}));
router.post("/tasks/:taskId/approval",asyncRoute(async(req,res)=>{
 const decision=req.body?.decision;if(!["approve_manual_step","request_changes"].includes(decision))return res.status(400).json({error:"Choose approve_manual_step or request_changes."});
 const note=String(req.body?.note||"").trim().slice(0,1000),db=getPool(),task=await db.query("SELECT id,case_id,requires_approval FROM credit_tasks WHERE id=$1",[req.params.taskId]);
 if(!task.rowCount)return res.status(404).json({error:"Task not found."});
 if(!task.rows[0].requires_approval)return res.status(400).json({error:"This task does not require an approval record."});
 const result=await db.query("INSERT INTO credit_approvals(case_id,task_id,decision,note) VALUES($1,$2,$3,$4) RETURNING id,decision,note,created_at",[task.rows[0].case_id,task.rows[0].id,decision,note]);
 await audit(db,task.rows[0].case_id,"approval_recorded",{taskId:task.rows[0].id,decision});
 res.status(201).json({approval:result.rows[0],note:"Approval records your manual next step only. No letter is signed or sent and no external account is changed."});
}));
router.get("/cases/:caseId/approvals",asyncRoute(async(req,res)=>{
 const result=await getPool().query("SELECT id,task_id,decision,note,created_at FROM credit_approvals WHERE case_id=$1 ORDER BY created_at DESC",[req.params.caseId]);res.json({approvals:result.rows});
}));
router.get("/cases/:caseId/audit",asyncRoute(async(req,res)=>{
 const result=await getPool().query("SELECT id,actor,action,details,created_at FROM credit_audit_logs WHERE case_id=$1 ORDER BY created_at DESC LIMIT 200",[req.params.caseId]);res.json({events:result.rows});
}));
router.get("/cases/:caseId/documents",asyncRoute(async(req,res)=>{
 const result=await getPool().query("SELECT id,filename,mime_type,byte_size,created_at FROM credit_documents WHERE case_id=$1 ORDER BY created_at DESC",[req.params.caseId]);res.json({documents:result.rows});
}));
router.post("/cases/:caseId/documents",asyncRoute(async(req,res)=>{
 const checked=validateDocumentPayload(req.body);if(!checked.ok)return res.status(400).json({error:checked.error});
 if(!encryptionKey())return res.status(503).json({error:"Document encryption is not configured. Upload is disabled."});
 const db=getPool(),exists=await db.query("SELECT id FROM credit_recovery_cases WHERE id=$1",[req.params.caseId]);
 if(!exists.rowCount)return res.status(404).json({error:"Case not found."});
 const encrypted=encryptDocument(checked.bytes),result=await db.query("INSERT INTO credit_documents(case_id,filename,mime_type,byte_size,iv,auth_tag,ciphertext) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id,filename,mime_type,byte_size,created_at",[req.params.caseId,checked.filename,checked.mimeType,checked.bytes.length,encrypted.iv,encrypted.authTag,encrypted.ciphertext]);
 await audit(db,req.params.caseId,"encrypted_document_uploaded",{documentId:result.rows[0].id,mimeType:checked.mimeType,byteSize:checked.bytes.length});
 res.status(201).json({document:result.rows[0],note:"Encrypted at the application layer before database storage."});
}));
router.get("/documents/:documentId/download",asyncRoute(async(req,res)=>{
 const result=await getPool().query("SELECT filename,mime_type,byte_size,iv,auth_tag,ciphertext FROM credit_documents WHERE id=$1",[req.params.documentId]);
 if(!result.rowCount)return res.status(404).json({error:"Document not found."});
 const doc=result.rows[0];let bytes;try{bytes=decryptDocument(doc);}catch{return res.status(500).json({error:"Document could not be decrypted. Check the configured encryption key."});}
 const safeName=doc.filename.replace(/[^A-Za-z0-9._ -]/g,"_").replace(/[\"\r\n]/g,"_");
 res.setHeader("Content-Type",doc.mime_type);res.setHeader("Content-Length",String(bytes.length));res.setHeader("Content-Disposition",'attachment; filename="'+safeName+'"');res.setHeader("Cache-Control","no-store");res.send(bytes);
}));
export function createCreditRecoveryRouter(){return router;}
