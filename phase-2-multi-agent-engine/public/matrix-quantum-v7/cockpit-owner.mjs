import {createOwnerClient} from "../owner-client.mjs";
export {createOwnerClient};

export function ownerSnapshot(data){
  if(typeof data?.paused!=="boolean"||!Array.isArray(data.runs)||!Number.isSafeInteger(data.workforce?.totalRoles)||!Number.isSafeInteger(data.integrationCommand?.master?.enabledCount)||data.externalActionsEnabled!==false)throw Error("Owner status not verified");
  return {paused:data.paused,roles:data.workforce.totalRoles,enabled:data.integrationCommand.master.enabledCount,total:data.divisions?.length??null,runs:data.runs.length,tasks:data.workforce.latest?.tasks??null,persistence:data.persistence,canGo:data.integrationCommand.master.canRunLocal===true};
}
function mount(){
  const $=id=>document.getElementById(id),api=createOwnerClient();
  let snapshot=null,busy=false,pending=null,planCount=null;
  function clearPrivate(){
    snapshot=null;
    planCount=null;
    pending=null;
    $("ownerTopic").value="";
    $("ownerConfirm").checked=false;
    $("ownerTokenInput").value="";
    say("");
    render();
  }
  window.addEventListener("pagehide",clearPrivate);
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden){
      snapshot=null;
      $("ownerTokenInput").value="";
      $("ownerConfirm").checked=false;
      render();
    }
  });
  const say=message=>{$("ownerFeedback").textContent=message};
  function render(){
    const s=snapshot;
    $("opMode").textContent=s?(s.paused?"PAUSED":"RESUMED"):"SIGN IN";
    $("opRuns").textContent=s?String(s.runs):"—";
    $("opPlans").textContent=s?String(planCount??"—"):"—";
    $("opStorage").textContent=s?(s.persistence==="postgres"?"DATABASE":"TEMPORARY"):"—";
    $("ownerState").textContent=s?`OWNER VERIFIED · ${s.paused?"PAUSED":"RESUMED"} · ${s.roles} CONFIGURED ROLES · ${s.enabled}/${s.total??"?"} ENABLED DIVISIONS · ${s.runs} RETAINED RUNS · ${s.tasks??"—"} LATEST RECORDED TASKS · ${s.persistence==="postgres"?"DATABASE MODE":"TEMPORARY STORAGE / BACK UP"}`:"OWNER STATUS UNVERIFIED";
    $("ownerLogin").disabled=busy||!!s;
    $("ownerTokenInput").disabled=busy||!!s;
    $("ownerLogout").disabled=busy||!s;
    $("ownerGo").disabled=busy||!s?.canGo||!$("ownerConfirm").checked;
    $("ownerPause").disabled=busy||!s;
    $("ownerRefresh").disabled=busy;
    $("ownerTopic").disabled=busy||!!pending;
    $("ownerConfirm").disabled=busy;
  }
  async function refresh(){const data=await api("status");snapshot=ownerSnapshot(data);planCount=data.schedules?.length;render();}
  async function act(fn){
    if(busy)return;busy=true;render();
    try{await fn();}catch(e){snapshot=null;say((e.status===401?"Sign in with your owner token.":e.message)+ (pending?" Execution outcome may be uncertain; refresh, then retry the same request key.":""));}finally{busy=false;render();}
  }
  $("go").addEventListener("click",()=>act(async()=>{say("Checking owner session…");await refresh();say("Owner session verified.");}));
  $("ownerRefresh").addEventListener("click",()=>act(async()=>{await refresh();say("Owner status refreshed.");}));
  $("ownerLoginForm").addEventListener("submit",e=>{e.preventDefault();const token=$("ownerTokenInput").value.trim();$("ownerTokenInput").value="";if(!token)return;act(async()=>{await api("login",{token});await refresh();say("Secure owner session verified.");});});
  $("ownerLogout").addEventListener("click",()=>act(async()=>{await api("logout");clearPrivate();$("ownerConfirm").checked=false;say("Signed out on this browser. Existing automation is not paused.");}));
  $("ownerConfirm").addEventListener("change",render);
  $("ownerGo").addEventListener("click",()=>{if(!snapshot?.canGo||!$("ownerConfirm").checked||busy)return;act(async()=>{
    if(!pending)pending={key:globalThis.crypto.randomUUID(),topic:$("ownerTopic").value.trim(),confirmLocal:true};
    say("Submitting local workflow…");
    const result=await api("go",{body:pending});
    if(typeof result?.id!=="string")throw Error("Run response not verified");
    pending=null;$("ownerConfirm").checked=false;say("Server recorded local run "+result.id+". No external publication or spending.");
    await refresh();
  });});
  $("ownerPause").addEventListener("click",()=>{if(!snapshot||busy)return;act(async()=>{await api("pause",{body:{paused:true}});await refresh();say(snapshot.paused?"Automation paused. Previously completed drafts are retained.":"Pause not verified.");});});
  render();
}
if(typeof document!=="undefined")mount();
