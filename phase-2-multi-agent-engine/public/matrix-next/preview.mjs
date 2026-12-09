import {nodes,count,percent,flag,human,time,money,ownerView} from "../matrix-view.mjs";
const $=id=>document.getElementById(id),svgNS="http://www.w3.org/2000/svg";
let token="",session=false,snapshot=null,publicStatus=null,selected=null,epoch=0,busy=false,acting=false,roleView=0;
const set=(id,v)=>{$(id).textContent=v??"—"};
const notice=v=>set("notice",v);
function clearDetails(){roleView++;selected=null;for(const id of ["detailDialog","goDialog"]){if($(id).open)$(id).close();} $("detailBody").replaceChildren();$("topic").value="";$("confirmGo").checked=false;notice("");}
function element(tag,text,cls){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el}
function rows(id,entries){$(id).replaceChildren(...entries.map(([key,val,cls])=>{const d=element("div");d.append(element("dt",key),element("dd",val??"—",cls));return d}))}
function list(id,values,empty){$(id).replaceChildren(...(values.length?values:[empty]).map(v=>element("li",v)))}
function detail(label,description){const d=element("div",undefined,"detail-card");d.append(element("b",label),element("small",description));$("detailBody").append(d)}
function dialog(id){if(!$(id).open)$(id).showModal()}
function setMeter(id,n,d){$(id).style.width=percent(n,d)+"%"}
const nodeMap=new Map(),pathMap=new Map();
for(const n of nodes){
 const path="M500 500 L"+(500+(n.x-50)*6)+" "+(500+(n.y-50)*6)+" L"+n.x*10+" "+n.y*10;
 const wires=[false,true].map(flow=>{const w=document.createElementNS(svgNS,"path");w.setAttribute("d",path);w.setAttribute("class","wire"+(flow?" flow off":""));w.style.setProperty("--wire",n.color);$("paths").append(w);return w});pathMap.set(n.id,wires);
 const btn=element("button",undefined,"node");btn.type="button";btn.style.setProperty("--x",n.x+"%");btn.style.setProperty("--y",n.y+"%");btn.style.setProperty("--accent",n.color);
 const state=element("span","Locked","node-state");btn.append(element("span",n.icon,"node-icon"),element("b",n.label),state);btn.addEventListener("click",()=>openDivision(n.id));$("network").append(btn);nodeMap.set(n.id,{btn,state});
}
async function request(path,{method="GET",body,auth=false}={}){
 const headers={Accept:"application/json"};if(auth){headers["X-KIRW-Session"]="1";if(token)headers.Authorization="Bearer "+token;}if(body!==undefined)headers["Content-Type"]="application/json";
 const res=await fetch(path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:"no-store",credentials:"same-origin",signal:AbortSignal.timeout(12000)});
 if(!res.ok){const e=Error(res.status===401?"Owner authorization rejected.":res.status===503?"Service or owner configuration unavailable.":"Request failed ("+res.status+").");e.status=res.status;throw e}
 return res.json();
}
const api=(path,options={})=>request("/api/automation"+path,{...options,auth:true});
function render(){
 $("connect").textContent=(token||session)?"Disconnect":"Owner access";$("connect").disabled=acting;
 const s=snapshot,v=ownerView(s),pub=publicStatus,m=s?.integrationCommand?.master;
 set("roles",count(v?.roles));set("specialists",count(v?.specialists));set("coreAgents",count(v?.core??pub?.agents));set("divisions",count(v?.divisions));set("budget",money(s?.dailyAiBudgetCents??(pub?.dailyAiBudgetUsd===0?0:undefined)));set("mode",pub?.externalAiCallsAllowed===false?"Local only":"Unknown");
 rows("systemRows",[["Server",pub?.ok===true?"Online":"Unknown",pub?.ok===true?"":"warn"],["Owner access",v?"Verified":"Locked",v?"":"warn"],["Master automation",v?(v.paused?"Paused":"Resumed"):"Unknown",v?.paused?"warn":""],["Scheduler",human(v?.scheduler)],["Persistence",v?(v.durable?"PostgreSQL":"Memory only"):"Unknown",v&&!v.durable?"warn":""],["Configured provider",pub?.providerConnected===true?"Configured":pub?.providerConnected===false?"Not configured":"Unknown"]]);
 set("networkState",v?(v.paused?"MASTER PAUSED":"LOCAL ENABLED"):"OWNER LOCKED");set("coreState",v?(v.paused?"PAUSED":"LOCAL ONLY"):"OWNER ACCESS");
 set("enabledDivisions",v?count(v.enabled)+" / "+count(v.divisions):"—");set("roleTasks",count(v?.latest?.tasks));set("exceptions",count(v?.latest?.exceptions));setMeter("divisionMeter",v?.enabled,v?.divisions);
 rows("queueRows",[["Recurring schedules",count(v?.queued?.scheduled)],["Operations cycles",count(v?.queued?.operations)],["Specialist retries",count(v?.queued?.specialistRetries)],["Dispatches today",v?count(v.dispatches)+" / "+count(v.limit):"—"],["Retained runs",s?count(s.runs?.length):"—"]]);setMeter("dispatchMeter",v?.dispatches,v?.limit);
 rows("securityRows",[["Paid AI",pub?.externalAiCallsAllowed===false?"Locked":"Unknown"],["External actions",s?s.externalActionsEnabled===false?"Locked":"Unknown":"Owner access"],["Subscriptions",s?s.subscriptionsEnabled===false?"Locked":"Unknown":"Owner access"],["Durable storage",v?flag(v.durable):"Unknown"],["Approval required",pub?flag(pub.approvalRequired):"Unknown"]]);
 $("go").disabled=!v?.canGo||acting||busy;$("pause").disabled=!v||v.paused||acting||busy;$("showRoster").disabled=!v;
 for(const n of nodes){const d=s?.integrationCommand?.divisions?.find(x=>x.id===n.id),ui=nodeMap.get(n.id);ui.btn.dataset.state=d?d.enabled?"enabled":"disabled":"unknown";ui.state.textContent=d?d.enabled?"Enabled":"Disabled":"Locked";ui.btn.setAttribute("aria-label",n.label+" · "+ui.state.textContent);pathMap.get(n.id)[1].classList.toggle("off",!d?.enabled||v?.paused===true);}
 list("events",s?(s.audit||[]).slice(0,7).map(a=>time(a.at)+" · "+human(a.action)):[],v?"No retained activity.":"Connect to view activity.");
 $("revenueRows").replaceChildren();const currencies=s?.revenue?.currencies||[];
 if(!currencies.length)$("revenueRows").append(element("p",v?"No retained currency totals.":"Owner access required."));
 for(const c of currencies){const d=element("div",undefined,"detail-card");d.append(element("small",c.currency+" · reported resolved subtotal"),element("b",money(c.resolvedSubtotalMinor,c.currency)),element("small",count(c.paidOrders)+" purchase notifications · "+count(c.unresolvedOrders)+" unresolved"));$("revenueRows").append(d)}
 const daily=s?.revenue?.dailyPurchaseCohorts||[];for(const c of currencies){const data=daily.filter(x=>x.currency===c.currency).slice(-14);if(!data.length)continue;const peak=Math.max(1,...data.map(x=>x.resolvedSubtotalMinor));const chart=element("section",undefined,"cohort-chart");chart.append(element("p",c.currency+" · retained purchase cohorts (unverified)"));for(const x of data){const line=element("div",undefined,"cohort-line");const bar=element("span",undefined,"cohort-bar");bar.style.width=Math.max(0,Math.min(100,x.resolvedSubtotalMinor/peak*100))+"%";line.append(element("small",x.date),bar,element("small",money(x.resolvedSubtotalMinor,c.currency)));chart.append(line)}$("revenueRows").append(chart)}
 rows("optimizationRows",[["Retained observations",s?count(s.observations?.length):"—"],["Specialist metrics",s?count(s.workforceCoordination?.metrics?.length):"—"],["Recommended division",s?.intelligence?.recommended?.name??"—"],["Evidence",s?.intelligence?.recommended?human(s.intelligence.recommended.evidence):"—"],["Daily gross target",s?.profit?money(s.profit.targetDailyCents):"—"],["Reported daily run rate",s?.profit?money(s.profit.forecastDailyGrossCents??undefined):"—"],["Social drafts",s?.social?count(s.social.queue.length):"—"],["Improvement cycle",s?.improvement?s.improvement.enabled?(v?.durable?(v.paused?"Paused":"Enabled"):"Waiting for database"):"Disabled":"—"]]);
 list("recommendationRows",(s?.workforce?.latestRecommendations||[]).slice(0,6).map(x=>((nodes.find(n=>n.id===x.division)?.label)||x.division)+" · "+human(x.action)),v?"No retained commander recommendations.":"Owner access required.");
 $("resume").disabled=$("go").disabled;$("stop").disabled=$("pause").disabled;set("executionState",acting?"Request in progress":busy?"Refreshing status":v?(v.paused?"Paused · future dispatches stopped":"Local automation enabled · live progress unavailable"):"Owner data unavailable");
 rows("integrationRows",(s?.integrationCommand?.integrations||[]).map(x=>[x.name,human(x.state)]));if(!v)rows("integrationRows",[["Accounts","Owner access required"]]);
 set("terminal",v?(s.audit||[]).slice(0,10).map(a=>time(a.at)+" > "+human(a.action)).join("\n")||"No retained events":"Owner data unavailable; no shell access.");
 list("alerts",v?[...(!v.durable?["Storage is temporary; protect your backup."]:[]),...((m?.blockers||[]).map(human))]:[],v?"No reported blockers":"Owner access required.");
 renderAgents();
}
function renderAgents(){
 const s=snapshot,v=ownerView(s),q=$("agentSearch").value.trim().toLowerCase();
 const profiles=v?[...["Research","Product","Creative","Growth","Sales","Quality"].map(name=>({id:"core:"+name,name:name+" role",divisionIds:[],dependsOn:[]})),...(s.workforce.specialists||[])]:[];
 const visible=profiles.filter(p=>[p.name,p.id,...(p.divisionIds||[])].join(" ").toLowerCase().includes(q));
 set("agentSummary",v?visible.length+" of "+profiles.length+" configured roles · retained metrics only":"Owner access required.");
 $("signals").replaceChildren(...visible.map(p=>{
 const a=s.workforceCoordination?.metrics?.find(x=>x.id===p.id),b=element("button",undefined,"agent-card");
 b.type="button";b.dataset.identity=String(profiles.indexOf(p)%6);
 const status=a?"Recorded metrics":"Configured · no metrics";
 b.append(element("b",p.name,"agent-name"),element("span",status,"agent-status"),element("span",a?count(a.tasks)+" retained tasks · "+count(a.exceptions)+" exceptions":"Execution status unknown","agent-metrics"));
 b.setAttribute("aria-label",p.name+" · "+status+" · open role details");b.onclick=()=>openRole(p.id);return b;
 }));
 if(v&&!visible.length)$("signals").append(element("p","No matching roles."));
}
async function refresh(){
 if(busy||acting)return;busy=true;const generation=epoch;render();
 try{publicStatus=await request("/api/status");}catch{publicStatus=null;}
 try{{const result=await api("/status");if(generation===epoch){if(!ownerView(result))throw Error("Unexpected automation response.");session=true;snapshot=result;set("connection","Owner connected");if(result.persistence==="memory-only")set("connection","Owner connected · WARNING: records are temporary; download a backup.");set("lastChecked","Checked "+new Date().toLocaleTimeString());}}}
 catch(e){if(generation===epoch){snapshot=null;clearDetails();if(e.status===401){token="";session=false;}set("connection",e.message);set("lastChecked","Owner data unavailable; controls locked.");}}
 finally{busy=false;render();if(generation!==epoch)refresh();else if(selected&&$("detailDialog").open)openDivision(selected);}
}
function openDivision(id){
 roleView++;
 selected=id;const n=nodes.find(x=>x.id===id),d=snapshot?.integrationCommand?.divisions?.find(x=>x.id===id);
 set("detailTitle",n.label);$("detailBody").replaceChildren();detail("Status",d?d.enabled?"Enabled for local drafts":"Disabled":"Owner access required");
 if(d){detail("Channels",(d.channels||[]).join(", "));const a=snapshot.workforceCoordination?.divisions?.find(x=>x.id===id);if(a){detail("Retained runs",count(a.runs));detail("Latest review exceptions",count(a.reviewRequired));}const rec=snapshot.workforce?.latestRecommendations?.find(x=>x.division===id);if(rec)detail("Master Commander",human(rec.action));}
 $("divisionToggle").hidden=!d;$("divisionToggle").textContent=d?.enabled?"Disable division":"Enable division";$("divisionToggle").disabled=acting||busy;$("divisionRun").hidden=!d;$("divisionRun").disabled=!d?.enabled||snapshot?.paused!==false||acting||busy;dialog("detailDialog");
}
function openRole(id){const generation=++roleView;selected=null;$("divisionToggle").hidden=$("divisionRun").hidden=true;const a=snapshot?.workforceCoordination?.metrics?.find(x=>x.id===id);set("detailTitle",a?.name||id.replace("core:",""));$("detailBody").replaceChildren();const profile=snapshot?.workforce?.specialists?.find(x=>x.id===id);if(profile){detail("Eligible divisions",(profile.divisionIds||[]).map(human).join(", "));detail("Communication dependencies",(profile.dependsOn||[]).map(human).join(", ")||"None declared")}detail("Status",a?"Retained metrics available":"Configured profile; no retained metrics");detail("Current execution","Not reported by server");detail("Revenue attribution","Not measured");detail("History","Inspect recorded specialist results from up to three latest retained runs. Not live telemetry.");if(a){detail("Retained tasks",count(a.tasks));detail("Drafts / passed checks",count(a.drafts)+" / "+count(a.checks));detail("Exceptions",count(a.exceptions))}if(profile){const history=element("div",undefined,"role-history"),load=element("button","Load recent recorded results");load.type="button";load.onclick=async()=>{load.disabled=true;history.replaceChildren(element("p","Reading retained results…"));const currentEpoch=epoch;try{const runs=(snapshot?.runs||[]).slice(0,3);const results=await Promise.allSettled(runs.map(r=>api("/runs/"+encodeURIComponent(r.id))));if(generation!==roleView||currentEpoch!==epoch||!$("detailDialog").open||!snapshot)return;history.replaceChildren();let n=0;for(const item of results){if(item.status!=="fulfilled")continue;const run=item.value;for(const output of run.outputs||[]){const task=(output.specialists||[]).find(t=>t.id===id);if(!task)continue;n++;const row=element("div",undefined,"detail-card");row.append(element("b",human(output.id)+" · "+human(task.state)),element("small",time(run.at)),element("small",task.detail||"No recorded detail"));history.append(row)}}if(!n)history.append(element("p","No matching results in the requested runs."));if(results.some(x=>x.status==="rejected"))history.append(element("p","Some retained runs could not be read."));}catch{if(generation===roleView&&currentEpoch===epoch&&$("detailDialog").open)history.replaceChildren(element("p","Recorded history unavailable."))}finally{load.disabled=false}};$("detailBody").append(load,history)}dialog("detailDialog")}
async function act(fn,success){
 if(acting||busy||!snapshot||(!token&&!session)){notice("Refresh in progress or owner access required; no action sent.");return;}acting=true;render();try{await fn();notice(success);}catch(e){notice(e.message+" Refresh before retrying if execution is uncertain.");}finally{acting=false;await refresh();if(selected&&$("detailDialog").open)openDivision(selected);}
}
$("refresh").onclick=()=>refresh();$("connect").onclick=async()=>{if(token||session){try{await api("/session",{method:"DELETE"});epoch++;token="";session=false;snapshot=null;clearDetails();render();refresh();}catch(e){notice(e.message)}}else dialog("authDialog")};
$("authForm").onsubmit=async e=>{e.preventDefault();token=$("ownerToken").value.trim();$("ownerToken").value="";try{await api("/session",{method:"POST"});session=true;token="";epoch++;snapshot=null;$("authDialog").close();render();refresh();}catch(e){token="";notice(e.message);$("authDialog").close();render();}};
for(const b of document.querySelectorAll("[data-close]"))b.onclick=()=>$(b.dataset.close).close();
$("showRoster").onclick=()=>{roleView++;selected=null;$("divisionToggle").hidden=$("divisionRun").hidden=true;set("detailTitle","Configured workforce");$("detailBody").replaceChildren();for(const a of ["Research","Product","Creative","Growth","Sales","Quality"])detail(a+" Agent","Original sequential agent profile");for(const a of snapshot?.workforce?.specialists||[]){const m=snapshot?.workforceCoordination?.metrics?.find(x=>x.id===a.id);detail(a.name,count(a.divisionIds?.length)+" eligible divisions · "+count(m?.tasks)+" retained tasks");}dialog("detailDialog")};
$("divisionToggle").onclick=()=>{const id=selected,d=snapshot?.integrationCommand?.divisions?.find(x=>x.id===id);if(d&&confirm((d.enabled?"Disable ":"Enable ")+d.name+"?"))act(()=>api("/divisions/"+encodeURIComponent(id),{method:"PATCH",body:{enabled:!d.enabled}}),"Division updated.");};
$("divisionRun").onclick=()=>{const id=selected,d=snapshot?.integrationCommand?.divisions?.find(x=>x.id===id);if(d?.enabled&&!snapshot.paused&&confirm("Generate local drafts for "+d.name+"? No external publishing or spending."))act(()=>api("/run",{method:"POST",body:{scope:id,key:crypto.randomUUID()}}),"Local run accepted.");};
$("pause").onclick=()=>{if(confirm("Pause master automation?"))act(()=>api("/pause",{method:"POST",body:{paused:true}}),"Master automation paused.");};
$("go").onclick=()=>{if(!ownerView(snapshot)?.canGo)return;$("confirmGo").checked=false;$("topic").value="";dialog("goDialog");};
$("goForm").onsubmit=e=>{e.preventDefault();if(!$("confirmGo").checked||!ownerView(snapshot)?.canGo)return;if(busy||acting){notice("Refresh in progress; no Master GO request sent. Retry after refresh.");return;}const topic=$("topic").value.trim();$("goDialog").close();act(()=>api("/master-go",{method:"POST",body:{confirmLocal:true,key:crypto.randomUUID(),topic,enableImprovement:true}}),"Master GO accepted: local drafts only.");};
const modes=["matrix","quantum","cyber","gold","stealth","performance"];
function preferences(){document.body.dataset.theme=$("theme").value;document.body.dataset.reduce=String($("reduceMotion").checked);try{localStorage.setItem("kirw-visual-preferences",JSON.stringify({theme:$("theme").value,reduce:$("reduceMotion").checked}))}catch{}}
try{const p=JSON.parse(localStorage.getItem("kirw-visual-preferences")||"{}");if(modes.includes(p.theme))$("theme").value=p.theme;$("reduceMotion").checked=p.reduce===true}catch{}preferences();
$("theme").onchange=preferences;$("reduceMotion").onchange=preferences;$("settingsOpen").onclick=()=>dialog("settingsDialog");
const links=[...document.querySelectorAll(".dock a,footer a,.module-grid a")].map(a=>({href:a.getAttribute("href"),label:a.textContent.trim()}));function search(){const q=$("commandSearch").value.toLowerCase().trim();$("commandResults").replaceChildren(...links.filter(a=>a.label.toLowerCase().includes(q)).map(a=>{const el=element("a",a.label);el.href=a.href;el.onclick=()=> $("paletteDialog").close();return el}));if(!$("commandResults").children.length)$("commandResults").append(element("p","No matching module."))}
$("commandSearch").oninput=search;$("paletteOpen").onclick=()=>{search();dialog("paletteDialog");$("commandSearch").focus()};document.addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();$("paletteOpen").click()}});
$("resume").onclick=()=>$("go").click();$("stop").onclick=()=>{if(confirm("Emergency pause: stop future local dispatches. In-flight work may finish. Continue?"))act(()=>api("/pause",{method:"POST",body:{paused:true}}),"Master automation paused; in-flight work may finish.")};$("terminalRefresh").onclick=refresh;$("agentSearch").oninput=renderAgents;
render();refresh();setInterval(()=>{if(!document.hidden)refresh()},30000);
