// Local presentation only. Reuse the existing buttons and panels; never duplicate API actions.
const $=id=>document.getElementById(id);
const left=$("quantumLeft"),right=$("quantumRight"),workspace=$("workspaceDialog"),win=$("windowDialog"),map=$("boardMapDialog");
const defaults={left:["workforce","queue"],right:["activity","revenue","analytics","recommendations","agentPanel"],mobile:true};
const all=[...defaults.left,...defaults.right],key="kirw-quantum-workspace-v2";
const copyDefaults=()=>({left:[...defaults.left],right:[...defaults.right],mobile:defaults.mobile});
let prefs=copyDefaults(),expanded=null,returnFocus=null;
function valid(p){return p&&Array.isArray(p.left)&&Array.isArray(p.right)&&typeof p.mobile==="boolean"&&[...p.left,...p.right].length===all.length&&new Set([...p.left,...p.right]).size===all.length&&[...p.left,...p.right].every(x=>all.includes(x))}
try{const p=JSON.parse(localStorage.getItem(key)||"null");if(valid(p))prefs=p}catch{}
function save(){try{localStorage.setItem(key,JSON.stringify(prefs))}catch{}}
function el(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e}
function button(text,fn){const b=el("button",text);b.type="button";b.onclick=fn;return b}
const titles=Object.fromEntries(all.map(id=>[id,$(id).querySelector("h2").textContent.trim()]));
function arrange(){
 if(expanded)return;
 for(const id of prefs.left)left.insertBefore($(id),$("security"));
 for(const id of prefs.right)right.append($(id));
 document.body.dataset.mobileCommand=prefs.mobile?"first":"standard";
 $("mobileCommandFirst").checked=prefs.mobile;save();
}
function move(id,side,direction){
 const old=prefs.left.includes(id)?"left":"right",src=prefs[old],i=src.indexOf(id);
 if(side!==old){src.splice(i,1);prefs[side].push(id)}
 else{const j=i+direction;if(j<0||j>=src.length)return;[src[i],src[j]]=[src[j],src[i]]}
 arrange();rows();
}
function rows(){
 const host=$("workspaceRows");host.replaceChildren();
 for(const side of ["left","right"]){
  host.append(el("h3",side==="left"?"Left column":"Right column"));
  prefs[side].forEach((id,i)=>{
   const row=el("div",undefined,"workspace-row");row.append(el("strong",titles[id]));
   const controls=el("div",undefined,"workspace-actions");
   const up=button("↑ Earlier",()=>move(id,side,-1)),down=button("↓ Later",()=>move(id,side,1));
   up.disabled=i===0;down.disabled=i===prefs[side].length-1;
   for(const [btn,label] of [[up,"Move earlier"],[down,"Move later"]])btn.setAttribute("aria-label",label+" "+titles[id]);
   const other=side==="left"?"right":"left",transfer=button("Move "+other,()=>move(id,other,0));transfer.setAttribute("aria-label","Move "+titles[id]+" "+other);
   controls.append(up,down,transfer);row.append(controls);host.append(row);
  });
 }
}
$("workspaceOpen").onclick=()=>{rows();workspace.showModal()};
$("workspaceClose").onclick=()=>workspace.close();
$("workspaceReset").onclick=()=>{prefs=copyDefaults();arrange();rows()};
$("mobileCommandFirst").onchange=e=>{prefs.mobile=e.target.checked;arrange()};
arrange();
// Three bounded local layout slots, no business or account data.
const profileKey="kirw-quantum-profiles-v1";
let profiles={};try{const stored=JSON.parse(localStorage.getItem(profileKey)||"{}");for(const id of ["1","2","3"])if(valid(stored?.[id]))profiles[id]=stored[id]}catch{}
function profileStatus(){const id=$("workspaceSlot").value;$("profileLoad").disabled=!profiles[id];$("profileStatus").textContent=profiles[id]?"Workspace "+id+" saved on this device.":"Workspace "+id+" is empty."}
$("workspaceSlot").onchange=profileStatus;
$("profileSave").onclick=()=>{
 const id=$("workspaceSlot").value,next={...profiles,[id]:{left:[...prefs.left],right:[...prefs.right],mobile:prefs.mobile}};
 try{localStorage.setItem(profileKey,JSON.stringify(next));profiles=next;profileStatus()}
 catch{$("profileStatus").textContent="Not saved: browser storage unavailable. Previous saved layouts unchanged."}
};
$("profileLoad").onclick=()=>{const p=profiles[$("workspaceSlot").value];if(!valid(p))return;prefs={left:[...p.left],right:[...p.right],mobile:p.mobile};arrange();rows();profileStatus()};
profileStatus();
// Move, rather than clone, the live panel into a native dialog. Restore on every close path.
function expand(id,trigger){
 if(expanded||$(id).hidden)return;
 const panel=$(id),marker=document.createComment("workspace "+id);
 panel.before(marker);expanded={panel,marker};returnFocus=trigger;
 $("windowTitle").textContent=titles[id];$("windowContent").append(panel);win.showModal();
}
for(const id of all){
 const panel=$(id),b=button("↗ Expand",()=>expand(id,b));b.className="expand-instrument";b.setAttribute("aria-label","Expand "+titles[id]);panel.querySelector("h2").after(b);
}
$("windowClose").onclick=()=>win.close();
win.addEventListener("close",()=>{if(expanded){expanded.marker.replaceWith(expanded.panel);expanded=null}returnFocus?.focus();returnFocus=null});
// A map is a second navigation surface over the existing authorized controls.
function buildMap(){
 if(!map.open)return;
 const q=$("boardMapSearch").value.trim().toLowerCase();
 const divisions=[...$("network").querySelectorAll(".node")];
 const roles=[...$("signals").querySelectorAll("button.agent-card[data-processor-index]")];
 const make=(source,kind)=>{
  const name=source.querySelector(kind==="division"?"b":".agent-name")?.textContent||source.textContent;
  const status=source.querySelector(kind==="division"?".node-state":".agent-status")?.textContent||"Unknown";
  if(!(name+" "+status).toLowerCase().includes(q))return null;
  const b=button("",()=>{map.close();if(source.isConnected&&!source.disabled)source.click()});b.className="map-chip";
  const portrait=source.querySelector(".processor-portrait");
  if(portrait)b.append(portrait.cloneNode(true));else b.append(el("span",source.querySelector(".node-icon")?.textContent||"⬡","map-symbol"));
  b.append(el("strong",name),el("small",status));b.disabled=source.disabled;
  return b;
 };
 $("mapDivisions").replaceChildren(...divisions.map(x=>make(x,"division")).filter(Boolean));
 $("mapRoles").replaceChildren(...roles.map(x=>make(x,"role")).filter(Boolean));
 $("mapRoleStatus").textContent=roles.length?roles.length+" currently visible configured roles (uses the existing roster search).":"No visible role records. Owner access or roster search may limit results.";
}
$("boardMapOpen").onclick=()=>{$("boardMapSearch").value="";map.showModal();buildMap()};
$("boardMapClose").onclick=()=>map.close();
$("boardMapSearch").oninput=buildMap;
new MutationObserver(buildMap).observe($("signals"),{childList:true,subtree:true});
new MutationObserver(buildMap).observe($("network"),{childList:true,subtree:true,attributes:true,attributeFilter:["data-state"]});
