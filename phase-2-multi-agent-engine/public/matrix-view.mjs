// Pure, testable formatting and layout helpers; no credentials or side effects.
export const nodes=Object.freeze([
 ["digital","Digital products","◇","#ffe56a"],["prompts","Prompts","⌘","#4cddff"],["apps","Apps","▦","#4cddff"],["youtube","YouTube","▶","#ff727c"],["social","Social","⌘","#4cddff"],["clipping","Clipping","✂","#ffe56a"],["ads","Ads","◁","#ff727c"],["music","Music","♫","#c28dff"],["affiliate","Affiliate","∞","#64ff91"],["teaching","Teaching","▱","#4cddff"],["freelance","Freelance","▣","#ffe56a"],["seo","SEO","◎","#4cddff"],["pinterest","Pinterest","P","#ff727c"],["ugc","UGC","♙","#ffe56a"],["content","Content","▤","#64ff91"]
].map(([id,label,icon,color],i)=>{const angle=i*Math.PI*2/15-Math.PI/2;return Object.freeze({id,label,icon,color,x:50+40*Math.cos(angle),y:50+40*Math.sin(angle)})}));
export const count=x=>Number.isSafeInteger(x)&&x>=0?String(x):"—";
export const percent=(n,d)=>Number.isFinite(n)&&Number.isFinite(d)&&d>0?Math.min(100,Math.max(0,n/d*100)):0;
export const flag=x=>x===true?"Enabled":x===false?"Disabled":"Unknown";
export const human=x=>typeof x==="string"?x.replaceAll("_"," "):"Unknown";
export const time=x=>Number.isFinite(x)?new Date(x).toLocaleString():"Unknown time";
export const money=(n,c="USD")=>{if(!Number.isSafeInteger(n)||typeof c!=="string"||!/^[A-Z]{3}$/.test(c))return "—";try{const f=new Intl.NumberFormat("en",{style:"currency",currency:c});return f.format(n/10**f.resolvedOptions().maximumFractionDigits);}catch{return n+" "+c+" minor units";}};
export function ownerView(s){
 if(!s||!s.workforce||!s.integrationCommand||!s.taskScheduler||!Array.isArray(s.integrationCommand.divisions))return null;
 const w=s.workforce,m=s.integrationCommand.master||{},q=s.taskScheduler;
 const divisions=s.integrationCommand.divisions;
 return {roles:w.totalRoles,specialists:w.specialistCount,core:w.legacyAgentCount,divisions:divisions.length,enabled:m.enabledCount,canGo:m.canRunLocal===true&&m.spendingEnabled===false&&s.externalActionsEnabled===false&&s.dailyAiBudgetCents===0,paused:s.paused,dispatches:q.dispatches,limit:q.dailyLimit,queued:q.queued||{},scheduler:q.state,durable:q.durable,latest:w.latest||null};
}
