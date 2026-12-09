// Quantum presentation only: no network, secrets, execution or financial mutations.
import {money} from "../matrix-view.mjs";
const $=id=>document.getElementById(id),ns="http://www.w3.org/2000/svg";
function svgEl(tag,attrs={},label){const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(label!==undefined)e.textContent=label;return e}
function html(tag,cls,label){const e=document.createElement(tag);if(cls)e.className=cls;if(label!==undefined)e.textContent=label;return e}
function chips(){
 for(const b of $("signals").querySelectorAll("button.agent-card[data-processor-index]")){
  if(b.querySelector(".processor-portrait"))continue;
  const index=Number(b.dataset.processorIndex);if(!Number.isSafeInteger(index)||index<0)continue;
  const s=svgEl("svg",{viewBox:"0 0 100 76",class:"processor-portrait","aria-hidden":"true","data-design":String(index)});
  s.style.setProperty("--chip-hue",String((index*137.508)%360));
  s.append(svgEl("path",{d:"M16 12 H75 L87 24 V60 L78 69 H16 Z",class:"chip-shadow"}));
  s.append(svgEl("path",{d:"M12 7 H74 L86 19 V55 L77 64 H12 Z",class:"chip-case"}));
  for(let k=0;k<5;k++){
   const y=15+k*9;s.append(svgEl("path",{d:"M5 "+y+" H12 M86 "+y+" H95",class:"chip-pin"}));
   // Five binary marks uniquely identify the first 32 configured roster positions.
   s.append(svgEl("rect",{x:26+k*10,y:51,width:6,height:5,rx:1,class:(index&(1<<k))?"chip-bit lit":"chip-bit"}));
  }
  const shape=index%3===0?"M50 14 L69 25 V42 L50 48 L31 42 V25 Z":index%3===1?"M50 14 L69 31 L50 48 L31 31 Z":"M34 17 H66 V45 H34 Z";
  s.append(svgEl("path",{d:shape,class:"chip-die"}),svgEl("path",{d:"M42 31 H58 M50 23 V39",class:"chip-cross"}),svgEl("text",{x:18,y:20,class:"chip-number"},String(index+1).padStart(2,"0")));
  b.prepend(s);
 }
}
new MutationObserver(chips).observe($("signals"),{childList:true});chips();
function finance(){
 const host=$("financialInstruments"),s=$("revenueChart").querySelector(".revenue-plot");
 if(!s){host.replaceChildren(html("p","instrument-empty","No retained data for financial instruments."));return}
 const sum=Number(s.dataset.sum),peak=Number(s.dataset.peak),dates=Number(s.dataset.dates),currency=s.dataset.currency;
 if(!Number.isSafeInteger(sum)||!Number.isSafeInteger(peak)||!Number.isSafeInteger(dates)||sum<0||peak<0||dates<1||!currency){host.replaceChildren();return}
 const share=sum>0?Math.min(100,Math.round(100*peak/sum)):null;
 const gauge=html("div","finance-dial"),ring=svgEl("svg",{viewBox:"0 0 100 100","aria-hidden":"true"});
 ring.append(svgEl("circle",{cx:50,cy:50,r:39,class:"dial-track"}));
 if(share!==null)ring.append(svgEl("circle",{cx:50,cy:50,r:39,pathLength:100,"stroke-dasharray":share+" "+(100-share),transform:"rotate(-90 50 50)",class:"dial-value"}));
 ring.append(svgEl("text",{x:50,y:55,"text-anchor":"middle",class:"dial-label"},share===null?"—":share+"%"));
 gauge.append(ring,html("strong","","Peak share"),html("small","",share===null?"Zero selected total; ratio unavailable": "Largest retained date / selected total"));
 const metric=(name,value)=>{const e=html("div","finance-readout");e.append(html("small","",name),html("strong","",value));return e};
 host.replaceChildren(gauge,metric("Peak retained date",money(peak,currency)),metric("Retained dates",String(dates)),html("small","instrument-disclaimer","Selected currency and measure only; not verified profit or payouts."));
}
new MutationObserver(finance).observe($("revenueChart"),{childList:true});finance();
const styleKey="kirw-quantum-board-v1";let detail=true;
try{detail=localStorage.getItem(styleKey)!=="off"}catch{}
function board(){document.body.dataset.boardDetail=detail?"on":"off";$("boardStyle").setAttribute("aria-pressed",String(detail));$("boardStyle").textContent="Circuit detail "+(detail?"on":"off");try{localStorage.setItem(styleKey,detail?"on":"off")}catch{}}
$("boardStyle").onclick=()=>{detail=!detail;board()};board();
const fs=$("fullscreenToggle");
function fullscreenState(){const active=!!document.fullscreenElement;fs.setAttribute("aria-pressed",String(active));fs.textContent=active?"Exit full screen":"Full screen";fs.disabled=!document.fullscreenEnabled||typeof document.documentElement.requestFullscreen!=="function"}
fs.onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{fs.textContent="Full screen unavailable"}};
document.addEventListener("fullscreenchange",fullscreenState);fullscreenState();
