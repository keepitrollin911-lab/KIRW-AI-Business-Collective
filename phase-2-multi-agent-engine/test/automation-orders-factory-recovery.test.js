import test from "node:test";
import assert from "node:assert/strict";
import {execFile, spawn} from "node:child_process";
import {randomUUID} from "node:crypto";
import {once} from "node:events";
import {mkdtemp, rm, writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {promisify} from "node:util";
import pg from "pg";
import {execute, fresh, pause} from "../server/automation-core.js";
import {factoryCatalog} from "../server/automation-factory.js";
import {makeBackup, readBackup, restoreEmptyState} from "../server/automation-backup.js";

const server = fileURLToPath(new URL("../server/index.js", import.meta.url));
const restore = fileURLToPath(new URL("../server/restore-backup.js", import.meta.url));
const run = promisify(execFile);
const owner = "isolated-factory-recovery-test";
const db = process.env.KIRW_ORDERS_TEST_DATABASE_URL;
const env = connection => ({PATH: process.env.PATH, PORT:"0", NODE_ENV:"test",
 KIRW_OWNER_TOKEN: owner, KIRW_AUTOMATION_DATABASE_URL:connection, KIRW_AUTOMATION_MANUAL_ONLY:"true",
 KIRW_PUBLIC_RESEARCH:"false", KIRW_PAYHIP_INGESTION_ENABLED:"false"});

async function withServer(connection, action) {
 const cwd = await mkdtemp(join(tmpdir(),"kirw-factory-server-"));
 const child = spawn(process.execPath, [server], {cwd,env:env(connection),stdio:["ignore","pipe","pipe"]});
 try {
  const port = await new Promise((resolve,reject) => {
   let output = "";
   const timer = setTimeout(() => reject(Error("Test server startup timed out")), 12000);
   const settle = (fn,value) => { clearTimeout(timer); fn(value); };
   child.stdout.on("data", chunk => {
    output += chunk;
    const match = output.match(/running on port (\d+)/);
    if (match) settle(resolve,match[1]);
   });
   child.once("error", e => settle(reject,e));
   child.once("exit", code => settle(reject,Error("Test server exited: "+code)));
  });
  await action(async (path, {body, expected=200}={}) => {
   const res = await fetch("http://127.0.0.1:"+port+"/api/automation"+path, {
    method:body === undefined ? "GET" : "POST",
    headers:{Authorization:"Bearer "+owner,"Content-Type":"application/json"},
    body:JSON.stringify(body),signal:AbortSignal.timeout(8000),
   });
   assert.equal(res.status,expected,path);
   if (res.headers.get("content-type")?.startsWith("application/zip")) return Buffer.from(await res.arrayBuffer());
   return res.json();
  });
 } finally {
  if (child.pid && child.exitCode === null && child.signalCode === null) {
   const exited = once(child,"exit");
   child.kill();
   await exited;
  }
  await rm(cwd,{force:true,recursive:true});
 }
}

async function createProduct(api, scope, suffix="") {
 const topic = "Synthetic garden planning "+scope+suffix;
 return api("/factory/create", {body:{scope,topic,key:"draft-recovery:"+scope+suffix,confirmLocal:true}});
}

test("memory-only Product Factory loses synthetic drafts on app restart", {timeout:30000}, async () => {
 await withServer("", async api => {
  assert.equal((await api("/status")).persistence,"memory-only");
  assert.equal((await api("/factory")).persistence,"memory-only");
  await api("/pause",{body:{paused:false}});
  const draft=await createProduct(api,"digital");
  assert.equal((await api("/factory")).products[0].runId,draft.runId);
 });
 await withServer("", async api => {
  assert.deepEqual((await api("/factory")).products,[]);
  assert.equal((await api("/status")).paused,true);
 });
});

test("a checksummed backup with malformed Product Factory runs leaves the target untouched", () => {
 const dest=fresh();
 for (const badRun of [null, {id:"broken"}, {id:"broken",outputs:[null]}]) {
  const backup=makeBackup({...fresh(),runs:[badRun]});
  assert.throws(() => restoreEmptyState(dest,backup), /Invalid backup schema/);
  assert.deepEqual(dest,fresh());
 }
});

test("run rollover keeps older Factory drafts and the exact restored product", () => {
 const state=fresh();
 pause(state,false);
 const original=execute(state,{scope:"digital",key:"retention:original",topic:"Synthetic retention boundary"});
 for (let i=0;i<19;i++) execute(state,{scope:"music",key:"retention:"+i});
 const product=factoryCatalog(state).products.find(p=>p.runId===original.id);
 assert.ok(product);
 const oldestNonFactory=state.runs.at(-2).id;
 execute(state,{scope:"music",key:"retention:20"});
 const restored=fresh();
 restoreEmptyState(restored,makeBackup(state));
 assert.equal(restored.runs.length,20);
 assert.deepEqual(factoryCatalog(restored).products.find(p=>p.runId===original.id),product);
 assert.ok(!restored.runs.some(r=>r.id===oldestNonFactory));
});

test("full Factory history rejects new work without mutation and permits idempotent replay", () => {
 const state=fresh();
 pause(state,false);
 const first={scope:"digital",key:"full:0",topic:"Synthetic first protected draft"};
 const initial=execute(state,first);
 for(let i=1;i<20;i++)execute(state,{scope:"prompts",key:"full:"+i});
 assert.deepEqual(factoryCatalog(state).retention,{limit:20,protectedRuns:20,full:true});
 const before=structuredClone(state);
 for (const scope of ["digital","music","all"]) {
  assert.throws(()=>execute(state,{scope,key:"new:"+scope}),/Maximum 20 protected Product Factory runs reached/);
  assert.deepEqual(state,before);
 }
 assert.equal(execute(state,first).id,initial.id);
 assert.deepEqual(state,before);
});

test("PostgreSQL Product Factory survives restart and restores exact drafts into an empty paused destination", {skip:!db,timeout:45000}, async () => {
 const base=new URL(db);
 assert.ok(["localhost","127.0.0.1"].includes(base.hostname) && base.pathname==="/kirw_orders_test" && base.username==="kirw_test" && base.search==="", "Disposable local CI database required");
 const suffix=randomUUID().replaceAll("-","");
 const schemas=["factory_source_"+suffix,"factory_restore_"+suffix];
 const scoped=name => {const u=new URL(base);u.searchParams.set("options","-c search_path="+name);return u.toString();};
 const [source,target]=schemas.map(scoped);
 const admin=new pg.Client({connectionString:db});
 const dir=await mkdtemp(join(tmpdir(),"kirw-factory-recovery-"));
 const file=join(dir,"factory.json");
 const restoreToTarget=()=>run(process.execPath,[restore,file,"--confirm-empty-destination"],{env:env(target),timeout:10000});
 const save=value=>writeFile(file,JSON.stringify(value),{mode:0o600});
 let backup, zip, products, connected=false;
 let digital, prompt, schedule;
 try {
  await admin.connect();
  connected=true;
  for (const name of schemas) await admin.query('CREATE SCHEMA "'+name+'"');
  await withServer(source, async api => {
   await api("/backup",{expected:503});
   const missing=await admin.query("SELECT to_regclass($1) AS name",[schemas[0]+".kirw_automation_state"]);
   assert.equal(missing.rows[0].name,null);
   await api("/pause",{body:{paused:false}});
   digital=await createProduct(api,"digital");
   prompt=await createProduct(api,"prompts");
   const d="/factory/"+digital.runId+"/digital";
   digital=await api(d+"/review",{body:{fingerprint:digital.fingerprint,approved:true,reviewedCover:true,reviewedContents:true,reviewedRights:true,reviewedClaims:true}});
   assert.equal(digital.approved,true);
   zip=await api(d+"/archive/buyer");
   assert.equal(zip.readUInt32LE(0),0x04034b50);
   await api("/schedules",{body:{scope:"prompts",topic:"Synthetic scheduled recovery check"}});
   schedule=(await api("/status")).schedules[0];
   products=(await api("/factory")).products;
  });
  async function verify(api, paused) {
   const status=await api("/status");
   assert.equal(status.persistence,"postgres");
   assert.equal(status.paused,paused);
   assert.equal(status.backgroundExecutionEnabled,false);
   assert.equal(status.externalActionsEnabled,false);
   assert.equal(status.dailyAiBudgetCents,0);
   assert.deepEqual(status.schedules,[schedule]);
   const catalog=await api("/factory");
   assert.equal(catalog.persistence,"postgres");
   assert.deepEqual(catalog.products,products);
   assert.deepEqual(await api("/factory/"+digital.runId+"/digital"),digital);
   assert.deepEqual(await api("/factory/"+prompt.runId+"/prompts"),prompt);
   assert.deepEqual(await api("/factory/"+digital.runId+"/digital/archive/buyer"),zip);
   await api("/factory/"+prompt.runId+"/prompts/archive/buyer",{expected:400});
  }
  await withServer(source,async api => {
   await verify(api,false);
   const version=async()=> (await admin.query('SELECT xmin::text AS v FROM "'+schemas[0]+'".kirw_automation_state WHERE id=1')).rows[0].v;
   const beforeExport=await version();
   backup=await api("/backup");
   assert.equal(await version(),beforeExport);
   assert.equal(readBackup(backup).runs.length,2);
  });
  await save({...backup,payload:backup.payload+" "});
  await assert.rejects(restoreToTarget,/Invalid backup checksum or format/);
  await save(makeBackup({...fresh(),runs:[null]}));
  await assert.rejects(restoreToTarget,/Invalid backup schema/);
  await save(backup);
  assert.match((await restoreToTarget()).stdout,/automation paused/);
  const check=fileURLToPath(new URL("../server/check-restored-state.js",import.meta.url));
  const checkEnv={...env(target),KIRW_EXPECT_DATABASE:base.pathname.slice(1),KIRW_EXPECT_SCHEMA:schemas[1]};
  assert.match((await run(process.execPath,[check,file],{env:checkEnv,timeout:15000})).stdout,/PASS/);
  await assert.rejects(run(process.execPath,[check,file],{env:{...checkEnv,KIRW_EXPECT_SCHEMA:schemas[0]},timeout:15000}),/FAIL/);
  await withServer(target,async api => {
   await verify(api,true);
   await api("/factory/create",{expected:400,body:{scope:"digital",topic:"Synthetic paused creation",key:"paused-recovery",confirmLocal:true}});
  });
  await assert.rejects(restoreToTarget,/fresh empty destination/);
  await withServer(target,api=>verify(api,true));
  await withServer(source,api=>verify(api,false));
 } finally {
  try {
   if (connected) for (const name of schemas) await admin.query('DROP SCHEMA IF EXISTS "'+name+'" CASCADE');
  } finally {
   await admin.end();
   await rm(dir,{force:true,recursive:true});
  }
 }
});

test("editing protects the reviewed source, rejects stale or unsafe changes and requires new approval",async()=>{
 await withServer("",async api=>{
  await api("/pause",{body:{paused:false}});
  for(const scope of ["digital","prompts"]){
   const original=await createProduct(api,scope);
   const path="/factory/"+original.runId+"/"+scope;
   const review={fingerprint:original.fingerprint,approved:true,reviewedCover:true,reviewedContents:true,reviewedRights:true,reviewedClaims:true};
   const approved=await api(path+"/review",{body:review});
   const zip=await api(path+"/archive/buyer");
   const contents=original.files.map(f=>f.content);
   const save=(body,expected=200)=>api(path+"/revise",{body,expected});
   const body={key:randomUUID(),fingerprint:original.fingerprint,contents};
   await save(body,400);
   contents[0]+="\nOriginal fixture instructions";
   await save({...body,fingerprint:"stale"},400);
   await save({...body,contents:[""]},400);
   await save({...body,contents:contents.map(t=>t+"<script>")},400);
   if(scope==="digital")await save({...body,contents:contents.map((t,i)=>i===2?t+" ":t)},400);
   const copy=await save(body);
   assert.equal(copy.approved,false);
   assert.equal(copy.revisionOf,original.runId);
   assert.notEqual(copy.fingerprint,original.fingerprint);
   assert.deepEqual(copy.files.map(f=>f.content),contents);
   assert.deepEqual(await save(body),copy);
   await save({...body,contents:contents.map(t=>t+" ")},400);
   const cloned="/factory/"+copy.runId+"/"+scope;
   await api(cloned+"/archive/buyer",{expected:400});
   await api(cloned+"/review",{body:review,expected:400});
   await api(cloned+"/review",{body:{...review,fingerprint:copy.fingerprint}});
   assert.notDeepEqual(await api(cloned+"/archive/buyer"),zip);
   assert.deepEqual(await api(path),approved);
   assert.deepEqual(await api(path+"/archive/buyer"),zip);
   await api("/pause",{body:{paused:true}});
   await save({...body,key:randomUUID()},400);
   await api("/pause",{body:{paused:false}});
  }
  assert.equal((await api("/factory")).products.length,4);
 });
});

test("memory snapshots wait for existing writes and cannot mutate drafts",async()=>{
 const {createAutomationStore}=await import("../server/automation-store.js");
 const store=createAutomationStore();
 const write=store.transact(s=>{s.paused=false;execute(s,{scope:"digital",topic:"Synthetic export",key:"test-export"})});
 const copy=await store.snapshot();
 await write;
 assert.equal(copy.runs.length,1);
 copy.runs.length=0;
 assert.equal((await store.snapshot()).runs.length,1);
 await store.close();
});

test("owner export returns a checksummed memory snapshot",async()=>{
 await withServer("",async api=>{
  await api("/pause",{body:{paused:false}});
  const product=await createProduct(api,"digital");
  const state=readBackup(await api("/backup"));
  assert.equal(state.runs[0].id,product.runId);
 });
});
