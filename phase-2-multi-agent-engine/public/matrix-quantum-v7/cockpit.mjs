// KIRW cinematic dashboard: illustrative catalog and local-only visual interactions.
// No API calls, purchases, authentication, publishing, financial data reads, or agent execution.
import {revenueStreams,accounts} from './catalog.mjs';
import {resolveProfile,readEffects,saveEffect,graphicsProfiles,readGraphicsMode,saveGraphicsMode} from './graphics-preferences.mjs';
const stage=document.getElementById('stage'),network=document.getElementById('network'),svg=document.getElementById('wires'),grid=document.getElementById('platformGrid');
const detail=document.getElementById('detail'),goModal=document.getElementById('goModal'),goResult=document.getElementById('goResult');
const NS='http://www.w3.org/2000/svg',pageSize=30;let pageIndex=0,motionPreference=matchMedia('(prefers-reduced-motion: reduce)'),fxRequested=true,fxEnabled=!motionPreference.matches,raf=0,resizeHandle=0,lastFrame=0,rainColumns=[];
let graphicsMode=readGraphicsMode(matchMedia('(max-height: 500px)').matches);
const prefs=readEffects();
let profile;
const sparks=make('div','sparks');
sparks.setAttribute('aria-hidden','true');
stage.append(sparks);
function configureScene(){
  const mode=resolveProfile(graphicsMode,navigator,innerWidth*innerHeight*devicePixelRatio**2);
  profile=graphicsProfiles[mode];
  const root=document.documentElement;
  root.dataset.quality=mode;
  for(const [key,cls] of Object.entries({Lighting:'lit',Reflections:'gloss','3D depth':'depth'}))
    root.classList.toggle(cls,prefs[key]);
  const count=prefs.Particles && fxEnabled && !document.hidden ? profile.sparks : 0;
  if(sparks.childElementCount!==count){
    sparks.replaceChildren();
    for(let i=0;i<count;i++){
      const dot=make("i");
      dot.style.left=(15+(i*43)%70)+"%";
      dot.style.top=(38+(i*17)%60)+"%";
      dot.style.animationDelay=-(i*1.73)+"s";
      sparks.append(dot);
    }
  }
}
function setGraphicsMode(mode){if(!Object.hasOwn(graphicsProfiles,mode))return;graphicsMode=mode;saveGraphicsMode(mode);sizeRain();setFX(fxRequested)}
function setText(id,value){document.getElementById(id).textContent=value}
function make(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el}
function openInfo(title,description,platforms=[]){setText('detailTitle',title);setText('detailText',description);const holder=document.getElementById('detailPlatforms');holder.replaceChildren();for(const p of platforms)holder.append(make('span','tag',p));detail.hidden=false;document.dispatchEvent(new CustomEvent('kirw:detail-open',{detail:{title}}));document.getElementById('closeDetail').focus({preventScroll:true})}
function closeInfo(){detail.hidden=true}
document.getElementById('closeDetail').addEventListener('click',closeInfo);
function equidistantArc(count){const r=stage.getBoundingClientRect(),a=r.width*.448,b=r.height*.32,cy=46.5;const start=3*Math.PI/4,end=9*Math.PI/4,steps=1400,samples=[];let total=0,lastX=0,lastY=0;for(let i=0;i<=steps;i++){const t=start+(end-start)*i/steps,x=a*Math.cos(t),y=b*Math.sin(t);if(i)total+=Math.hypot(x-lastX,y-lastY);samples.push({t,d:total});lastX=x;lastY=y}const result=[];for(let k=0;k<count;k++){const target=total*k/(count-1);let lo=0,hi=samples.length-1;while(lo<hi){const mid=(lo+hi)>>1;if(samples[mid].d<target)lo=mid+1;else hi=mid}const t=samples[lo].t;result.push({x:50+44.8*Math.cos(t),y:cy+32*Math.sin(t)})}return result}
function wire(x,y,index){const endX=x*10,endY=y*7;const centerX=500,centerY=325;const dx=endX-centerX,dy=endY-centerY;const startX=centerX+dx*.34,startY=centerY+dy*.34;for(const pulse of [false,true]){const path=document.createElementNS(NS,'path');path.setAttribute('d',`M ${startX.toFixed(1)} ${startY.toFixed(1)} Q ${(centerX+endX)/2} ${(centerY+endY)/2} ${endX.toFixed(1)} ${endY.toFixed(1)}`);if(pulse)path.setAttribute('class','pulse');path.style.animationDelay=`-${(index*.17).toFixed(2)}s`;svg.append(path)}}
// Keep the full catalog name in the accessible label, tooltip and detail panel.
const shortLabels=new Map([
  ['E-Commerce','Online shop'],['Digital Products','Digital kits'],
  ['Affiliate Marketing','Affiliate'],['Dropshipping','Drop ship'],
  ['Content Creation','Content'],['Faceless Channels','No-face video'],
  ['Video Clipping','Clips'],['AI Automation','AI tools'],
  ['Print on Demand','Print'],['Blogging','Blogs'],
  ['Email Marketing','Email'],['Paid Ads Services','Paid ads'],
  ['Lead Generation','Leads'],['Apps & Software','Apps'],
  ['SaaS Business','SaaS'],['Online Courses','Courses'],
  ['Freelancing','For hire'],['Subscriptions','Plans'],
  ['E-Books & KDP','E-books'],['Prompt Marketplace','Prompts']
]);
function renderRevenue(){network.querySelectorAll('.bubble').forEach(el=>el.remove());svg.replaceChildren();const coords=equidistantArc(revenueStreams.length);revenueStreams.forEach((item,i)=>{const {x,y}=coords[i],b=make('button','bubble');b.type='button';b.style.left=x+'%';b.style.top=y+'%';b.setAttribute('aria-label',item.name+' revenue stream details');b.title=item.name;b.append(make('span','symbol',item.icon),make('span','name',shortLabels.get(item.name)??item.name));b.addEventListener('click',()=>openInfo(item.name,item.description,item.platforms));network.append(b);wire(x,y,i)})}
function renderPlatforms(){grid.replaceChildren();const visible=accounts.slice(pageIndex*pageSize,(pageIndex+1)*pageSize);for(const a of visible){const b=make('button');b.type='button';b.style.setProperty('--tile-color',a.color);b.setAttribute('aria-label',a.name+' platform details — example, not connected');b.append(make('b','',a.mark),make('span','',a.name));b.addEventListener('click',()=>openInfo(a.name,'Platform example only. No account, API key, uploads, transactions or permissions are connected in this design preview.',['NOT CONNECTED','NO AUTOMATION ACTIVE']));grid.append(b)}setText('platformPage',(pageIndex+1)+' / '+Math.ceil(accounts.length/pageSize));document.getElementById('platformPrev').disabled=pageIndex===0;document.getElementById('platformNext').disabled=(pageIndex+1)*pageSize>=accounts.length}
document.getElementById('platformPrev').addEventListener('click',()=>{if(pageIndex>0){pageIndex--;renderPlatforms()}});
document.getElementById('platformNext').addEventListener('click',()=>{if((pageIndex+1)*pageSize<accounts.length){pageIndex++;renderPlatforms()}});
const descriptions={Command:'Crown-powered central command overview. The holographic interface is a demonstration, not a live system status.',Processors:'AI providers and processors are listed under the Platform Network. No provider calls or agents are running from this screen.',Revenue:'Explore the revenue bubbles surrounding the KIRW crown. Every stream is a potential business model, not a verified active revenue source.',Platforms:'Browse platform examples with the arrows in the right-side network. Account connections are not yet active.',Analytics:'Analytics require verified integration with stores, payment processors and publishing platforms. No real metrics have been imported.',Automation:'Visual-only control preview. Scheduled jobs, approvals and backend operations are not started from this interface.',Growth:'Potential SEO, content, marketing, and referral workflows can be planned here once actual data sources are approved.',Accounts:'Account connection setup must be deliberate and secure. No credentials should be entered into this preview.',Tools:'Future utilities may include content editing, link tracking, publishing tools and product generation.',Workflow:'Production workflows require an explicit authorization gate and comprehensive test run.',More:'Additional revenue categories, settings and platform accounts will be accessed here after implementation.'};
document.querySelectorAll('.bottom button').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('.bottom button').forEach(x=>x.classList.remove('selected'));b.classList.add('selected');const tab=b.dataset.tab;openInfo(tab,descriptions[tab]||'Preview only. No actions have been taken.',tab==='Revenue'?revenueStreams.slice(0,8).map(x=>x.name):[])}));
document.getElementById('revenueChip').addEventListener('click',()=>openInfo('Revenue dashboard','No live revenue totals or account data are connected. When integrations are authorized, this compact widget can display verified earnings without overwhelming the main screen.'));
document.getElementById('settingsTop').addEventListener('click',()=>{
  openInfo('Command center settings','Graphics on this device. FX OFF and reduced motion override animation.');
  const holder=document.getElementById('detailPlatforms');
  const status=make('p');
  const refresh=()=>{
    status.textContent='Active quality · '+document.documentElement.dataset.quality;
    for(const b of holder.querySelectorAll('button'))
      b.setAttribute('aria-pressed',String(prefs[b.textContent]??(b.textContent===graphicsMode)));
  };
  for(const mode of Object.keys(graphicsProfiles)){
    const button=make('button','tag',mode);
    button.type='button';
    button.addEventListener('click',()=>{setGraphicsMode(mode);refresh()});
    holder.append(button);
  }
  holder.append(status);
  for(const name of Object.keys(prefs)){
    const button=make('button','tag',name);
    button.type='button';
    button.addEventListener('click',()=>{
      prefs[name]=!prefs[name];
      saveEffect(name,prefs[name]);
      setFX(fxRequested);
      refresh();
    });
    holder.append(button);
  }
  refresh();
});
const fullscreen=document.getElementById('fullscreen');fullscreen.addEventListener('click',async()=>{try{if(!document.fullscreenElement&&document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else if(document.fullscreenElement&&document.exitFullscreen)await document.exitFullscreen();if(screen.orientation?.lock)await screen.orientation.lock('landscape')}catch{openInfo('Landscape display','Automatic rotation or full-screen is restricted by this browser. Rotate your phone manually or install the supported app to enable landscape mode where allowed.')}});
if(matchMedia('(display-mode: standalone)').matches&&screen.orientation?.lock)screen.orientation.lock('landscape').catch(()=>{});
const go=document.getElementById('go');go.addEventListener('click',()=>{goResult.textContent='';goModal.hidden=false;document.getElementById('goDismiss').focus({preventScroll:true})});document.getElementById('goDismiss').addEventListener('click',()=>{goModal.hidden=true;go.focus({preventScroll:true})});document.getElementById('goDryRun').addEventListener('click',()=>{goResult.textContent='Visual preview completed. No jobs started, no content posted, no funds spent, and no accounts accessed.';stage.classList.remove('demo-burst');void stage.offsetWidth;stage.classList.add('demo-burst');setTimeout(()=>stage.classList.remove('demo-burst'),700)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){goModal.hidden=true;closeInfo()}});goModal.addEventListener('click',e=>{if(e.target===goModal)goModal.hidden=true});
const rain=document.getElementById('matrixRain'),ctx=rain.getContext('2d',{alpha:true});let fontSize=14,ratio=1;
function sizeRain(){configureScene();if(!ctx)return;ratio=Math.min(devicePixelRatio||1,profile.ratio,Math.sqrt(8294400/(innerWidth*innerHeight)));rain.width=Math.round(innerWidth*ratio);rain.height=Math.round(innerHeight*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);fontSize=Math.max(10,Math.min(16,innerWidth/90));rainColumns=Array.from({length:Math.ceil(innerWidth/fontSize)},()=>Math.random()*-30)}
function frame(time){raf=0;if(!ctx||!fxEnabled||document.hidden||motionPreference.matches)return;raf=requestAnimationFrame(frame);if(time-lastFrame<profile.interval)return;lastFrame=time;ctx.fillStyle='rgba(1,7,4,.12)';ctx.fillRect(0,0,innerWidth,innerHeight);ctx.font=fontSize+'px monospace';for(let i=0;i<rainColumns.length;i++){const c=String.fromCharCode(0x30A0+Math.floor(Math.random()*90));ctx.fillStyle=i%5===0?'#c157ff':'#27d96b';ctx.fillText(c,i*fontSize,rainColumns[i]*fontSize);rainColumns[i]+=Math.random()>.95?1.6:.65;if(rainColumns[i]*fontSize>innerHeight&&Math.random()>.97)rainColumns[i]=-Math.random()*20}}
function setFX(on){fxRequested=Boolean(on);fxEnabled=fxRequested&&prefs.Animation&&!motionPreference.matches;
configureScene();
document.documentElement.classList.toggle('scene-hidden',document.hidden);
document.documentElement.classList.toggle('fx-off',!fxEnabled);setText('fxToggle','FX: '+(fxEnabled?'ON':'OFF'));if(!fxEnabled||document.hidden){if(raf)cancelAnimationFrame(raf);raf=0;ctx?.clearRect(0,0,innerWidth,innerHeight)}else if(ctx&&!raf){lastFrame=0;raf=requestAnimationFrame(frame)}}
motionPreference.addEventListener('change',()=>setFX(fxRequested));
document.getElementById('fxToggle').addEventListener('click',()=>setFX(!fxRequested));
addEventListener('resize',()=>{clearTimeout(resizeHandle);resizeHandle=setTimeout(()=>{renderRevenue();sizeRain()},120)});document.addEventListener('visibilitychange',()=>setFX(fxRequested));
renderPlatforms();renderRevenue();sizeRain();setFX(fxRequested);
