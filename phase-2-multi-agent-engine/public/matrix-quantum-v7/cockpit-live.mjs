// KIRW approved cockpit integration layer. Read-only, same-origin, no credentials.
// The module workspace links intentionally navigate to existing owner controls;
// they never issue POST/PUT/DELETE or perform external actions.
const endpoint="/api/cockpit/overview";
const workspaceRoutes=Object.freeze({
  "Revenue dashboard":"/operations/#reports","Payhip":"/operations/#accounts",
  "YouTube":"/operations/#accounts","Pinterest":"/operations/#accounts",
  "Command":"/operations/","Processors":"/matrix-next/","Revenue":"/gold-rush/",
  "Platforms":"/automation/","Analytics":"/operations/#reports","Automation":"/operations/#plans",
  "Growth":"/gold-rush/","Accounts":"/operations/#accounts","Tools":"/backup/",
  "Workflow":"/operations/#activity","More":"/operations/",
  "E-Commerce":"/automation/","SEO":"/gold-rush/","Digital Products":"/factory/",
  "Affiliate Marketing":"/gold-rush/","Dropshipping":"/automation/",
  "Content Creation":"/content","Faceless Channels":"/content",
  "Video Clipping":"/content","AI Automation":"/automation/","Print on Demand":"/automation/",
  "Blogging":"/gold-rush/","Email Marketing":"/automation/",
  "Paid Ads Services":"/automation/","Lead Generation":"/gold-rush/",
  "Apps & Software":"/matrix-next/","SaaS Business":"/matrix-next/",
  "Online Courses":"/automation/","AI Music":"/automation/",
  "Stock Media":"/automation/","Freelancing":"/gold-rush/",
  "AI Services":"/automation/","Subscriptions":"/automation/",
  "E-Books & KDP":"/automation/","Prompt Marketplace":"/factory/"
});
const allowedPaths=new Set(["/operations/","/operations/#plans","/operations/#reports","/operations/#accounts","/operations/#activity","/backup/","/matrix-next/","/automation/","/content","/gold-rush/","/factory/"]);
function set(id,value){const el=document.getElementById(id);if(el)el.textContent=value}
function routeFor(title){return workspaceRoutes[title]||null}
document.addEventListener("kirw:detail-open",event=>{
  const title=event?.detail?.title;
  const target=document.getElementById("detailWorkspace");
  if(!target)return;
  const route=typeof title==="string"?routeFor(title):null;
  if(route&&allowedPaths.has(route)){target.href=route;target.textContent=route==="/factory/"?"OPEN PRODUCT FACTORY ↗":route==="/backup/"?"OPEN BACKUP ↗":route.startsWith("/operations/")?"OPEN OWNER OPERATIONS ↗":"OPEN EXISTING WORKSPACE ↗";target.hidden=false}
  else target.hidden=true;
});
async function getOverview(){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),4500);
  try{
    const response=await fetch(endpoint,{method:"GET",cache:"no-store",credentials:"omit",signal:controller.signal,redirect:"error"});
    if(!response.ok)throw Error("unavailable");
    const data=await response.json();
    if(data?.ok!==true||data?.source!=="kirw-server"||data?.preview!==true)throw Error("unverified");
    return data;
  }finally{clearTimeout(timer)}
}
export async function refreshCockpit(){
  try{
    const data=await getOverview();
    const n=Number.isSafeInteger(data.agents?.registered)?data.agents.registered:0;
    const j=Number.isSafeInteger(data.jobs?.stored)?data.jobs.stored:0;
    set("liveAgentCount",n+" REGISTERED");
    set("registeredAgents",String(n));
    set("liveEngineState","ONLINE · LOCAL");
    set("storedJobCount",String(j));
    // Never treat registered agents as actively operating, or stored jobs as queued.
  }catch{
    set("liveAgentCount","UNKNOWN");
    set("registeredAgents","—");
    set("liveEngineState","UNAVAILABLE");
    set("storedJobCount","—");
  }
}
refreshCockpit();
setInterval(()=>{if(!document.hidden)refreshCockpit()},60_000);
