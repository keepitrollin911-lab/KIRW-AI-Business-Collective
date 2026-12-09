import {optimize} from "./automation-growth.js";
import {randomUUID} from "node:crypto";
const valid=(v,max)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
export function profitReport(s,now=Date.now()){
 const end=new Date(now).toISOString().slice(0,10),start=new Date(now-29*86400000).toISOString().slice(0,10);
 const rows=(s.observations||[]).filter(o=>o.date>=start&&o.date<=end);
 const groups=optimize(rows).sort((a,b)=>b.netCents-a.netCents);
 const gross=rows.reduce((a,o)=>a+o.grossCents,0),net=rows.reduce((a,o)=>a+o.grossCents-o.feeCents-o.refundCents,0);
 const opportunities=groups.filter(g=>g.visits>=100).map(g=>({division:g.division,channel:g.channel,action:g.orders?"Compare one organic offer variant":"Test clearer customer problem and offer",evidence:"owner_reported_unverified"}));
 return {targetDailyCents:10000,windowDays:30,source:"owner_reported_unverified_possible_overlap",grossCents:gross,subtotalBeforeOperatingCostsCents:net,forecastDailyGrossCents:rows.length?Math.round(gross/30):null,forecastMonthlyGrossCents:rows.length?gross:null,profitVerified:false,groups,opportunities,marketDiscovery:{state:"hypotheses_only",topics:[...new Set(s.runs.map(r=>r.topic).filter(Boolean))].slice(0,10)},conversionTests:groups.map(g=>({division:g.division,channel:g.channel,baseline:g.conversion,variant:"Change one headline or cover",minimumVisitsPerVariant:100,causalClaim:false})),recurringRevenue:{state:"planning_only",ideas:["Monthly template updates","Member resource library"],verifiedMonthlyCents:null},reinvestment:s.reinvestmentPlans||[],spendingEnabled:false,costCents:0};
}
export function proposeReinvestment(s,input,now=Date.now()){
 if(s.paused||input?.confirmPlanOnly!==true||!valid(input.amountCents,1000000)||input.amountCents===0||typeof input.purpose!=="string"||!input.purpose.trim()||input.purpose.length>200)throw Error("Invalid reinvestment proposal");
 s.reinvestmentPlans??=[];if(s.reinvestmentPlans.length>=50)throw Error("Maximum 50 reinvestment plans");
 const row={id:randomUUID(),amountCents:input.amountCents,purpose:input.purpose.trim(),state:"pending_owner_review",at:now,executionEnabled:false};s.reinvestmentPlans.push(row);return row;
}
export function reviewReinvestment(s,id,input,now=Date.now()){
 const row=(s.reinvestmentPlans||[]).find(r=>r.id===id);
 if(!row||row.state!=="pending_owner_review"||input?.amountCents!==row.amountCents||typeof input.approved!=="boolean"||input.confirmNoSpend!==true)throw Error("Invalid reinvestment review");
 row.state=input.approved?"owner_approved_plan_only":"rejected";row.reviewedAt=now;return row;
}
