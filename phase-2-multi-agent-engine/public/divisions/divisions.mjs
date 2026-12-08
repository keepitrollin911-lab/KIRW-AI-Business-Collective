export const divisions=Object.freeze([
{id:"content",name:"AI content creation",existing:"Content engine",route:"/content",tasks:["Draft three useful original posts","Create a short script and caption","Review claims, rights and accessibility"],deliverable:"Content pack"},
{id:"pinterest",name:"Pinterest marketing",existing:"New",route:"/revenue/",tasks:["Draft five distinct pin titles and descriptions","Design a pin concept for each title","Verify destination and relevant keywords; publish manually"],deliverable:"Pin campaign"},
{id:"digital",name:"Digital product selling",existing:"Product factory",route:"/revenue/",tasks:["Define a small buyer problem","Create and test a downloadable bundle","Verify the listing and delivery before publishing"],deliverable:"Buyer product"},
{id:"social",name:"Social media management",existing:"Expanded",route:"/content",tasks:["Outline a client-approved content calendar","Draft captions and a review checklist","Prepare a weekly report template; obtain client approval"],deliverable:"Social management pack"},
{id:"teaching",name:"Online teaching",existing:"New",route:"/revenue/",tasks:["Define a learning outcome within your expertise","Write a lesson outline and practice exercise","Prepare a quiz and review answer accuracy"],deliverable:"Mini-course plan"},
{id:"affiliate",name:"Affiliate marketing",existing:"Expanded",route:"/revenue/",tasks:["Find a relevant program and review its terms manually","Draft a useful comparison based on verified product facts","Add clear commission disclosure and check approved links"],deliverable:"Affiliate campaign"},
{id:"youtube",name:"Faceless YouTube",existing:"Content engine",route:"/content",tasks:["Write an original educational script and shot list","Prepare captions and a thumbnail concept","Verify footage and music rights; upload manually"],deliverable:"Video production plan"},
{id:"freelance",name:"Freelancing",existing:"New",route:"/revenue/",tasks:["Define a service you can actually deliver","Prepare a sample and scope with revision limits","Draft a tailored proposal; submit manually"],deliverable:"Service offer"},
{id:"prompts",name:"AI prompt products",existing:"Product bundles",route:"/revenue/",tasks:["Select a specific repeatable task","Create prompts with inputs and examples","Test results and package only verified files"],deliverable:"Prompt pack"},
{id:"ugc",name:"UGC content creation",existing:"New",route:"/content",tasks:["Create an original product demo concept","Draft a shot list and disclosure","Obtain brand approval and verify usage rights"],deliverable:"UGC brief"}
]);
const clean=(s,max)=>typeof s==="string"?s.trim().slice(0,max):"";
export function buildDivisionPlan(id,input={}){
 const d=divisions.find(x=>x.id===id);if(!d)throw Error("Unknown division");
 const topic=clean(input.topic,120),audience=clean(input.audience,120);
 if(!topic||!audience)throw Error("Enter a topic or offer and intended audience");
 return {id,name:d.name,topic,audience,deliverable:d.deliverable,route:d.route,tasks:d.tasks.map((task,i)=>({id:i+1,task})),review:"Check accuracy, rights, disclosures and platform rules. No external action or spending authorized."};
}
export function exportPlan(p,completed=[]){
 const clean=buildDivisionPlan(p.id,p);
 if(!Array.isArray(completed)||completed.some(x=>![1,2,3].includes(x)))throw Error("Invalid task selection");
 return ["# KIRW — "+clean.name,"Topic: "+clean.topic,"Audience: "+clean.audience,"Deliverable: "+clean.deliverable,"Local template plan; not a finished asset or verified market demand.",...clean.tasks.map(t=>"- ["+(completed.includes(t.id)?"x":" ")+"] "+t.task),clean.review].join("\n\n");
}
