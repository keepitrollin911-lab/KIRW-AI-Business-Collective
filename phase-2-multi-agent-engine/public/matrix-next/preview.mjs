import {modules,filterModules,improvementView} from "./modules.mjs";
import {nodes,count,percent,flag,human,time,money,ownerView} from "../matrix-view.mjs";
const $=id=>document.getElementById(id),svgNS="http://www.w3.org/2000/svg";
let token="",session=false,snapshot=null,publicStatus=null,selected=null,epoch=0,busy=false,acting=false,roleView=0;
const set=(id,v)=>{$(id).textContent=v??"—"};
const notice=v=>set("notice",v);
function clearDetails(){roleView++;selected=null;for(const id of ["detailDialog","goDialog","agentNetworkDialog"]){if($(id).open)$(id).close();} $("detailBody").replaceChildren();$("topic").value="";$("confirmGo").checked=false;notice("");}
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
 renderRevenueChart();
 rows("optimizationRows",[["Retained observations",s?count(s.observations?.length):"—"],["Specialist metrics",s?count(s.workforceCoordination?.metrics?.length):"—"],["Recommended division",s?.intelligence?.recommended?.name??"—"],["Evidence",s?.intelligence?.recommended?human(s.intelligence.recommended.evidence):"—"],["Daily gross target",s?.profit?money(s.profit.targetDailyCents):"—"],["Reported daily run rate",s?.profit?money(s.profit.forecastDailyGrossCents??undefined):"—"],["Social drafts",s?.social?count(s.social.queue.length):"—"],["Improvement cycle",s?.improvement?s.improvement.enabled?(v?.durable?(v.paused?"Paused":"Enabled"):"Waiting for database"):"Disabled":"—"]]);
 list("recommendationRows",(s?.workforce?.latestRecommendations||[]).slice(0,6).map(x=>((nodes.find(n=>n.id===x.division)?.label)||x.division)+" · "+human(x.action)),v?"No retained commander recommendations.":"Owner access required.");
 $("resume").disabled=$("go").disabled;$("stop").disabled=$("pause").disabled;set("executionState",acting?"Request in progress":busy?"Refreshing status":v?(v.paused?"Paused · future dispatches stopped":"Local automation enabled · live progress unavailable"):"Owner data unavailable");
 rows("integrationRows",(s?.integrationCommand?.integrations||[]).map(x=>[x.name,human(x.state)]));if(!v)rows("integrationRows",[["Accounts","Owner access required"]]);
 set("terminal",v?(s.audit||[]).slice(0,10).map(a=>time(a.at)+" > "+human(a.action)).join("\n")||"No retained events":"Owner data unavailable; no shell access.");
 list("alerts",v?[...(!v.durable?["Storage is temporary; protect your backup."]:[]),...((m?.blockers||[]).map(human))]:[],v?"No reported blockers":"Owner access required.");
 set("reactorOwner",v?"Verified":"Locked");set("reactorReady",v?(v.paused?"Paused":v.canGo?"Enabled":"Unavailable"):"Unavailable");set("reactorExternal",s?.externalActionsEnabled===false?"Locked":"Unknown");$("networkOpen").disabled=!v||!(s?.workforce?.specialists||[]).length;document.body.dataset.reactor=acting?"request":!v?"locked":v.paused?"paused":v.canGo?"ready":"locked";
 renderMission();renderAgents();if($("agentNetworkDialog").open)renderDependencies();
}
function renderMission(){
 const v=ownerView(snapshot),m=improvementView(v?snapshot:null);
 set("missionState",!m?"Owner access required.":!m.configured?"Improvement status unavailable.":!m.enabled?"Disabled":!m.durable?"Enabled · waiting for durable storage":m.paused?"Paused · no future cycles":"Enabled · daily local recommendation cycle");
 rows("missionRows",[["Daily gross target",money(m?.target)],["Last cycle",time(m?.last?.at)],["Last recommendation",m?.last?.action||"—"],["Public evidence",m?.evidence?human(m.evidence):"Not recorded"],["Evidence topic",m?.evidenceTopic||"—"],["Evidence collected",time(m?.evidenceAt)],["Owner-reported channel groups",count(m?.observationGroups)],["Retained purchase notifications",count(m?.orderNotifications)],["Reconciliation required",count(m?.reconciliation)],["Verified profit","Unavailable"],["External publication",m?.externalLocked?"Locked":"Unknown"],["Spending",m?.spendingLocked?"Locked":"Unknown"]]);
 $("missionToggle").disabled=!m?.configured||busy||acting;$("missionToggle").textContent=m?.enabled?"Disable daily improvement":"Enable daily improvement";
}
function renderDirectory(){
 const visible=filterModules($("moduleSearch").value);$("moduleCards").replaceChildren(...visible.map(m=>{const a=element("a",undefined,"module-card");a.href=m.path;a.append(element("small",m.category),element("b",m.title),element("span",m.description));return a}));set("moduleCount",visible.length+" of "+modules.length+" modules");
}
function renderRevenueChart(){
 const report=ownerView(snapshot)?snapshot.revenue:null, currencies=report?.currencies||[],sel=$("revenueCurrency"),previous=sel.value;
 sel.replaceChildren(...currencies.map(c=>{const o=element("option",c.currency);o.value=c.currency;return o}));if(currencies.some(c=>c.currency===previous))sel.value=previous;sel.disabled=!currencies.length;
 const host=$("revenueChart");host.replaceChildren();const currency=sel.value,measure=$("revenueMeasure").value,limit=Number($("revenueWindow").value);
 if(!report||!currency){host.append(element("p",report?"No retained currency cohorts.":"Connect owner access to view revenue."));return}
 const labels={resolvedSubtotalMinor:"Resolved subtotal",reportedGrossMinor:"Reported gross",reportedFullRefundMinor:"Reported full refunds"};
 const data=(report.dailyPurchaseCohorts||[]).filter(x=>x.currency===currency&&Number.isSafeInteger(x[measure])&&x[measure]>=0).sort((a,b)=>a.date.localeCompare(b.date)).slice(-limit);
 if(!data.length){host.append(element("p","No retained values for this measure."));return}
 const sum=data.reduce((n,x)=>n+x[measure],0),peak=Math.max(1,...data.map(x=>x[measure]));
 host.append(element("small",currency+" · "+labels[measure]+" · unverified retained notifications"),element("strong",money(sum,currency),"revenue-total"),element("small",data.length+" retained purchase dates, not a continuous daily series"));
 const svg=document.createElementNS(svgNS,"svg");svg.setAttribute("viewBox","0 0 320 150");svg.setAttribute("role","img");svg.setAttribute("aria-label",labels[measure]+" by retained purchase date in "+currency);svg.setAttribute("class","revenue-plot");svg.dataset.currency=currency;svg.dataset.sum=String(sum);svg.dataset.peak=String(Math.max(...data.map(x=>x[measure])));svg.dataset.dates=String(data.length);
 const add=(tag,attrs,label)=>{const e=document.createElementNS(svgNS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(label!==undefined)e.textContent=label;svg.append(e);return e};
 for(const y of [18,48,78,108,138])add("path",{d:"M8 "+y+" H312",class:"revenue-grid"});
 const slot=304/data.length;data.forEach((x,i)=>{const h=x[measure]/peak*120;const rect=add("rect",{x:8+i*slot+slot*.15,y:138-h,width:slot*.7,height:h,rx:2,class:"revenue-bar"});rect.dataset.date=x.date;rect.dataset.minor=String(x[measure]);const t=document.createElementNS(svgNS,"title");t.textContent=x.date+": "+money(x[measure],currency);rect.append(t)});
 host.append(svg);const details=element("details"),summary=element("summary","View exact values");details.append(summary);const table=element("table",undefined,"revenue-table"),thead=element("thead"),tr=element("tr");for(const name of ["Purchase date",labels[measure]]){const th=element("th",name);th.scope="col";tr.append(th)}thead.append(tr);table.append(thead);const tbody=element("tbody");for(const x of data){const row=element("tr");row.append(element("td",x.date),element("td",money(x[measure],currency)));tbody.append(row)}table.append(tbody);details.append(table);host.append(details);
}
function renderDependencies(){
 const profiles=ownerView(snapshot)?snapshot.workforce.specialists||[]:[],sel=$("networkRole"),previous=sel.value;
 sel.replaceChildren(...profiles.map(p=>{const o=element("option",p.name);o.value=p.id;return o}));if(profiles.some(p=>p.id===previous))sel.value=previous;
 const profile=profiles.find(p=>p.id===sel.value),graph=$("dependencyGraph"),list=$("dependencyList");graph.replaceChildren();list.replaceChildren();$("networkDetails").disabled=!profile;
 if(!profile){list.append(element("p","No authorized dependency data."));return}
 const upstream=profiles.filter(p=>(profile.dependsOn||[]).includes(p.id)),downstream=profiles.filter(p=>(p.dependsOn||[]).includes(profile.id));
 const svg=(tag,attrs,label)=>{const e=document.createElementNS(svgNS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(label!==undefined)e.textContent=label;graph.append(e);return e};
 const groups=[{name:"Upstream",items:upstream,x:58},{name:"Downstream",items:downstream,x:262}];
 for(const g of groups){svg("text",{x:g.x,y:17,"text-anchor":"middle",class:"dependency-label"},g.name);const shown=g.items.slice(0,6);shown.forEach((p,i)=>{const y=40+(i+1)*160/(shown.length+1);const x1=g.name==="Upstream"?g.x:160,x2=g.name==="Upstream"?160:g.x,y1=g.name==="Upstream"?y:110,y2=g.name==="Upstream"?110:y;svg("path",{d:"M"+x1+" "+y1+" L"+x2+" "+y2,class:"dependency-wire"});svg("circle",{cx:g.x,cy:y,r:12,class:"dependency-node"});svg("text",{x:g.x,y:y+3,"text-anchor":"middle",class:"dependency-label"},String(i+1))});}
 svg("circle",{cx:160,cy:110,r:26,class:"dependency-center"});svg("text",{x:160,y:114,"text-anchor":"middle",class:"dependency-label"},"CORE");
 list.append(element("p","Selected: "+profile.name));for(const g of groups){const section=element("section",undefined,"dependency-group");section.append(element("h3",g.name+" ("+g.items.length+")"));if(!g.items.length)section.append(element("p","None declared"));g.items.forEach((p,i)=>{const btn=element("button",(i+1)+". "+p.name);btn.type="button";btn.onclick=()=>{sel.value=p.id;renderDependencies()};section.append(btn)});list.append(section)}if(upstream.length>6||downstream.length>6)list.append(element("p","Diagram shows first six per direction; all dependencies are listed."));
}
function renderAgents(){
 const s=snapshot,v=ownerView(s),q=$("agentSearch").value.trim().toLowerCase();
 const profiles=v?[...["Research","Product","Creative","Growth","Sales","Quality"].map(name=>({id:"core:"+name,name:name+" role",divisionIds:[],dependsOn:[]})),...(s.workforce.specialists||[])]:[];
 const visible=profiles.filter(p=>[p.name,p.id,...(p.divisionIds||[])].join(" ").toLowerCase().includes(q));
 set("agentSummary",v?visible.length+" of "+profiles.length+" configured roles · retained metrics only":"Owner access required.");
 $("signals").replaceChildren(...visible.map(p=>{
 const a=s.workforceCoordination?.metrics?.find(x=>x.id===p.id),b=element("button",undefined,"agent-card");
 b.type="button";b.dataset.identity=String(profiles.indexOf(p)%6);b.dataset.processorIndex=String(profiles.indexOf(p));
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
function openRole(id){const generation=++roleView;selected=null;$("divisionToggle").hidden=$("divisionRun").hidden=true;const a=snapshot?.workforceCoordination?.metrics?.find(x=>x.id===id);const profile=snapshot?.workforce?.specialists?.find(x=>x.id===id);set("detailTitle",a?.name||profile?.name||id.replace("core:",""));$("detailBody").replaceChildren();detail("Role identifier",id);detail("Role type",profile?"Configured specialist":"Core role profile");if(profile){detail("Eligible divisions",(profile.divisionIds||[]).map(human).join(", "));detail("Communication dependencies",(profile.dependsOn||[]).map(human).join(", ")||"None declared")}detail("Status",a?"Retained metrics available":"Configured profile; no retained metrics");detail("Current execution","Not reported by server");detail("Revenue attribution","Not measured");detail("History","Inspect recorded specialist results from up to three latest retained runs. Not live telemetry.");if(a){detail("Retained tasks",count(a.tasks));detail("Drafts / passed checks",count(a.drafts)+" / "+count(a.checks));detail("Exceptions",count(a.exceptions))}if(profile){const history=element("div",undefined,"role-history"),load=element("button","Load recent recorded results");load.type="button";load.onclick=async()=>{load.disabled=true;history.replaceChildren(element("p","Reading retained results…"));const currentEpoch=epoch;try{const runs=(snapshot?.runs||[]).slice(0,3);const results=await Promise.allSettled(runs.map(r=>api("/runs/"+encodeURIComponent(r.id))));if(generation!==roleView||currentEpoch!==epoch||!$("detailDialog").open||!snapshot)return;history.replaceChildren();let n=0;for(const item of results){if(item.status!=="fulfilled")continue;const run=item.value;for(const output of run.outputs||[]){const task=(output.specialists||[]).find(t=>t.id===id);if(!task)continue;n++;const row=element("div",undefined,"detail-card");row.append(element("b",human(output.id)+" · "+human(task.state)),element("small",time(run.at)),element("small",task.detail||"No recorded detail"));history.append(row)}}if(!n)history.append(element("p","No matching results in the requested runs."));if(results.some(x=>x.status==="rejected"))history.append(element("p","Some retained runs could not be read."));}catch{if(generation===roleView&&currentEpoch===epoch&&$("detailDialog").open)history.replaceChildren(element("p","Recorded history unavailable."))}finally{load.disabled=false}};$("detailBody").append(load,history)}dialog("detailDialog")}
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
const panels=["activity","recommendations","queue"];
function preferences(){const layout=$("layoutMode").value,density=$("density").value,hidden=panels.filter(id=>!document.querySelector('[data-panel="'+id+'"]').checked);document.body.dataset.theme=$("theme").value;document.body.dataset.reduce=String($("reduceMotion").checked);document.body.dataset.layout=layout;document.body.dataset.density=density;for(const id of panels)$(id).hidden=hidden.includes(id);try{localStorage.setItem("kirw-visual-preferences",JSON.stringify({theme:$("theme").value,reduce:$("reduceMotion").checked,layout,density,hidden}))}catch{}}
try{const p=JSON.parse(localStorage.getItem("kirw-visual-preferences")||"{}");if(modes.includes(p.theme))$("theme").value=p.theme;$("reduceMotion").checked=p.reduce===true;if(["balanced","revenue","agents"].includes(p.layout))$("layoutMode").value=p.layout;if(["comfortable","compact"].includes(p.density))$("density").value=p.density;for(const id of panels)document.querySelector('[data-panel="'+id+'"]').checked=!(Array.isArray(p.hidden)&&p.hidden.includes(id))}catch{}preferences();
for(const id of ["theme","reduceMotion","layoutMode","density"])$(id).onchange=preferences;for(const input of document.querySelectorAll("[data-panel]"))input.onchange=preferences;$("resetVisual").onclick=()=>{$("theme").value="matrix";$("reduceMotion").checked=false;$("layoutMode").value="balanced";$("density").value="comfortable";for(const input of document.querySelectorAll("[data-panel]"))input.checked=true;preferences()};for(const id of ["revenueCurrency","revenueWindow","revenueMeasure"])$(id).onchange=renderRevenueChart;
$("settingsOpen").onclick=()=>dialog("settingsDialog");
const links=[...modules.map(m=>({href:m.path,label:m.title})),...Array.from(document.querySelectorAll(".mission-nav a,.dock a,footer a,.module-grid a"),a=>({href:a.getAttribute("href"),label:a.textContent.trim()}))];function search(){const q=$("commandSearch").value.toLowerCase().trim();$("commandResults").replaceChildren(...links.filter(a=>a.label.toLowerCase().includes(q)).map(a=>{const el=element("a",a.label);el.href=a.href;el.onclick=()=> $("paletteDialog").close();return el}));if(!$("commandResults").children.length)$("commandResults").append(element("p","No matching module."))}
$("commandSearch").oninput=search;$("paletteOpen").onclick=()=>{search();dialog("paletteDialog");$("commandSearch").focus()};document.addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();$("paletteOpen").click()}});
$("resume").onclick=()=>$("go").click();$("stop").onclick=()=>{if(confirm("Emergency pause: stop future local dispatches. In-flight work may finish. Continue?"))act(()=>api("/pause",{method:"POST",body:{paused:true}}),"Master automation paused; in-flight work may finish.")};$("terminalRefresh").onclick=refresh;$("agentSearch").oninput=renderAgents;$("networkOpen").onclick=()=>{renderDependencies();dialog("agentNetworkDialog")};$("networkRole").onchange=renderDependencies;$("networkDetails").onclick=()=>{const id=$("networkRole").value;if(!ownerView(snapshot)||!snapshot.workforce.specialists.some(p=>p.id===id))return;$("agentNetworkDialog").close();openRole(id)};$("mobileMore").onclick=()=>$("paletteOpen").click();
$("moduleSearch").oninput=renderDirectory;renderDirectory();$("missionToggle").onclick=()=>{const m=improvementView(ownerView(snapshot)?snapshot:null);if(!m?.configured||busy||acting)return;const enabled=!m.enabled;if(confirm((enabled?"Enable":"Disable")+" daily local improvement? No purchases, paid AI or external publication."))act(()=>api("/improvement/configure",{method:"POST",body:{enabled,confirmLocal:true}}),"Improvement preference updated.")};
render();refresh();setInterval(()=>{if(!document.hidden)refresh()},30000);
