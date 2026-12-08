const DAY=86400000;
function date(value){
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
 const t=Date.parse(value+"T00:00:00Z");
 return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===value?t:null;
}
// Configuration is owner-reported, never inferred from a database connection.
export function storageMonitor({mode,expiration="",lastBackup="",lastRestoreDrill="",now=Date.now()}={}){
 const persistent=mode==="postgres",today=Math.floor(now/DAY)*DAY;
 const end=date(expiration),backup=date(lastBackup),restore=date(lastRestoreDrill);
 const daysRemaining=end===null?null:Math.round((end-today)/DAY);
 const age=t=>t===null||t>today?null:Math.round((today-t)/DAY);
 const backupAge=age(backup),restoreAge=age(restore);
 return {persistent,expirationStatus:!persistent?"not_applicable":end===null?"unknown":daysRemaining<=0?"expired":daysRemaining<=7?"expiring_soon":"owner_reported_future_date",daysRemaining:persistent?daysRemaining:null,
 backupStatus:!persistent?"not_applicable":backupAge===null?"unverified":backupAge>1?"owner_reported_stale":"owner_reported_recent",
 restoreStatus:!persistent?"not_applicable":restoreAge===null?"unverified":restoreAge>30?"owner_reported_stale":"owner_reported_recent",
 providerVerified:false,backupVerified:false,restoreVerified:false};
}
