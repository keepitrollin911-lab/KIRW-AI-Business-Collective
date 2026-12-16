const $=id=>document.getElementById(id);
$("download").onclick=async()=>{
  const token=$("token").value.trim();
  $("token").value="";
  $("download").disabled=true;
  $("status").textContent="Preparing export…";
  try{
    const headers=token?{Authorization:"Bearer "+token}:{};
    const r=await fetch("/api/automation/backup",{headers,credentials:"same-origin",cache:"no-store",redirect:"error"});
    if(!r.ok){
      $("status").textContent=r.status===401?"Sign in or enter your owner token.":"Backup unavailable. Check storage before restarting.";
      return;
    }
    const blob=await r.blob(),url=URL.createObjectURL(blob),a=document.createElement("a");
    a.href=url;
    a.download="kirw-automation-"+new Date().toISOString().replace(/[:.]/g,"-")+".json";
    a.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
    const mode=r.headers.get("X-KIRW-Storage");
    const note=mode==="memory-only"?"Temporary memory. Restart can erase drafts.":mode==="postgres"?"PostgreSQL read succeeded. Verify retention separately.":"Storage unknown.";
    $("status").textContent=note+" Download requested. Check the saved file below.";
  }catch{
    $("status").textContent="Export failed. Check your connection and try again.";
  }finally{$("download").disabled=false;}
};
