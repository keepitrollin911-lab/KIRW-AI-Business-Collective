import {storageMonitor} from "./automation-storage-monitor.js";
import {publicResearch,localIntelligence,verifyYouTube,verifyPinterest} from "./automation-adapters.js";
import {verifyPayhip} from "./automation-storefront.js";
export function foundationReport(s,config={}){
 const storage=storageMonitor({mode:config.durable?"postgres":"memory-only",...config.storageMetadata});
 return {storage:{...storage,recurringSafe:storage.persistent&&storage.expirationStatus!=="expired"&&storage.expirationStatus!=="expiring_soon",backupRequired:true},accounts:[["payhip",config.payhipApiKey],["youtube",config.youtubeToken],["pinterest",config.pinterestToken]].map(([id,key])=>({id,configured:!!key,verification:s.foundation?.checks?.[id]||null,publishing:false})),providers:[{id:"ollama",configured:!!config.ollamaModel},{id:"local-compatible",configured:!!config.compatibleModel},{id:"template",configured:true}],research:s.foundation?.research||null,intelligence:s.foundation?.intelligence||null,costCents:0,spendingEnabled:false};
}
export function reserveFoundation(s,kind,{durable=false,now=Date.now()}={}){
 if(!durable||s.paused||!["research","intelligence","payhip","youtube","pinterest"].includes(kind))throw Error("Invalid foundation action: durable storage and resume required");
 s.foundation??={};s.foundation.attempts??={};if(now-(s.foundation.attempts[kind]||0)<3600000)throw Error("Invalid foundation action: hourly limit");s.foundation.attempts[kind]=now;
}
export async function foundationAction(kind,topic,c){
 if(kind==="payhip")return verifyPayhip({apiKey:c.payhipApiKey});
 if(kind==="youtube")return verifyYouTube({token:c.youtubeToken});
 if(kind==="pinterest")return verifyPinterest({token:c.pinterestToken});
 if(kind==="research")return publicResearch(topic,{enabled:c.researchEnabled});
 if(kind==="intelligence")return localIntelligence(topic,{sources:[]},{ollama:c.ollamaModel,compatible:c.compatibleModel});
 throw Error("Invalid foundation action");
}
export function saveFoundation(s,kind,result,now=Date.now()){
 if(s.paused)throw Error("Invalid foundation action: paused");
 s.foundation??={};const record={at:now,result};if(kind==="research"||kind==="intelligence")s.foundation[kind]=record;else{ s.foundation.checks??={};s.foundation.checks[kind]=record;}return record;
}
