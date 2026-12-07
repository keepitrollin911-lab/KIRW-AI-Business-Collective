const clean=(v,max)=>String(v??"").trim().slice(0,max);
export function buildCampaign(input={}){
 const topic=clean(input.topic,100), audience=clean(input.audience,100), benefit=clean(input.benefit,150);
 if(!topic||!audience||!benefit)throw Error("Enter a product, audience and intended benefit.");
 const price=Number(input.price), fee=Number(input.fee), goal=Number(input.goal);
 if(input.price===""||input.fee===""||input.goal===""||![price,fee,goal].every(Number.isFinite)||price<0||price>100000||fee<0||fee>=100||goal<0||goal>1000000)throw Error("Enter valid price, fee (0–99.99%) and revenue goal.");
 const net=price*(1-fee/100), units=net>0?Math.ceil(goal/net):null;
 const title=topic+" | "+audience;
 const listing=[title,"Designed for "+audience+" who want to "+benefit+".","Included: [describe only verified contents].","How to use: [add actual instructions].","Before publishing: confirm file format, usage rights, contents and refund policy."].join("\n\n");
 const seo=[ "Candidate search phrases (not validated search volume):",topic,topic+" for "+audience,audience+" "+topic+" guide",topic+" checklist",benefit+" resources","Meta description draft: Explore "+topic+" for "+audience+". Review the included resources and decide if they fit your needs."].join("\n");
 const prompts=["Create an original checklist about "+topic+" for "+audience+". Aim to "+benefit+". Mark unknown claims and avoid guarantees.","Draft a beginner tutorial on "+topic+". Include actionable examples, common mistakes and a review checklist.","Propose five original product concepts for "+audience+" related to "+topic+". Clearly distinguish hypotheses from evidence.","Write three truthful product descriptions for "+topic+". Use only provided specifications and leave unsupported claims blank.","Audit a draft about "+topic+" for clarity, accuracy, rights and accessibility. Return a prioritized revision list."].map((p,i)=>"Prompt "+(i+1)+": "+p).join("\n\n");
 const posts=["Explain one real problem "+audience+" face; offer a useful original tip.","Show an actual product feature with a screen recording.","Share a before/after example you have permission to use; avoid invented outcomes.","Answer a common question about "+topic+".","Demonstrate the product in three steps.","Share a free sample with a clear disclosure and accurate link.","Summarize lessons and invite interested viewers to review the listing."].map((p,i)=>"Day "+(i+1)+": "+p+" Adapt manually for your chosen platforms.").join("\n");
 const clip=["Use only owned or licensed footage.","Hook (0–3s): introduce the problem.","Demo (3–20s): show a verified feature.","Takeaway (20–30s): explain a useful next step.","Add captions and a truthful call to action. These are suggested timings, not detected highlights."].join("\n");
 const music=["Original soundtrack brief for "+topic,"Tempo: 95 BPM; instrumental; minimal percussion and warm synth.","Create a 4-bar original loop, then vary the rhythm for the second phrase.","Keep voice-over intelligible. Confirm licenses for all samples before commercial use."].join("\n");
 return {topic,audience,benefit,price,fee,goal,net,units,listing,seo,prompts,posts,clip,music};
}
export function exportCampaign(c){
 return ["# "+c.topic+" — KIRW campaign draft","Local template output. Review before publication. Not verified market research.","## Product listing",c.listing,"## SEO",c.seo,"## Prompt pack",c.prompts,"## Organic marketing calendar",c.posts,"## Clip storyboard",c.clip,"## Music brief",c.music,"## Sales scenario","Price: $"+c.price.toFixed(2),"Assumed percentage fee: "+c.fee+"%","Net per sale before fixed fees/taxes: $"+c.net.toFixed(2),"Sales to reach modeled net goal: "+(c.units??"Not possible at zero price"),"Forecast only, not recorded revenue."].join("\n\n");
}
