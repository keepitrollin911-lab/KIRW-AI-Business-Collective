// Planning and navigation only: no network calls or execution writes.
const $=id=>document.getElementById(id);
const node=(tag,label,cls)=>{const e=document.createElement(tag);if(label!==undefined)e.textContent=label;if(cls)e.className=cls;return e};
const btn=(label,fn)=>{const b=node("button",label);b.type="button";b.onclick=fn;return b};
const optional=["Competitor research","Original content draft","Media editing","Caption and accessibility","SEO preparation","Pricing experiment plan","Packaging preparation","Promotion plan","Analytics review"];
const required=["Market evidence review","Quality and rights review","Owner authorization check"];
let stages=[];
for(const label of optional){const o=node("option",label);o.value=label;$("flowStage").append(o)}
function renderSteps(){
 const list=$("flowSteps");list.replaceChildren();
 const item=(label,locked,index)=>{const li=node("li",undefined,"flow-step");li.append(node("strong",label),node("small",locked?"Required planning gate":"Optional planning stage"));if(!locked){const controls=node("div",undefined,"flow-actions");const up=btn("Earlier",()=>{[stages[index-1],stages[index]]=[stages[index],stages[index-1]];renderSteps()});up.disabled=index===0;const down=btn("Later",()=>{[stages[index+1],stages[index]]=[stages[index],stages[index+1]];renderSteps()});down.disabled=index===stages.length-1;controls.append(up,down,btn("Remove",()=>{stages.splice(index,1);renderSteps()}));li.append(controls)}list.append(li)};
 item(required[0],true);stages.forEach((label,i)=>item(label,false,i));item(required[1],true);item(required[2],true);$("flowAdd").disabled=stages.length>=optional.length;
}
$("flowAdd").onclick=()=>{const value=$("flowStage").value;if(optional.includes(value)&&!stages.includes(value)){stages.push(value);renderSteps()}};
$("flowReset").onclick=()=>{stages=[];renderSteps()};
$("flowOpen").onclick=()=>{const select=$("flowDivision"),prev=select.value;select.replaceChildren(...[...$("network").querySelectorAll(".node")].map(source=>{const label=source.querySelector("b")?.textContent||source.textContent;const o=node("option",label);o.value=label;return o}));if([...select.options].some(o=>o.value===prev))select.value=prev;renderSteps();$("flowDialog").showModal()};
$("flowClose").onclick=()=>$("flowDialog").close();
$("flowExport").onclick=()=>{const data={version:1,kind:"planning_only",division:$("flowDivision").value,stages:[required[0],...stages,...required.slice(1)],executionAuthorized:false,externalActions:false};const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));const a=node("a");a.href=url;a.download="kirw-workflow-plan.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
const integrationDialog=$("integrationsDialog");
function integrationMap(){
 if(!integrationDialog.open)return;
 const host=$("integrationMap"),rows=[...$("integrationRows").children].filter(x=>x.querySelector("dt")&&x.querySelector("dd"));host.replaceChildren();
 for(const row of rows){const card=node("article",undefined,"integration-chip");card.append(node("span","◇","map-symbol"),node("strong",row.querySelector("dt").textContent),node("small",row.querySelector("dd").textContent));host.append(card)}
 if(!rows.length)host.append(node("p","No integration records reported."));
}
$("integrationsOpen").onclick=()=>{integrationDialog.showModal();integrationMap()};
$("integrationsClose").onclick=()=>integrationDialog.close();
new MutationObserver(integrationMap).observe($("integrationRows"),{childList:true,subtree:true});
