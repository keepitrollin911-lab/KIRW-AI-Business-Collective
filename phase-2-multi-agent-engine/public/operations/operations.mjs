import {createOwnerClient} from "../owner-client.mjs";
const $=id=>document.getElementById(id);
const api=createOwnerClient();
const date=at=>new Date(at).toLocaleString();
const normal=value=>String(value).replaceAll("_"," ");
let state=null,editing=null,busy=false,epoch=0,retry=null;
function element(tag,text,cls){
  const node=document.createElement(tag);
  if(text!==undefined)node.textContent=text;
  if(cls)node.className=cls;
  return node;
}
function item(title,detail){
  const row=element("article");
  row.append(element("strong",title),element("small",detail));
  return row;
}
function button(label,fn){
  const b=element("button",label);
  b.type="button";
  b.onclick=fn;
  return b;
}
function fill(id,items,empty){
  $(id).replaceChildren(...(items.length?items:[element("p",empty)]));
}
function resetPlan(){
  editing=null;
  retry=null;
  $("topic").value="";
  $("save").textContent="Schedule daily";
  $("cancel").hidden=true;
  $("run").hidden=false;
  $("heading").textContent="Local drafts";
  $("feedback").textContent="";
}
function lock(){
  epoch++;
  render.routed=false;
  state=null;
  $("workspace").hidden=true;
  $("login").hidden=false;
  $("token").value="";
  resetPlan();
  for(const id of ["mode","storage","scheduler","scope","list","runs","audit","totals","services","intake","notice"])$(id).replaceChildren();
}
function controls(){
  document.querySelectorAll("button,input,select").forEach(node=>node.disabled=busy);
  $("run").disabled=busy||!state||state.paused;
  $("run").textContent=state?.paused?"Resume before running":"Run once";
}
function edit(row){
  if(busy)return;
  editing={...row};
  $("heading").textContent="Edit plan · same due time";
  $("topic").value=row.topic;
  $("scope").value=row.scope;
  $("cancel").hidden=false;
  $("run").hidden=true;
  $("save").textContent="Save changes";
  $("feedback").textContent="";
  $("topic").focus();
}
function scheduleRow(row){
  const division=state.divisions.find(d=>d.id===row.scope)?.name??row.scope;
  const card=item(row.topic||division,division+" · "+(row.enabled?"Enabled":"Disabled")+" · Due "+date(row.nextAt)+(row.lastRunAt?" · Last run "+date(row.lastRunAt):""));
  const actions=element("div",undefined,"row");
  actions.append(button("Edit",()=>edit(row)),button(row.enabled?"Disable":"Enable",()=>{
    if(!row.enabled&&!confirm("Enable this recurring draft plan?"))return;
    change("togglePlan",{id:row.id,body:{enabled:!row.enabled,previous:row}},"Plan updated.");
  }),button("Remove",()=>{
    if(confirm("Remove this daily plan? Existing drafts will stay."))change("deletePlan",{id:row.id,body:{previous:row}},"Plan removed.");
  }));
  card.append(actions);
  return card;
}
function render(s){
  if(typeof s?.paused!=="boolean"||s.externalActionsEnabled!==false||!Array.isArray(s.schedules)||!Array.isArray(s.runs))
    throw Error("Owner status unavailable");
  state=s;
  $("mode").textContent=s.paused?"Automation paused":"Automation resumed";
  $("pause").textContent=s.paused?"Resume automation":"Pause automation";
  $("storage").textContent=s.persistence==="postgres"?"PostgreSQL · Verify retention and backups separately.":"Temporary memory · Back up before restart or deployment.";
  $("scheduler").textContent=(s.backgroundExecutionEnabled?"Schedules run only while the server is awake.":"Manual mode. Saved schedules will not run automatically.")+" Pause affects automation only. Content and legacy jobs are separate.";
  const current=$("scope").value;
  const divisions=s.integrationCommand.divisions.filter(d=>d.enabled);
  $("scope").replaceChildren(new Option("All enabled divisions","all"),...divisions.map(d=>new Option(d.name,d.id)));
  if(current)$("scope").value=current;
  else if(divisions.some(d=>d.id==="digital"))$("scope").value="digital";
  fill("list",s.schedules.map(scheduleRow),"No saved daily plans.");
  fill("runs",s.runs.map(r=>item(r.topic||r.scope,normal(r.status)+" · "+r.scope+" · "+date(r.at))),"No retained runs.");
  fill("audit",s.audit.map(a=>item(normal(a.action),date(a.at))),"No recorded activity.");
  $("intake").textContent=(s.revenue.ingestionEnabled?"Intake enabled":"Intake off")+" · "+s.revenue.reviewCount+" needing reconciliation";
  fill("totals",s.revenue.currencies.map(c=>item(c.currency+" · "+c.paidOrders+" paid orders",c.fullRefundOrders+" full refunds · Resolved subtotal in provider minor units: "+c.resolvedSubtotalMinor)),"No payment notifications retained. Earnings unknown.");
  fill("services",s.integrationCommand.integrations.map(i=>{
    const missing=i.credentials.filter(x=>!x.configured).map(x=>x.name);
    return item(i.name,normal(i.state)+(missing.length?" · Missing "+missing.join(", "):""));
  }),"No configuration information.");
  $("login").hidden=true;
  $("workspace").hidden=document.hidden;
  if(location.hash && ["#reports","#accounts","#activity","#plans"].includes(location.hash)){
    if(!render.routed)$(location.hash.slice(1)).scrollIntoView();
    render.routed=true;
  }
}
async function transact(fn){
  if(busy)return;
  const start=epoch;
  busy=true;
  controls();
  try{
    const message=await fn();
    if(epoch!==start)return;
    const data=await api("status");
    if(epoch!==start)return;
    render(data);
    $("notice").textContent=(message?message+" · ":"")+"Owner session · Updated "+new Date().toLocaleTimeString();
    $("feedback").textContent=message||"";
  }catch(e){
    if(epoch!==start)return;
    if(e.status===400&&state){
      $("feedback").textContent=e.message;
      $("notice").textContent=e.message;
    }else{
      lock();
      $("notice").textContent=e.status===401?"Sign in to see your work.":"Could not verify the current state. Reconnect and check history before retrying.";
    }
  }finally{busy=false;controls();}
}
function change(action,params,message){
  return transact(async()=>{
    await api(action,params);
    if(["run","createPlan","editPlan"].includes(action)||params.id===editing?.id)resetPlan();
    return message;
  });
}
$("login").onsubmit=e=>{
  e.preventDefault();
  const token=$("token").value.trim();
  $("token").value="";
  if(token)transact(async()=>{await api("login",{token});});
};
$("logout").onclick=async()=>{
  if(busy)return;
  lock();
  busy=true;controls();
  try{await api("logout");$("notice").textContent="Signed out on this browser.";}
  catch{$("notice").textContent="Sign-out unconfirmed. Reconnect and retry.";}
  finally{busy=false;controls();}
};
$("refresh").onclick=()=>transact(()=>{resetPlan()});
$("pause").onclick=()=>{
  if(state.paused&&!confirm("Resume local automation? Enabled schedules may run when due. This does not generate an immediate Master GO run."))return;
  change("pause",{body:{paused:!state.paused}},"Automation status updated.");
};
const inputs=()=>({scope:$("scope").value,topic:$("topic").value.trim()});
function valid(){
  if(!$("plan").reportValidity())return false;
  if(!inputs().topic){$("feedback").textContent="Enter a topic.";return false;}
  return true;
}
$("run").onclick=()=>{
  if(!valid()||state.paused||editing)return;
  const data=inputs();
  if(!confirm("Generate a local draft for "+$("scope").selectedOptions[0].text+"?"))return;
  if(!retry||retry.scope!==data.scope||retry.topic!==data.topic)retry={...data,key:crypto.randomUUID()};
  change("run",{body:retry},"Local run recorded. Check recent runs and Product Factory.");
};
$("plan").onsubmit=e=>{
  e.preventDefault();
  if(!valid())return;
  if(editing)change("editPlan",{id:editing.id,body:{...inputs(),previous:editing}},"Daily plan edited.");
  else if(confirm("Save a daily draft plan starting in 24 hours?"))change("createPlan",{body:inputs()},"Daily plan saved.");
};
$("cancel").onclick=resetPlan;
window.addEventListener("pagehide",lock);
window.addEventListener("pageshow",e=>{if(e.persisted)transact(()=>{})});
transact(()=>{});
// Returning from another tab must check the current session before showing prior owner data.
document.addEventListener("visibilitychange",()=>{
  if(document.hidden){
    if(state)$("workspace").hidden=true;
    $("token").value="";
  }else if(state&&!busy){
    transact(()=>{});
  }
});
