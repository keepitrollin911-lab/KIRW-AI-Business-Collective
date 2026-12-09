import {profitReport} from "./automation-profit.js";
import {revenueReport} from "./automation-revenue.js";
import {publicResearch} from "./automation-adapters.js";
export function improvementReport(s){return {enabled:s.improvement?.enabled===true,last:s.improvement?.last||null,evidence:s.improvement?.evidence||null,sales:revenueReport(s),targetDailyCents:10000,costCents:0,externalPublishing:false,spendingEnabled:false}}
export function configureImprovement(s,input){if(typeof input?.enabled!=="boolean"||input.confirmLocal!==true)throw Error("Invalid improvement configuration");s.improvement={...s.improvement,enabled:input.enabled};return improvementReport(s)}
export function improvementTick(s,{durable=false,now=Date.now()}={}){if(!durable||s.paused||!s.improvement?.enabled||now-(s.improvement.last?.at||0)<86400000)return null;const p=profitReport(s,now),g=p.groups.find(x=>x.visits>=100);const row={at:now,action:g?g.recommendation:"Collect qualified traffic and sales observations",division:g?.division||null,source:"owner_reported_unverified",costCents:0};s.improvement.last=row;return row}
export async function collectEvidence(topic,options){return {topic,evidence:await publicResearch(topic,options),costCents:0}}
export function saveEvidence(s,result,now=Date.now()){if(s.paused||!s.improvement?.enabled)throw Error("Invalid improvement: paused or disabled");s.improvement.evidence={...result,at:now};return improvementReport(s)}
