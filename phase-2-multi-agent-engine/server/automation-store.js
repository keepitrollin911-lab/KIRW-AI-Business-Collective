import pg from "pg";
import {fresh} from "./automation-core.js";
// No database is purchased or provisioned by this module. Explicit opt-in URL only.
export function createAutomationStore({connectionString=""}={}){
 if(!connectionString){
  let state=fresh(), tail=Promise.resolve();
  return {mode:"memory-only",transact(fn){const task=tail.then(()=>{const copy=structuredClone(state);const result=fn(copy);state=copy;return structuredClone(result)});tail=task.catch(()=>{});return task;},close:async()=>{}};
 }
 const pool=new pg.Pool({connectionString,max:2,connectionTimeoutMillis:5000,statement_timeout:10000});
 // Avoid process exit on an idle connection error. Requests report storage unavailable.
 pool.on("error",()=>console.error("Automation database connection unavailable"));
 let init;
 function ready(){if(!init)init=pool.query("CREATE TABLE IF NOT EXISTS kirw_automation_state (id integer PRIMARY KEY CHECK (id=1), state jsonb NOT NULL)").then(()=>pool.query("INSERT INTO kirw_automation_state(id,state) VALUES(1,$1::jsonb) ON CONFLICT DO NOTHING",[JSON.stringify(fresh())])).catch(e=>{init=null;throw e;});return init;}
 return {mode:"postgres",async transact(fn){await ready();const client=await pool.connect();try{await client.query("BEGIN");const q=await client.query("SELECT state FROM kirw_automation_state WHERE id=1 FOR UPDATE");const state=q.rows[0].state;if(state.version!==1)throw Error("Unsupported automation schema");const result=fn(state);await client.query("UPDATE kirw_automation_state SET state=$1::jsonb WHERE id=1",[JSON.stringify(state)]);await client.query("COMMIT");return result;}catch(e){await client.query("ROLLBACK").catch(()=>{});throw e;}finally{client.release();}},close:()=>pool.end()};
}
