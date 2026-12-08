import {streams,policy} from "../public/autopilot/engine.mjs";
const all=streams.map(d=>d.id);
const video=["content","pinterest","social","youtube","ugc","clipping","ads"];
const result=(state,detail,data={})=>({state,detail,data});
const rows=(s,id)=>(s.observations||[]).filter(x=>x.division===id);
const outcomes=(s,id)=>s.runs.flatMap(r=>r.outputs.filter(o=>o.id===id));
const sum=(xs,key)=>xs.reduce((n,x)=>n+(x[key]||0),0);
const dateGroups=xs=>{const groups=new Map();for(const x of xs){const a=groups.get(x.channel)||[];a.push(x);groups.set(x.channel,a);}return [...groups].map(([channel,items])=>({channel,items:items.sort((a,b)=>b.date.localeCompare(a.date))}));};
// Local, bounded, read-only decisions and draft plans. No network, shell, credentials,
// provider calls, publishing, paid actions, state changes or execution of generated code.
export const optimizationDefinitions=[
 ["strategy-manager","Business Strategy Manager",all,[],(o,s)=>{
  const history=outcomes(s,o.id),failed=o.quality?.failures??null,visits=sum(rows(s,o.id),"visits");
  const action=failed>0?"fix_quality":failed===null?"inspect_quality":visits<100?"collect_evidence":"compare_one_offer";
  return result("review_required","Next experiment: "+action,{action,retainedOutputs:history.length,ownerReportedVisits:visits,qualityFailures:failed});
 }],
 ["competitor-research","Competitor Evidence Analyst",all,[],o=>{
  const sources=o.enrichment?.research?.sources||[],usable=sources.filter(x=>typeof x.url==="string"&&/^https:\/\/news\.ycombinator\.com\/item\?id=\d{1,20}$/.test(x.url)&&typeof x.title==="string"&&x.title.trim());
  return result(usable.length?"review_required":"blocked",usable.length?"Discussion sources need manual competitor classification; no competitor prices verified.":"No source-linked competitor evidence.",{candidateDiscussions:usable.length,verifiedCompetitors:0,verifiedPrices:0});
 }],
 ["revenue-optimization","Revenue Experiment Designer",all,[],(o,s)=>{
  const obs=rows(s,o.id),visits=sum(obs,"visits"),orders=sum(obs,"orders");
  const experiment=visits<100?"collect_baseline":orders===0?"test_offer_clarity":"test_one_offer_variant";
  return result("review_required","Plan a single-variable organic experiment; no revenue forecast.",{experiment,visits,orders,minimumVisits:100,paidSpendCents:0,source:"owner_reported_unverified",successMetric:"orders_per_visit",actualPriceChange:false});
 }],
 ["workload-manager","Workload Capacity Planner",all,[],(o,s)=>{
  const pending=outcomes(s,o.id).filter(x=>["pending","running"].includes(x.enrichment?.state)).length;
  const queued=s.schedules.filter(x=>x.enabled&&(x.scope===o.id||x.scope==="all")).length;
  const recommendation=pending>=2?"clear_existing_enrichment":queued?"use_existing_schedule":"one_local_draft_if_approved";
  return result("review_required","Capacity recommendation: "+recommendation,{pendingEnrichment:pending,matchingSchedules:queued,recommendation,changesSchedule:false});
 }],
 ["video-editing","Video Edit Planner",video,[],o=>{
  const p=o.production,lines=p?.captions||[],duration=p?.durationSeconds;
  if(!Number.isFinite(duration)||duration<=0||!lines.length)return result("blocked","No valid original media plan.");
  const cuts=lines.slice(0,12).map((_,i,a)=>({startSeconds:duration*i/a.length,endSeconds:duration*(i+1)/a.length,purpose:i===0?"hook":i===a.length-1?"review":"explanation"}));
  return result("draft_ready","Original storyboard edit decision list; no imported footage edited.",{cuts,aspectRatio:"9:16",sourceFootageVerified:false,rendered:false});
 }],
 ["software-development","Software Specification Engineer",["apps"],[],o=>result("draft_ready","Local acceptance-test specification; no generated application is executed or claimed complete.",{topic:o.topic,acceptanceTests:["Create and persist a task","Reject invalid input","Edit and delete an existing task","Recover from missing local data","Check keyboard and mobile layout"],storage:"local-first candidate",implementationVerified:false})],
 ["music-production","Music Arrangement Planner",["music"],[],o=>{
  const duration=o.production?.durationSeconds;
  if(!Number.isFinite(duration)||duration<=0)return result("blocked","Missing original audio plan.");
  return result("draft_ready","Cue and arrangement plan for original synthesized audio; no new track rendered.",{durationSeconds:duration,sections:[{start:0,end:duration/3,part:"intro"},{start:duration/3,end:duration*2/3,part:"variation"},{start:duration*2/3,end:duration,part:"outro"}],requiresListeningReview:true,rendered:false});
 }],
 ["advertising-manager","Organic Advertising Experiment Manager",["ads","affiliate","digital","prompts","apps","social","youtube","pinterest"],[],o=>result("draft_ready","Organic A/B campaign plan; no paid ad or artificial engagement.",{variants:[{id:"A",variable:"headline",angle:"practical benefit"},{id:"B",variable:"headline",angle:"specific use case"}],metric:"qualified visits",paidBudgetCents:0,automaticPosting:false,requiresDisclosure:o.id==="affiliate"})],
 ["trend-detection","Trend Comparison Analyst",all,[],(o,s)=>{
  const pairs=dateGroups(rows(s,o.id)).filter(g=>g.items.length>=2).map(({channel,items:[latest,prior]})=>({channel,latestDate:latest.date,priorDate:prior.date,visitDelta:latest.visits-prior.visits,orderDelta:latest.orders-prior.orders}));
  return result(pairs.length?"review_required":"blocked",pairs.length?"Compared latest two owner-reported dates per channel; not a statistically established trend.":"Two comparable observation dates per channel required.",{comparisons:pairs,source:"owner_reported_unverified"});
 }],
 ["security-controller"," External Action Safety Auditor".trim(),all,[],o=>{
  const safe=policy.externalActionsEnabled===false&&policy.subscriptionsEnabled===false&&policy.startupBudgetCents===0&&policy.dailyAiBudgetCents===0&&o.publication?.state==="blocked";
  return result(safe?"check_passed":"blocked","Checks local policy and publication manifest locks; not a penetration test.",{policyLocksIntact:safe,externalActions:false});
 }],
 ["system-maintenance","Retention & Maintenance Planner",all,[],(o,s)=>{
  const counts={runs:s.runs.length,schedules:s.schedules.length,observations:(s.observations||[]).length};
  const limits={runs:20,schedules:10,observations:200};
  const near=Object.keys(limits).filter(k=>counts[k]>=Math.ceil(limits[k]*0.8));
  return result(near.length?"review_required":"check_passed",near.length?"Retention or capacity review needed.":"Retained state within review thresholds.",{counts,limits,near,deleted:false});
 }],
 ["master-commander","Master Commander",all,[],(o,s,handoffs,completed)=>{
  const find=id=>completed.find(t=>t.id===id),strategy=find("strategy-manager"),security=find("security-controller"),load=find("workload-manager");
  const blocked=completed.filter(t=>["blocked","error"].includes(t.state)).map(t=>t.id);
  const action=s.paused?"master_paused":security?.state!=="check_passed"?"review_safety":strategy?.data?.action==="fix_quality"?"fix_quality":load?.data?.recommendation==="clear_existing_enrichment"?"clear_existing_enrichment":strategy?.data?.action||"review_existing_draft";
  return result("review_required","Prioritized local recommendation: "+action,{action,blockedRoles:blocked,ownerApprovalRequired:true,changesState:false});
 }]
];
