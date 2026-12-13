// Same-origin owner control bridge. No provider credentials or owner token persisted.
export function createOwnerClient(request=globalThis.fetch){
  return async function api(action,{token,body}={}){
    const routes={status:["GET","status"],login:["POST","session"],logout:["DELETE","session"],go:["POST","master-go"],pause:["POST","pause"]};
    if(!Object.hasOwn(routes,action))throw Error("Unknown owner action");
    const [method,path]=routes[action];
    const headers={"Accept":"application/json"};
    if(method!=="GET")headers["X-KIRW-Session"]="1";
    if(action==="login"){if(!token)throw Error("Owner token required");headers.Authorization="Bearer "+token;}
    if(body!==undefined)headers["Content-Type"]="application/json";
    const res=await request("/api/automation/"+path,{method,headers,credentials:"same-origin",cache:"no-store",redirect:"error",...(body===undefined?{}:{body:JSON.stringify(body)})});
    if(!res.ok){const err=Error(res.status===401?"Owner login required":res.status===503?"Owner service or storage unavailable":"Request rejected ("+res.status+")");err.status=res.status;throw err;}
    return res.json();
  };
}
export function ownerSnapshot(data){
  if(typeof data?.paused!=="boolean"||!Array.isArray(data.runs)||!Number.isSafeInteger(data.workforce?.totalRoles)||!Number.isSafeInteger(data.integrationCommand?.master?.enabledCount)||data.externalActionsEnabled!==false)throw Error("Owner status not verified");
  return {paused:data.paused,roles:data.workforce.totalRoles,enabled:data.integrationCommand.master.enabledCount,total:data.divisions?.length??null,runs:data.runs.length,tasks:data.workforce.latest?.tasks??null,persistence:data.persistence,canGo:data.integrationCommand.master.canRunLocal===true};
}
function mount(){
  const $=id=>document.getElementById(id),api=createOwnerClient();
  let snapshot=null,busy=false,pending=null;
  const say=message=>{$("ownerFeedback").textContent=message};
  function render(){
    const s=snapshot;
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
  async function refresh(){snapshot=ownerSnapshot(await api("status"));render();}
  async function act(fn){
    if(busy)return;busy=true;render();
    try{await fn();}catch(e){snapshot=null;say((e.status===401?"Sign in with your owner token.":e.message)+ (pending?" Execution outcome may be uncertain; refresh, then retry the same request key.":""));}finally{busy=false;render();}
  }
  $("go").addEventListener("click",()=>act(async()=>{say("Checking owner session…");await refresh();say("Owner session verified.");}));
  $("ownerRefresh").addEventListener("click",()=>act(async()=>{await refresh();say("Owner status refreshed.");}));
  $("ownerLoginForm").addEventListener("submit",e=>{e.preventDefault();const token=$("ownerTokenInput").value.trim();$("ownerTokenInput").value="";if(!token)return;act(async()=>{await api("login",{token});await refresh();say("Secure owner session verified.");});});
  $("ownerLogout").addEventListener("click",()=>act(async()=>{await api("logout");snapshot=null;$("ownerConfirm").checked=false;say("Signed out on this browser. Existing automation is not paused.");}));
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
