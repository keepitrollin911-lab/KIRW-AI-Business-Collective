// Fixed same-origin directory. No external links, embedded credentials or automatic mutations.
export const modules=Object.freeze([
 ["factory","Product factory","Create and inspect local digital product packages","Production","/factory/"],
 ["commercial","Commercial center","Product checks, delivery evidence and clip planning","Production","/commercial/"],
 ["media","Media studio","Local media and caption tools","Production","/media-studio/"],
 ["content","Content studio","Rights-aware faceless content workflows","Production","/content"],
 ["social","Social distribution","Draft scheduling and reviewed publication handoff","Growth","/social/"],
 ["profit","Revenue optimizer","Owner-reported observations and revenue targets","Growth","/profit/"],
 ["revenue","Revenue intelligence","Retained purchase and refund notifications","Growth","/revenue/"],
 ["monetization","Growth and music studio","SEO drafts, affiliate and membership plans, original audio","Growth","/monetization/"],
 ["supervised","Phase 9 supervised launch","Readiness gates and isolated product and recovery rehearsal","Operations","/supervised/"],
 ["launch-control","Commercial launch control","Order reviews, support drafts and bounded improvement cycle","Operations","/launch-control/"],
 ["launch","Launch kit","Existing launch preparation tools","Growth","/launch/"],
 ["automation","Automation management","Schedules, approvals and local execution","Operations","/automation/"],
 ["autopilot","Autopilot","Existing automation planning tools","Operations","/autopilot/"],
 ["divisions","Income divisions","Inspect business streams","Operations","/divisions/"],
 ["foundation","Foundation and account manager","Storage and authorized read-only account checks","Infrastructure","/foundation/"],
 ["readiness","Launch readiness","Inspect blockers before external activation","Infrastructure","/readiness/"],
 ["backup","Private backup","Owner-protected data recovery","Infrastructure","/backup/"],
 ["ledger","Original business builder","Existing product and ledger tools","Legacy","/gold-rush"],
 ["commander","Original agent commander","Existing agent workflow controls","Legacy","/commander.html"],
 ["legacy","Legacy dashboard","Previous dashboard interface","Legacy","/legacy-dashboard.html"],
 ["classic","Classic Matrix dashboard","Original production entry point","Legacy","/matrix-classic/"]
].map(([id,title,description,category,path])=>Object.freeze({id,title,description,category,path})));
export function filterModules(query=""){const q=String(query).trim().toLowerCase();return modules.filter(m=>[m.title,m.description,m.category].join(" ").toLowerCase().includes(q))}
export function improvementView(s){
 if(!s)return null;
 const i=s.improvement,p=s.profit,r=s.revenue;
 const evidence=i?.evidence;
 return {configured:typeof i?.enabled==="boolean",enabled:i?.enabled===true,paused:s.paused===true,durable:s.taskScheduler?.durable===true,last:i?.last||null,evidence:evidence?.evidence?.status||null,evidenceTopic:evidence?.topic||null,evidenceAt:evidence?.at||null,target:Number.isSafeInteger(p?.targetDailyCents)?p.targetDailyCents:null,observationGroups:Array.isArray(p?.groups)?p.groups.length:null,orderNotifications:Array.isArray(r?.currencies)?r.currencies.reduce((n,c)=>n+(Number.isSafeInteger(c.paidOrders)?c.paidOrders:0),0):null,reconciliation:Number.isSafeInteger(r?.reviewCount)?r.reviewCount:null,spendingLocked:i?.spendingEnabled===false,externalLocked:i?.externalPublishing===false};
}
