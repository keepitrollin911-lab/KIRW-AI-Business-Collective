// Pure presentation layer. No API calls, owner credentials or business mutations.
const $=id=>document.getElementById(id),key="kirw-quantum-effects-v1",ns="http://www.w3.org/2000/svg";
let prefs={rain:true,depth:true};
try{const saved=JSON.parse(localStorage.getItem(key)||"{}");for(const k of ["rain","depth"])if(typeof saved[k]==="boolean")prefs[k]=saved[k]}catch{}
function apply(){
 document.body.dataset.atmosphere=prefs.rain?"on":"off";
 document.body.dataset.chartDepth=prefs.depth?"on":"off";
 for(const g of $("revenueChart").querySelectorAll(".quantum-facets"))g.style.display=prefs.depth?"":"none";
 for(const [id,k,label] of [["atmosphereToggle","rain","Atmosphere"],["chartDepth","depth","Depth"]]){
  $(id).setAttribute("aria-pressed",String(prefs[k]));$(id).textContent=label+" "+(prefs[k]?"on":"off");
 }
 try{localStorage.setItem(key,JSON.stringify(prefs))}catch{}
}
$("atmosphereToggle").onclick=()=>{prefs.rain=!prefs.rain;apply()};
$("chartDepth").onclick=()=>{prefs.depth=!prefs.depth;apply()};
const symbols="01アイウエオカキクケコサシスセソタチツテト";
for(let i=0;i<16;i++){
 const column=document.createElement("span");column.className="rain-column";
 column.style.setProperty("--column",String(i));column.style.setProperty("--speed",(12+(i%5)*3)+"s");column.style.setProperty("--delay",(-i*2.7)+"s");
 column.textContent=Array.from({length:24},(_,j)=>symbols[(i*7+j*3)%symbols.length]).join("\n");$("matrixRain").append(column);
}
// Side facets are derived from the existing plotted bar geometry, never from invented data.
// Preserve the measured front-face top/baseline and exact accessible table.
function decorate(){
 const svg=$("revenueChart").querySelector("svg.revenue-plot");
 if(!svg||svg.querySelector(".quantum-facets"))return;
 const group=document.createElementNS(ns,"g");group.setAttribute("class","quantum-facets");group.setAttribute("aria-hidden","true");group.style.display=prefs.depth?"":"none";
 for(const rect of svg.querySelectorAll("rect.revenue-bar")){
  const [x,y,w,h]=["x","y","width","height"].map(k=>Number(rect.getAttribute(k)));
  if(![x,y,w,h].every(Number.isFinite)||w<=0||h<=0)continue;
  const d=Math.min(4,w*.2,h*.2),right=x+w,base=y+h;
  const side=document.createElementNS(ns,"path");side.setAttribute("d","M"+right+" "+y+" L"+(right+d)+" "+(y+d)+" L"+(right+d)+" "+base+" H"+right+" Z");side.setAttribute("class","quantum-bar-side");group.append(side);
 }
 svg.append(group);
}
new MutationObserver(decorate).observe($("revenueChart"),{childList:true,subtree:true});
apply();decorate();
