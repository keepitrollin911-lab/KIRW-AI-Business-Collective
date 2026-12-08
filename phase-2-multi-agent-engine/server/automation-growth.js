const channels=new Set(["social","pinterest","store","course","affiliate","youtube","marketplace","website","ads","music"]);
const num=(x,max)=>Number.isSafeInteger(x)&&x>=0&&x<=max;
export function publishManifest(run){
 return {division:run.id,topic:run.topic,channels:run.channels,listing:run.artifacts.listing,seo:run.artifacts.seo,organicPlan:run.artifacts.organicPlan,state:"blocked",reason:"No verified destination, final rights/quality review or authorized publishing adapter. Paid ads and fake engagement are prohibited."};
}
export function recordObservation(s,input,now=Date.now()){
 const {division,channel,date,visits,orders,grossCents,feeCents,refundCents}=input||{};
 if(!s.runs.some(r=>r.outputs.some(o=>o.id===division))||!channels.has(channel)||typeof date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||Date.parse(date)>now||![visits,orders,grossCents,feeCents,refundCents].every(x=>num(x,1000000000)))throw Error("Invalid observation");
 const provenance=typeof input.provenance==="string"?input.provenance.trim().slice(0,180):"";
 if(!provenance)throw Error("Invalid observation provenance");
 s.observations??=[];
 const key=division+":"+channel+":"+date;
 const old=s.observations.findIndex(o=>o.key===key);
 const row={key,division,channel,date,visits,orders,grossCents,feeCents,refundCents,provenance,source:"owner_reported_unverified",recordedAt:now};
 if(old>=0)s.observations[old]=row;else{if(s.observations.length>=200)throw Error("Maximum 200 observations");s.observations.push(row);}
 return row;
}
export function optimize(observations=[]){
 const groups=new Map();for(const x of observations){const key=x.division+":"+x.channel;const g=groups.get(key)||{division:x.division,channel:x.channel,visits:0,orders:0,netCents:0};g.visits+=x.visits;g.orders+=x.orders;g.netCents+=x.grossCents-x.feeCents-x.refundCents;groups.set(key,g);}
 return [...groups.values()].map(g=>({...g,conversion:g.visits?g.orders/g.visits:null,source:"owner_reported_unverified",recommendation:g.visits<100?"Collect more observations before comparing outcomes.":g.orders===0?"Test one clearer offer or destination, without paid spend.":"Test one organic variation and compare like-for-like data; no causal conclusion."}));
}
