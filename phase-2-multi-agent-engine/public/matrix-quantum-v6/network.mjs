import {revenueStreams,groups,validateStreams} from './streams.mjs';
if (!validateStreams()) throw Error('Revenue map data invalid');
const $ = id => document.getElementById(id);
const W=1900,H=1700,CX=950,CY=850,INNER=405;
const view=$('view'), map=$('networkMap'), svg=$('edges'), nodes=$('nodes'),panel=$('selection');
const select=$('group'), search=$('search'), zoomReadout=$('zoomReadout'), status=$('status');
let scale=1,offsetX=0,offsetY=0,activeId=null,activePlatform=null;
const streamButtons=new Map(),platformButtons=new Map(),paths=new Map();
const positions=new Map(), platformPositions=new Map();
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
for(const group of groups){const opt=document.createElement('option');opt.value=group;opt.textContent=group;select.append(opt);}
const ns='http://www.w3.org/2000/svg';
function path(d,classes,parentId){const el=document.createElementNS(ns,'path');el.setAttribute('d',d);el.setAttribute('class',classes);el.dataset.parent=parentId;svg.append(el);return el;}
function node(type,label,x,y,id,click){
 const b=document.createElement('button');b.type='button';b.className='node '+type;
 b.style.left=x+'px';b.style.top=y+'px';b.textContent=label;b.dataset.id=id;
 const small=document.createElement('small');small.textContent=type==='platform'?'DEMO PLATFORM':'REVENUE STREAM';b.append(small);
 b.addEventListener('click',click);nodes.append(b);return b;
}
const total=revenueStreams.length;
revenueStreams.forEach((stream,i)=>{
 const a=-Math.PI/2 + i*2*Math.PI/total;
 const x=CX+Math.cos(a)*INNER,y=CY+Math.sin(a)*INNER;
 positions.set(stream.id,{x,y});
 streamButtons.set(stream.id,node('revenue',stream.name,x,y,stream.id,()=>choose(stream.id,null,true)));
 paths.set(stream.id,[path('M '+CX+' '+CY+' Q '+((CX+x)/2+Math.sin(a)*35)+' '+((CY+y)/2-Math.cos(a)*35)+' '+x+' '+y,'inner flow',stream.id)]);
 stream.platforms.forEach((name,j)=>{
  const index=i*3+j,r=index%2===0?700:780,angle=a+(j-1)*(2*Math.PI/total)/3;
  const px=CX+Math.cos(angle)*r,py=CY+Math.sin(angle)*r;
  const key=stream.id+':'+j;platformPositions.set(key,{x:px,y:py});
  platformButtons.set(key,node('platform',name,px,py,key,()=>choose(stream.id,j,true)));
  const ex=x+Math.cos(a)*98,ey=y+Math.sin(a)*98;
  paths.get(stream.id).push(path('M '+ex+' '+ey+' Q '+(CX+Math.cos(angle)*550)+' '+(CY+Math.sin(angle)*550)+' '+px+' '+py,'outer',stream.id));
 });
});
function transform(){map.style.transform='translate('+offsetX+'px,'+offsetY+'px) scale('+scale+')';zoomReadout.value=Math.round(scale*100)+'%';}
function fit(){
 const width=view.clientWidth,height=view.clientHeight;
 scale=clamp(Math.min(width/(W+60),height/(H+60)),.13,1.3);
 offsetX=(width-W*scale)/2;offsetY=(height-H*scale)/2;transform();
}
function zoomAt(factor,cx=view.clientWidth/2,cy=view.clientHeight/2){
 const next=clamp(scale*factor,.13,2);
 const k=next/scale;offsetX=cx-(cx-offsetX)*k;offsetY=cy-(cy-offsetY)*k;
 scale=next;transform();
}
function framePosition(pos){
 scale=clamp(Math.max(scale,.58),.13,1.1);
 offsetX=view.clientWidth/2-pos.x*scale;offsetY=view.clientHeight/2-pos.y*scale;transform();
}
function setText(el,text){el.textContent=text;}
function line(text,kind='li'){
 const el=document.createElement(kind);el.textContent=text;return el;
}
function inspect(){
 panel.replaceChildren();
 const stream=revenueStreams.find(s=>s.id===activeId);
 if(!stream){
  panel.append(line('REVENUE ARCHITECTURE','div'));
  panel.append(line('Select a green revenue stream or a purple platform bubble to inspect its branch.','p'));
  const stats=document.createElement('div');stats.className='metrics';
  for(const [n,label] of [[revenueStreams.length,'revenue categories'],[platformButtons.size,'platform examples']]){
   const box=document.createElement('div'),b=document.createElement('b'),sm=document.createElement('small');b.textContent=n;sm.textContent=label;box.append(b,sm);stats.append(box);
  }panel.append(stats);
  panel.append(line('All bubbles are illustrative. No real accounts, profile connections, earnings or automation activity have been verified.','p'));
  return;
 }
 panel.append(line(stream.group.toUpperCase()+' / REVENUE CATEGORY','div'));
 panel.append(line(stream.name,'h2'));
 panel.append(line(stream.description,'p'));
 if(activePlatform!==null){
  const name=stream.platforms[activePlatform];panel.append(line('Selected platform: '+name,'h3'));
  panel.append(line('Illustrative platform only. This preview does not connect, authenticate, post, sell, or access a profile.','p'));
 }
 panel.append(line('Possible platforms / account branches','h3'));
 const ul=document.createElement('ul');
 for(const name of stream.platforms) ul.append(line(name+' — SAMPLE / NOT VERIFIED'));
 panel.append(ul);
 panel.append(line('Revenue data: Not connected. Account status: Not verified.','p'));
 const btn=document.createElement('button');btn.type='button';btn.className='action';btn.textContent='Center this branch';btn.addEventListener('click',()=>framePosition(positions.get(stream.id)));panel.append(btn);
 const note=line('Only the existing production dashboard can process authorized workflows. The V6 preview is view-only.','p');note.className='alert';panel.append(note);
}
function matchStream(s){
 const q=search.value.trim().toLowerCase(),g=select.value;
 return (g==='All'||g===s.group)&&(!q||s.name.toLowerCase().includes(q)||s.group.toLowerCase().includes(q)||s.platforms.some(p=>p.toLowerCase().includes(q)));
}
function drawFilter(){
 let shown=0;
 for(const stream of revenueStreams){
  const match=matchStream(stream);if(match)shown++;
  const btn=streamButtons.get(stream.id);btn.hidden=!match;
  btn.classList.toggle('selected',stream.id===activeId);
  btn.classList.toggle('dim',!!activeId && stream.id!==activeId);
  stream.platforms.forEach((name,j)=>{
   const platform=platformButtons.get(stream.id+':'+j);
   const q=search.value.trim().toLowerCase();
   platform.hidden=!match||(!!q&&!stream.name.toLowerCase().includes(q)&&!stream.group.toLowerCase().includes(q)&&!name.toLowerCase().includes(q));
   platform.classList.toggle('selected',stream.id===activeId&&activePlatform===j);
   platform.classList.toggle('dim',!!activeId&&stream.id!==activeId);
  });
  for(const p of paths.get(stream.id)){
   p.style.display=match?'':'none';
   p.classList.toggle('highlight',stream.id===activeId);
   p.classList.toggle('flow',stream.id===activeId);
   if(activeId&&stream.id!==activeId)p.style.opacity='.10';else p.style.opacity='';
  }
 }
 setText(status,shown+' / '+revenueStreams.length+' revenue streams shown · Preview only');
}
function choose(id,platform,focus=false){
 activeId=id;activePlatform=platform;drawFilter();inspect();
 if(focus){
  const pos=platform===null?positions.get(id):platformPositions.get(id+':'+platform);
  if(pos && scale<.37)framePosition(pos);
 }
}
$('fit').addEventListener('click',fit);
$('zoomIn').addEventListener('click',()=>zoomAt(1.25));
$('zoomOut').addEventListener('click',()=>zoomAt(.8));
$('center').addEventListener('click',()=>{activeId=null;activePlatform=null;select.value='All';search.value='';drawFilter();inspect();fit();});
search.addEventListener('input',()=>{activeId=null;activePlatform=null;drawFilter();inspect();});
select.addEventListener('change',()=>{activeId=null;activePlatform=null;drawFilter();inspect();});
$('fullscreen').addEventListener('click',async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else throw Error('Fullscreen unavailable');}
 catch{setText(status,'Full-screen unsupported here. Use zoom and Fit instead.');}
});
view.addEventListener('wheel',e=>{e.preventDefault();const r=view.getBoundingClientRect();zoomAt(e.deltaY<0?1.12:.89,e.clientX-r.left,e.clientY-r.top);},{passive:false});
const pointers=new Map();let pinch=0;
view.addEventListener('pointerdown',e=>{
 if(e.target.closest('button'))return;
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 try{view.setPointerCapture(e.pointerId);}catch{}
 if(pointers.size<2)pinch=0;
});
view.addEventListener('pointermove',e=>{
 const prev=pointers.get(e.pointerId);if(!prev)return;
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(pointers.size===1){offsetX+=e.clientX-prev.x;offsetY+=e.clientY-prev.y;transform();}
 if(pointers.size===2){const [a,b]=[...pointers.values()];const dist=Math.hypot(a.x-b.x,a.y-b.y);
  const box=view.getBoundingClientRect();
  if(pinch>0)zoomAt(dist/pinch,(a.x+b.x)/2-box.left,(a.y+b.y)/2-box.top);
  pinch=dist;
 }
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])view.addEventListener(event,e=>{pointers.delete(e.pointerId);pinch=0;});
window.addEventListener('keydown',e=>{
 if(['INPUT','SELECT','TEXTAREA'].includes(document.activeElement?.tagName))return;
 if(e.key==='Escape'&&document.fullscreenElement){document.exitFullscreen();return;}
 if(e.key==='+'||e.key==='=')zoomAt(1.2);
 if(e.key==='-')zoomAt(.8);
});
window.addEventListener('resize',()=>{if(!document.fullscreenElement)fit();});
drawFilter();inspect();requestAnimationFrame(fit);
