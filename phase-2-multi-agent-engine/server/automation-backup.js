import {createHash} from "node:crypto";
import {RUN_HISTORY_LIMIT} from "./automation-run-retention.js";
const hash=s=>createHash("sha256").update(s).digest("hex");
const hasId=row=>row!==null&&typeof row==="object"&&typeof row.id==="string"&&row.id.length>0;
// Product Factory traverses both arrays. Validate before the destination can be changed.
const validRun=run=>hasId(run)&&Array.isArray(run.outputs)&&run.outputs.every(hasId);
export function makeBackup(state){const payload=JSON.stringify(state);if(Buffer.byteLength(payload)>20*1024*1024)throw Error("Backup exceeds recovery limit");return {format:"kirw-automation-v1",createdAt:new Date().toISOString(),sha256:hash(payload),payload}}
export function readBackup(backup){if(backup?.format!=="kirw-automation-v1"||typeof backup.payload!=="string"||Buffer.byteLength(backup.payload)>20*1024*1024||hash(backup.payload)!==backup.sha256)throw Error("Invalid backup checksum or format");const s=JSON.parse(backup.payload);if(s?.version!==1||typeof s.paused!=="boolean"||!Array.isArray(s.runs)||!Array.isArray(s.schedules)||!Array.isArray(s.audit)||s.runs.length>RUN_HISTORY_LIMIT||!s.runs.every(validRun)||s.schedules.length>10||s.audit.length>100)throw Error("Invalid backup schema");return s}
export function restoreEmptyState(target,backup){if(Object.keys(target).sort().join(",")!=="audit,paused,runs,schedules,version"||target.version!==1||!target.paused||target.runs.length||target.schedules.length||target.audit.length)throw Error("Restore requires a fresh empty destination");const s=readBackup(backup);s.paused=true;for(const k of Object.keys(s)){if(["__proto__","constructor","prototype"].includes(k))throw Error("Invalid backup key")}Object.assign(target,s);return {restored:true,paused:true}}
