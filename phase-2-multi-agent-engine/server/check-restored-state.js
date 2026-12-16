import pg from "pg";
import {readFile} from "node:fs/promises";
import {isDeepStrictEqual} from "node:util";
import {pathToFileURL} from "node:url";
import {readBackup} from "./automation-backup.js";

// Standalone operator check. Never open the application store (it initializes on read).
export async function checkRestore(backup, env, Client=pg.Client) {
  const {KIRW_AUTOMATION_DATABASE_URL:connectionString,
    KIRW_EXPECT_DATABASE:database, KIRW_EXPECT_SCHEMA:schema}=env;
  if (!connectionString?.trim() || !database?.trim() || !schema?.trim()) throw Error("Missing destination");
  const expected=readBackup(backup);
  expected.paused=true;
  const client=new Client({connectionString,connectionTimeoutMillis:5000,query_timeout:6000});
  client.on("error",()=>{});
  try {
    await client.connect();
    await client.query("BEGIN READ ONLY");
    await client.query("SET LOCAL statement_timeout = '4s'");
    const {rows}=await client.query(`SELECT current_database() AS db, current_schema() AS active,
      n.nspname AS actual, a.state
      FROM kirw_automation_state a JOIN pg_catalog.pg_class c ON c.oid=a.tableoid
      JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE a.id=$1 LIMIT 2`,[1]);
    if (rows.length!==1 || rows[0].db!==database || rows[0].active!==schema ||
        rows[0].actual!==schema || !isDeepStrictEqual(rows[0].state,expected))
      throw Error("Destination mismatch");
  } finally {
    try { await client.query("ROLLBACK"); } finally { await client.end(); }
  }
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  try {
    await checkRestore(JSON.parse(await readFile(process.argv[2],"utf8")),process.env);
    console.log("PASS: paused destination matches backup");
  } catch {
    console.error("FAIL: unable to verify destination. Keep cutover on hold.");
    process.exitCode=1;
  }
}
