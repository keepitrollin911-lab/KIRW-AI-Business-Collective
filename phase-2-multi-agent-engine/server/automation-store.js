import pg from "pg";
import {fresh} from "./automation-core.js";
// No database is purchased or provisioned by this module. Explicit opt-in URL only.
export function createAutomationStore({connectionString=""}={}){
 if(!connectionString){
  let state=fresh(), tail=Promise.resolve();
  return {mode:"memory-only",snapshot(){return tail.then(()=>structuredClone(state));},transact(fn){const task=tail.then(()=>{const copy=structuredClone(state);const result=fn(copy);state=copy;return structuredClone(result)});tail=task.catch(()=>{});return task;},close:async()=>{}};
 }
 const pool=new pg.Pool({connectionString,max:2,connectionTimeoutMillis:5000,statement_timeout:10000});
 // Avoid process exit on an idle connection error. Requests report storage unavailable.
 pool.on("error",()=>console.error("Automation database connection unavailable"));
 let init;
 // Serialize schema initialization across independent pools/processes.
 async function initialize(){
  const client=await pool.connect();
  try{
   await client.query("BEGIN");
   await client.query("SELECT pg_advisory_xact_lock(1263096407,1)");
   await client.query("CREATE TABLE IF NOT EXISTS kirw_automation_state (id integer PRIMARY KEY CHECK (id=1), state jsonb NOT NULL)");
   await client.query("INSERT INTO kirw_automation_state(id,state) VALUES(1,$1::jsonb) ON CONFLICT DO NOTHING",[JSON.stringify(fresh())]);
   await client.query("COMMIT");
  }catch(e){await client.query("ROLLBACK").catch(()=>{});throw e;}finally{client.release();}
 }
 function ready(){if(!init)init=initialize().catch(e=>{init=null;throw e;});return init;}
 // Exports must never initialize a missing store or rewrite a source row.
 async function snapshot(){
  const client=await pool.connect();
  try{
   await client.query("BEGIN READ ONLY");
   const result=await client.query("SELECT state FROM kirw_automation_state WHERE id=$1 LIMIT 2",[1]);
   if(result.rows.length!==1||result.rows[0].state?.version!==1)throw Error("Missing or unsupported source");
   return result.rows[0].state;
  }finally{
   try{await client.query("ROLLBACK");}
   catch(error){client.release(error);throw error;}
   client.release();
  }
 }
 return {mode:"postgres",snapshot,async transact(fn){await ready();const client=await pool.connect();try{await client.query("BEGIN");const q=await client.query("SELECT state FROM kirw_automation_state WHERE id=1 FOR UPDATE");const state=q.rows[0].state;if(state.version!==1)throw Error("Unsupported automation schema");const result=fn(state);await client.query("UPDATE kirw_automation_state SET state=$1::jsonb WHERE id=1",[JSON.stringify(state)]);await client.query("COMMIT");return result;}catch(e){await client.query("ROLLBACK").catch(()=>{});throw e;}finally{client.release();}},close:()=>pool.end()};
}
