import fs from "node:fs";
import path from "node:path";
export const TOTAL=10000, DAILY=100, RESERVE=10;
export function createBudget({file,enabled=false,clock=()=>new Date()}={}){
 const day=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"America/Los_Angeles",year:"numeric",month:"2-digit",day:"2-digit"}).format(clock());
 function read(){
  if(!file||!path.isAbsolute(file))throw Error("Durable budget ledger is not configured");
  const s=JSON.parse(fs.readFileSync(file,"utf8"));
  if(s.version!==1||!Array.isArray(s.entries)||!Array.isArray(s.approvals))throw Error("Invalid budget ledger");
  if(s.entries.some(e=>!["ai","external"].includes(e.kind)||!Number.isSafeInteger(e.cents)||e.cents<=0||typeof e.day!=="string")||s.approvals.some(a=>typeof a.day!=="string"||!Number.isSafeInteger(a.cents)||a.cents<0||a.cents>DAILY))throw Error("Invalid budget entries");
  return s;
 }
 function mutate(fn){
  if(!file||!path.isAbsolute(file))throw Error("Durable budget ledger is not configured");
  const lock=file+".lock";const fd=fs.openSync(lock,"wx",0o600);
  try{const s=read();const result=fn(s);const tmp=file+".tmp";const out=fs.openSync(tmp,"w",0o600);try{fs.writeFileSync(out,JSON.stringify(s));fs.fsyncSync(out)}finally{fs.closeSync(out)}fs.renameSync(tmp,file);const dir=fs.openSync(path.dirname(file),"r");try{fs.fsyncSync(dir)}finally{fs.closeSync(dir)}return result}finally{fs.closeSync(fd);fs.unlinkSync(lock)}
 }
 function summarize(s){const d=day();const used=s.entries.reduce((n,e)=>n+e.cents,0);const today=s.entries.filter(e=>e.kind==="ai"&&e.day===d).reduce((n,e)=>n+e.cents,0);const approved=s.approvals.find(a=>a.day===d)?.cents||0;return {available:true,enabled,day:d,totalLimitCents:TOTAL,dailyLimitCents:DAILY,reservedAndRecordedCents:used,todayReservedCents:today,approvedTodayCents:approved,remainingCents:Math.max(0,TOTAL-used),availableTodayCents:enabled?Math.max(0,Math.min(TOTAL-used,DAILY-today,approved-today)):0}}
 function status(){try{return summarize(read())}catch{return {available:false,enabled:false,totalLimitCents:TOTAL,dailyLimitCents:DAILY,availableTodayCents:0,reason:"Paid usage locked: durable ledger unavailable or invalid"}}}
 function approve(cents){if(!enabled)throw Error("Paid usage is disabled in server configuration");if(!Number.isSafeInteger(cents)||cents<0||cents>DAILY)throw Error("Approve 0 to 100 cents for today only");return mutate(s=>{s.approvals=s.approvals.filter(a=>a.day!==day());s.approvals.push({day:day(),cents});return summarize(s)})}
 function recordExternal(cents){if(!Number.isSafeInteger(cents)||cents<=0||cents>TOTAL)throw Error("Enter a positive amount in cents");return mutate(s=>{if(summarize(s).remainingCents<cents)throw Error("Startup budget exceeded");s.entries.push({day:day(),kind:"external",cents});return summarize(s)})}
 function reserve({provider,systemPrompt,userPrompt}){if(!enabled)return false;
  if(provider.base!=="https://api.openai.com/v1"||provider.model!=="gpt-4.1-mini-2025-04-14")return false;
  if(Buffer.byteLength(String(systemPrompt))+Buffer.byteLength(String(userPrompt))>64000)return false;
  try{return mutate(s=>{if(summarize(s).availableTodayCents<RESERVE)return false;s.entries.push({day:day(),kind:"ai",cents:RESERVE});return true})}catch{return false}
 }
 return {status,approve,recordExternal,reserve};
}
