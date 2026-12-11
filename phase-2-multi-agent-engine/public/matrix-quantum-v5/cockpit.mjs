const $=id=>document.getElementById(id);
const presets=Object.freeze({jade:{key:0xb9ffe1,rim:0x638dff,exposure:1.15},blue:{key:0xa9d5ff,rim:0x4879ff,exposure:1.12},amber:{key:0xffdfae,rim:0x6ed7c2,exposure:1.08}});
export function lightingPreset(value){return Object.hasOwn(presets,value)?presets[value]:presets.jade}
// Locally synthesized studio reflection map: no downloads or external assets.
export function studioEnvironment(T,renderer){
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
 const g=ctx.createLinearGradient(0,0,0,128);g.addColorStop(0,'#a1b6c1');g.addColorStop(.32,'#253d45');g.addColorStop(.57,'#101c24');g.addColorStop(1,'#070b10');ctx.fillStyle=g;ctx.fillRect(0,0,256,128);
 for(const [x,y,w,h,color] of [[18,20,36,16,'#e0fff2'],[128,14,62,12,'#98baff'],[209,45,19,43,'#ffdeb5'],[66,64,12,30,'#4fbbab']]){ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
 const texture=new T.CanvasTexture(canvas);texture.mapping=T.EquirectangularReflectionMapping;texture.colorSpace=T.SRGBColorSpace;
 const pmrem=new T.PMREMGenerator(renderer);try{return pmrem.fromEquirectangular(texture)}finally{texture.dispose();pmrem.dispose()}
}
const key='kirw-quantum-v5-cockpit-v1';
const defaultProfile=()=>({quality:'auto',lighting:'jade',battery:false,angle:0,zoom:23,expanded:false,chart:'bar'});
export function validProfile(p){return !!p&&['auto','low','high'].includes(p.quality)&&Object.hasOwn(presets,p.lighting)&&typeof p.battery==='boolean'&&Number.isInteger(p.angle)&&p.angle>=-180&&p.angle<=180&&Number.isInteger(p.zoom)&&p.zoom>=14&&p.zoom<=30&&typeof p.expanded==='boolean'&&['bar','line'].includes(p.chart)}
function stored(){try{const x=JSON.parse(localStorage.getItem(key)||'{}'),out={};for(const i of ['1','2','3'])if(validProfile(x?.[i]))out[i]=x[i];return out}catch{return {}}}
export function installCockpit({cameraUpdate,drawChart}){
 const lab=$('graphicsLab'),profile=$('graphicsProfile'),status=$('graphicsProfileStatus');
 let profiles=stored();
 const show=()=>{$('graphicsProfileLoad').disabled=!profiles[profile.value];status.textContent=profiles[profile.value]?'Visual profile '+profile.value+' saved on this device.':'Visual profile '+profile.value+' is empty.'};
 function snapshot(){return {quality:$('graphicsQuality').value,lighting:$('graphicsLight').value,battery:$('graphicsBattery').checked,angle:Number($('graphicsRotate').value),zoom:Number($('graphicsZoom').value),expanded:$('graphicsFocus').getAttribute('aria-pressed')==='true',chart:$('graphicsChartStyle').value}}
 function apply(p){if(!validProfile(p))return false;const old=snapshot();$('graphicsQuality').value=p.quality;$('graphicsLight').value=p.lighting;$('graphicsBattery').checked=p.battery;lab.dataset.battery=String(p.battery);$('graphicsRotate').value=String(p.angle);$('graphicsZoom').value=String(p.zoom);$('graphicsChartStyle').value=p.chart;if(old.expanded!==p.expanded)$('graphicsFocus').click();if(old.quality!==p.quality||old.battery!==p.battery)$('graphicsQuality').dispatchEvent(new Event('change'));else cameraUpdate();drawChart();return true}
 profile.onchange=show;
 $('graphicsProfileSave').onclick=()=>{const p=snapshot();if(!validProfile(p))return;const next={...profiles,[profile.value]:p};try{localStorage.setItem(key,JSON.stringify(next));profiles=next;show()}catch{status.textContent='Not saved: device storage unavailable. Previous profile unchanged.'}};
 $('graphicsProfileLoad').onclick=()=>{if(apply(profiles[profile.value]))status.textContent='Visual profile '+profile.value+' loaded; no execution started.'};
 $('graphicsProfileReset').onclick=()=>{apply(defaultProfile());status.textContent='Visual controls reset; saved slots unchanged.'};show();
 $('graphicsBattery').addEventListener('change',()=>{lab.dataset.battery=String($('graphicsBattery').checked)});
 const zoom=delta=>{const z=$('graphicsZoom');z.value=String(Math.max(14,Math.min(30,Number(z.value)+delta)));cameraUpdate()};$('graphicsZoomIn').onclick=()=>zoom(-2);$('graphicsZoomOut').onclick=()=>zoom(2);
 const immersive=$('graphicsImmersive');
 function updateFullscreen(){const on=!!document.fullscreenElement;lab.dataset.immersive=String(on);immersive.setAttribute('aria-pressed',String(on));immersive.textContent=on?'Exit full-screen':'Full-screen cockpit'}
 document.addEventListener('fullscreenchange',updateFullscreen);
 immersive.onclick=async()=>{try{if(document.fullscreenElement){await document.exitFullscreen()}else if(document.documentElement.requestFullscreen){await document.documentElement.requestFullscreen()}else{throw Error('Unsupported')}}catch{if($('graphicsFocus').getAttribute('aria-pressed')!=='true')$('graphicsFocus').click();status.textContent='Full-screen unavailable; expanded viewport instead.'}updateFullscreen()};
 const pairs=[['reactorOwner','holoOwner'],['reactorReady','holoReady'],['reactorExternal','holoExternal']];
 for(const [source,target] of pairs){const node=$(source),mirror=()=>{const value=node.textContent.trim();if($(target).textContent!==value)$(target).textContent=value};new MutationObserver(mirror).observe(node,{childList:true,subtree:true,characterData:true});mirror()}
}
