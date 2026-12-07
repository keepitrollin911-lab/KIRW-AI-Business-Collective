export function localProduct(prompt) {
 const goal=String(prompt).split("\n")[0].slice(0,240);
 return ["LOCAL TEMPLATE — not AI research or verified market demand",goal,"# Action planner","1. Define a customer and a measurable problem.","2. Validate demand using three independent sources.","3. Create a checklist with deadlines and completion boxes.","4. Test the product and review accuracy.","5. Draft listing: A practical planner for organizing goals and next steps.","6. Obtain approval before publishing. No external action performed."].join("\n");
}
export async function runWithFallback({providers=[],systemPrompt,userPrompt,freeOnly=true,fetcher=fetch,reservePaid=()=>false}) {
 const failures=[];
 for(const p of [...providers].sort((a,b)=>Number(b.free===true)-Number(a.free===true))){
  if(!p.key || (freeOnly && p.free!==true))continue;
  try{
   const url=new URL(p.base);
   if(url.protocol!=="https:")throw new Error("HTTPS required");
   if(p.free!==true&&!reservePaid({provider:p,systemPrompt,userPrompt})){failures.push({provider:p.name,reason:"budget_locked"});continue;}
   const response=await fetcher(p.base.replace(/\/$/,"")+"/chat/completions",{method:"POST",headers:{Authorization:"Bearer "+p.key,"Content-Type":"application/json"},body:JSON.stringify({model:p.model,max_tokens:1200,messages:[{role:"system",content:systemPrompt},{role:"user",content:userPrompt}]}),signal:AbortSignal.timeout(25000)});
   const data=await response.json().catch(()=>({}));
   if(!response.ok){const msg=String(data.error?.message||"");const exhausted=/credit|quota|billing|balance/i.test(msg)||response.status===402;failures.push({provider:p.name,reason:exhausted?"credits_or_quota_exhausted":"HTTP "+response.status});continue;}
   const content=data.choices?.[0]?.message?.content;
   if(typeof content!=="string"||!content.trim())throw new Error("Empty response");
   return {mode:"live",provider:p.name,content,failures};
  }catch{failures.push({provider:p.name,reason:"provider_unavailable"});}
 }
 return {mode:"local-template",provider:null,content:localProduct(userPrompt),failures};
}
