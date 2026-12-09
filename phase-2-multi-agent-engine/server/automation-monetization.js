import {randomUUID} from "node:crypto";
import {findOutput} from "./automation-packaging.js";
const clean=(v,n)=>typeof v==="string"?v.trim().slice(0,n):"";
export function seoDraft(s,runId,division){const {out}=findOutput(s,runId,division);const topic=clean(out.topic,100);return {title:topic.slice(0,60),description:("Explore practical resources for "+topic+". Review the details and choose what fits your needs.").slice(0,155),keywords:[topic,topic+" guide",topic+" template"],existingPlan:out.artifacts.seo,searchVolumeVerified:false,indexed:false,costCents:0}}
export function addMonetizationPlan(s,input,now=Date.now()){
 if(s.paused||input?.confirmDraft!==true||!["affiliate","membership"].includes(input.kind))throw Error("Invalid monetization plan");
 const title=clean(input.title,100);if(!title)throw Error("Invalid title");
 let url=null,monthlyCents=null;
 if(input.kind==="affiliate"){try{const u=new URL(input.url);if(u.protocol!=="https:"||u.username||u.password||u.port||u.href.length>500)throw Error();url=u.href}catch{throw Error("Invalid affiliate URL")}}
 else{monthlyCents=input.monthlyCents;if(!Number.isSafeInteger(monthlyCents)||monthlyCents<100||monthlyCents>100000)throw Error("Invalid membership price")}
 s.monetizationPlans??=[];if(s.monetizationPlans.length>=50)throw Error("Maximum 50 monetization plans");
 const row={id:randomUUID(),kind:input.kind,title,url,monthlyCents,disclosure:input.kind==="affiliate"?"We may earn a commission if you purchase through this link.":null,state:"draft",at:now,externalActions:false};s.monetizationPlans.push(row);return row;
}
export function monetizationReport(s){return {plans:s.monetizationPlans||[],verifiedCommissionCents:null,verifiedRecurringCents:null,billingEnabled:false,publishingEnabled:false,costCents:0}}
export function originalTrack({tempo=100,seconds=15,style="ambient"}={}){
 if(!Number.isInteger(tempo)||tempo<60||tempo>160||!Number.isInteger(seconds)||seconds<5||seconds>30||!["ambient","pulse"].includes(style))throw Error("Invalid music settings");
 const rate=16000,count=rate*seconds,b=Buffer.alloc(44+count*2);b.write("RIFF",0);b.writeUInt32LE(b.length-8,4);b.write("WAVEfmt ",8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write("data",36);b.writeUInt32LE(count*2,40);
 const beat=60/tempo,notes=[48,55,60,57,50,57,62,55];for(let i=0;i<count;i++){const t=i/rate,k=Math.floor(t/beat),phase=t%beat,f=440*2**((notes[k%8]-69)/12),env=Math.min(1,phase/.03)*Math.exp(-phase*(style==="pulse"?8:2))*Math.min(1,(seconds-t)/.2);b.writeInt16LE(Math.round(6500*env*(Math.sin(2*Math.PI*f*phase)+.2*Math.sin(4*Math.PI*f*phase))),44+i*2)}return b;
}
