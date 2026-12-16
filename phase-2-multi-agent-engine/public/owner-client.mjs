// Same-origin owner control bridge. No provider credentials or owner token persisted.
export function createOwnerClient(request=globalThis.fetch){
  return async function api(action,{token,body,id}={}){
    const routes={status:["GET","status"],login:["POST","session"],logout:["DELETE","session"],go:["POST","master-go"],pause:["POST","pause"]};
    routes.createPlan=["POST","schedules"];
    routes.run=["POST","run"];
    if(["editPlan","togglePlan","deletePlan"].includes(action)){
      if(typeof id!=="string"||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))throw Error("Invalid schedule ID");
      routes[action]=[{editPlan:"PUT",togglePlan:"PATCH",deletePlan:"DELETE"}[action],"schedules/"+id];
    }
    if(!Object.hasOwn(routes,action))throw Error("Unknown owner action");
    const [method,path]=routes[action];
    const headers={"Accept":"application/json"};
    if(method!=="GET")headers["X-KIRW-Session"]="1";
    if(action==="login"){if(!token)throw Error("Owner token required");headers.Authorization="Bearer "+token;}
    if(body!==undefined)headers["Content-Type"]="application/json";
    const res=await request("/api/automation/"+path,{method,headers,credentials:"same-origin",cache:"no-store",redirect:"error",...(body===undefined?{}:{body:JSON.stringify(body)})});
    if(!res.ok){
      if(res.status===400){
        const data=await res.json().catch(()=>({}));
        const msg=typeof data.error==="string"?data.error:"";
        if(/^(Invalid stale schedule|Schedule not found|Matching schedule|Maximum |Master pause|Invalid division)/.test(msg))
          throw Object.assign(Error(msg),{status:400});
      }
      const err=Error(res.status===401?"Owner login required":res.status===503?"Owner service or storage unavailable":"Request rejected ("+res.status+")");err.status=res.status;throw err;}
    return res.json();
  };
}
