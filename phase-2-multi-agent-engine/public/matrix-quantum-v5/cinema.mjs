const $=id=>document.getElementById(id);
const boot=$('cinemaBoot'),focus=$('cinemaFocus'),lab=$('graphicsLab');let timer;
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches||$('reduceMotion').checked||$('graphicsBattery').checked||document.body.dataset.theme==='performance';
document.addEventListener('quantum-optics-ready',()=>{clearTimeout(timer);boot.hidden=true;if(reduced())return;boot.hidden=false;timer=setTimeout(()=>{boot.hidden=true},850)});
for(const id of ['reduceMotion','graphicsBattery','theme'])$(id).addEventListener('change',()=>{if(reduced()){clearTimeout(timer);boot.hidden=true}});
function setFocus(on){document.body.dataset.cinemaFocus=String(on);focus.setAttribute('aria-pressed',String(on));focus.textContent=on?'Restore workspace':'Cockpit focus';if(on)lab.scrollIntoView({block:'start',behavior:'instant'})}
focus.onclick=()=>setFocus(focus.getAttribute('aria-pressed')!=='true');
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]')&&focus.getAttribute('aria-pressed')==='true'){setFocus(false);focus.focus()}});
$('cinemaMap').addEventListener('click',()=>{$('networkFallback').open=true});
window.addEventListener('pagehide',()=>{clearTimeout(timer);boot.hidden=true});
