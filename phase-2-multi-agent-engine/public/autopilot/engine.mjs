import {buildCampaign} from "../revenue/workbench.mjs";
import {makeProductBundle,validateBuyerFiles} from "../revenue/product-bundle.mjs";

// Target operating model. This prototype deliberately cannot spend or access external accounts.
export const policy=Object.freeze({version:1,edition:"prototype",mode:"autonomous-by-default",startupBudgetCents:0,dailyAiBudgetCents:0,externalActionsEnabled:false,subscriptionsEnabled:false,ownerTasks:["optional direction","initial account registration and authorization","identity checks or legally required signatures","exceptional rights, safety, billing or contract decisions"],routineReview:"automated when verified; escalate uncertainty only",noFakeEngagement:true,noSpam:true,noUnverifiedClaims:true,designUpgradeable:true});
const d=(id,name,topic,audience,benefit,format,channels)=>Object.freeze({id,name,topic,audience,benefit,format,channels:Object.freeze(channels)});
export const streams=Object.freeze([
d("content","AI content creation","Mobile productivity","Busy beginners","organize a productive day","content",["social"]),
d("pinterest","Pinterest marketing","Digital planner ideas","Planner shoppers","find practical templates","content",["pinterest"]),
d("digital","Digital products and e-commerce","Mobile business planner","New creators","organize a first launch","business",["store"]),
d("social","Social media management","Weekly content calendar","Small businesses","plan useful posts","content",["social"]),
d("teaching","Online teaching and courses","Digital product basics","New creators","outline a first digital product","course",["course"]),
d("affiliate","Affiliate marketing","Creator tool comparison","New creators","compare tools against a budget","content",["affiliate","social"]),
d("youtube","Faceless YouTube","Smartphone productivity","Mobile creators","learn a useful workflow","video",["youtube"]),
d("freelance","Freelancing","Content planning service","Small businesses","organize a content brief","service",["marketplace"]),
d("prompts","AI prompt marketplace","Creator productivity prompts","New creators","draft and review useful content","prompts",["store"]),
d("ugc","UGC content creation","Original product demo","Small brands","explain a real product feature","video",["social","marketplace"]),
d("seo","SEO and websites","Digital product discoverability","New sellers","improve listing clarity","content",["website"]),
d("clipping","Video clipping and repurposing","Original tutorial clips","Content creators","plan concise highlights","video",["youtube","social"]),
d("ads","Advertising and monetization","Educational content campaign","Relevant audiences","discover useful products","content",["social","ads"]),
d("music","Music creation and production","Original instrumental loop","Video creators","plan a suitable soundtrack","music",["music"]),
d("apps","Software and app marketplace","Mobile workflow organizer","Independent creators","organize project tasks","service",["store"])
]);
export const capabilities=Object.freeze([
{id:"local_templates",state:"ready",description:"Deterministic drafts and product files"},
{id:"research",state:"missing",description:"Authorized public-source research with source citations"},
{id:"ai",state:"missing",description:"Verified zero-cost or later owner-authorized AI inference"},
{id:"render",state:"missing",description:"Original graphics, audio and video rendering, editing and captioning"},
{id:"quality",state:"missing",description:"Evidence, asset rights, accuracy and compliance verification"},
{id:"accounts",state:"missing",description:"Owner-authorized OAuth/account connections and scopes"},
{id:"publish",state:"missing",description:"Official platform listing, upload and scheduling adapters"},
{id:"analytics",state:"missing",description:"Verified platform analytics, receipts and feedback"},
{id:"scheduler",state:"missing",description:"Durable worker, retries and recurring orchestration"},
{id:"billing",state:"locked",description:"Subscriptions, paid ads and paid model calls require separate authorization"}
].map(Object.freeze));
export const stages=Object.freeze(["idea","research","selection","draft","production","editing","captioning","seo","quality","package","listing","schedule","publish","promote","analytics","optimize","repeat"]);
const txt=(v,max)=>typeof v==="string"?v.trim().slice(0,max):"";
export function runPrototype(id,options={}){
 const s=streams.find(x=>x.id===id);
 if(!s)throw Error("Unknown revenue division");
 const topic=txt(options.topic,100)||s.topic;
 const c=buildCampaign({topic,audience:s.audience,benefit:s.benefit,price:0,fee:0,goal:0});
 const bundle=["business","prompts"].includes(s.format)?makeProductBundle(c,s.format):null;
 if(bundle)validateBuyerFiles(bundle.type,bundle.files);
 const artifacts={listing:bundle?.listing||c.listing,seo:c.seo,organicPlan:c.posts,scriptPlan:c.clip,musicBrief:c.music,promptDraft:c.prompts,buyerFiles:bundle?.files||[],format:s.format};
 const outputs={
 idea:{state:"draft",detail:"Generated candidate hypothesis, not validated demand: "+topic},
 research:{state:"blocked",detail:"No verified research adapter or source evidence."},
 selection:{state:"provisional",detail:"Prototype candidate only; do not claim market validation."},
 draft:{state:"draft",detail:"Generated local text templates automatically."},
 production:{state:bundle?"draft":"blocked",detail:bundle?"Generated draft buyer files; quality and rights not verified.":"Actual asset or service production adapter required."},
 editing:{state:"blocked",detail:"No AI/media editor or verified source assets."},
 captioning:{state:"blocked",detail:"No media transcript or caption renderer."},
 seo:{state:"draft",detail:"Generated candidate keywords; no search-volume verification."},
 quality:{state:"blocked",detail:"No independent verification of claims, rights or final artifacts."},
 package:{state:bundle?"draft":"blocked",detail:bundle?"Buyer file structure validated, not approved for sale.":"No verified final assets."},
 listing:{state:"draft",detail:"Generated draft listing; not uploaded."},
 schedule:{state:"blocked",detail:"Durable scheduler and authorized destination required."},
 publish:{state:"blocked",detail:"External publishing disabled; quality, rights and account authorization required."},
 promote:{state:"draft",detail:"Organic campaign outline only. Paid ads and invalid clicks prohibited."},
 analytics:{state:"blocked",detail:"No connected sales or traffic data."},
 optimize:{state:"blocked",detail:"No observed performance data."},
 repeat:{state:"blocked",detail:"Persistent worker and verified feedback required."}
 };
 return {id:s.id,name:s.name,topic,channels:s.channels,status:"prototype_drafts_only",costCents:0,externalActions:0,stages:stages.map(stage=>({stage,...outputs[stage]})),artifacts};
}
export function runCollective(options={}){
 return streams.map(s=>runPrototype(s.id,{topic:options.topic}));
}
export function summarize(runs){
 return {streams:runs.length,draftSteps:runs.flatMap(r=>r.stages).filter(s=>s.state==="draft").length,blockedSteps:runs.flatMap(r=>r.stages).filter(s=>s.state==="blocked").length,costCents:runs.reduce((n,r)=>n+r.costCents,0),externalActions:runs.reduce((n,r)=>n+r.externalActions,0)};
}
