import {streams} from "../public/autopilot/engine.mjs";
export const divisionEnabled=(s,id)=>!(s.disabledDivisions||[]).includes(id);
export function activeDivisions(s){return streams.filter(d=>divisionEnabled(s,d.id));}
export function setDivision(s,id,enabled,now=Date.now()){
 if(!streams.some(d=>d.id===id)||typeof enabled!=="boolean")throw Error("Invalid division control");
 const disabled=new Set(s.disabledDivisions||[]);
 if(enabled)disabled.delete(id);else disabled.add(id);
 s.disabledDivisions=[...disabled];
 s.audit.unshift({action:enabled?"division_enabled":"division_disabled",at:now});s.audit=s.audit.slice(0,100);
 return {id,enabled};
}
const credential=(name,configured)=>({name,configured:Boolean(configured)});
export function integrationCommand(s,config={}){
 const {durable=false,owner=false,payhip=false,hook=false,youtube=false,pinterest=false,research=false,localAI=false,ffmpeg=false}=config;
 const row=(id,name,state,credentials=[],readTest=null)=>({id,name,state,credentials,readTest,externalActions:false});
 const integrations=[
 row("store","Payhip storefront",payhip?"configured_unverified":"missing_credentials",[credential("KIRW_PAYHIP_API_KEY",payhip)],"payhip"),
 row("orders","Payhip order intake",hook&&payhip&&durable&&owner?"configured_unverified":"setup_required",[credential("KIRW_PAYHIP_WEBHOOK_SECRET",hook),credential("KIRW_AUTOMATION_DATABASE_URL",durable)]),
 row("youtube","YouTube",youtube?"configured_unverified":"missing_credentials",[credential("KIRW_YOUTUBE_ACCESS_TOKEN",youtube)],"youtube"),
 row("pinterest","Pinterest",pinterest?"configured_unverified":"missing_credentials",[credential("KIRW_PINTEREST_ACCESS_TOKEN",pinterest)],"pinterest"),
 row("research","Public research",research?"configured_unverified":"disabled",[credential("KIRW_PUBLIC_RESEARCH",research)]),
 row("ai","Local intelligence",localAI?"configured_unverified":"template_only"),
 row("render","Media generation",ffmpeg?"configured_unverified":"local_assets_only"),
 ...[["social","TikTok / Instagram / Facebook"],["affiliate","Affiliate networks"],["course","Course platforms"],["marketplace","Freelance / UGC marketplaces"],["website","SEO and websites"],["music","Music distribution"],["analytics","Platform analytics"],["ads","Advertising"],["billing","Subscriptions"]].map(([id,name])=>row(id,name,"adapter_not_implemented"))
 ];
 const divisions=streams.map(d=>({id:d.id,name:d.name,enabled:divisionEnabled(s,d.id),channels:d.channels,mode:"local_drafts_only",externalActions:false}));
 const enabledCount=divisions.filter(d=>d.enabled).length;
 return {integrations,divisions,credentials:[credential("KIRW_OWNER_TOKEN",owner),credential("KIRW_AUTOMATION_DATABASE_URL",durable)],persistence:durable?"postgres":"memory-only",master:{canRunLocal:owner&&enabledCount>0,paused:s.paused,enabledCount,total:divisions.length,externalReady:false,spendingEnabled:false,blockers:[...(!owner?["Owner token required"]:[]),...(!durable?["Persistent storage not connected"]:[]),...(!enabledCount?["Enable at least one division"]:[]),"External publication and spending locked"]}};
}
