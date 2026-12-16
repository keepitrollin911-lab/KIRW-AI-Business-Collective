import test from "node:test";
import assert from "node:assert/strict";
import {makeBackup} from "../server/automation-backup.js";
import {fresh} from "../server/automation-core.js";
import {checkRestore} from "../server/check-restored-state.js";

const state={...fresh(),paused:false}, backup=makeBackup(state);
const row={db:"fixture",active:"target",actual:"target",state:{...state,paused:true}};
const env={KIRW_AUTOMATION_DATABASE_URL:"fixture",KIRW_EXPECT_DATABASE:"fixture",KIRW_EXPECT_SCHEMA:"target"};
function fixture(rows,log) {
  return class {
    on(){}
    async connect(){log.push("connect")}
    async query(sql,params){
      log.push(sql);
      if(sql.startsWith("SELECT")){
        assert.deepEqual(params,[1]);
        if(!rows)throw Error("timeout");
        return {rows};
      }
    }
    async end(){log.push("end")}
  };
}
test("restore check validates inputs before connecting",async()=>{
  const log=[], Client=fixture([],log);
  await assert.rejects(checkRestore(backup,{},Client));
  await assert.rejects(checkRestore({...backup,payload:"{}"},env,Client));
  assert.deepEqual(log,[]);
});
test("read-only restore check requires one exact paused row and always rolls back",async()=>{
  for(const rows of [[row],[],[row,row],null,...[{db:"other"},{actual:"public"},{active:"other"},{state},{state:{...row.state,audit:[{}]}}].map(change=>[{...row,...change}])]){
    const log=[], op=checkRestore(backup,env,fixture(rows,log));
    if(rows?.length===1 && rows[0]===row)await op;
    else await assert.rejects(op);
    assert.deepEqual(log.slice(0,3),["connect","BEGIN READ ONLY","SET LOCAL statement_timeout = '4s'"]);
    assert.match(log[3],/^SELECT/);
    assert.deepEqual(log.slice(4),["ROLLBACK","end"]);
  }
});
