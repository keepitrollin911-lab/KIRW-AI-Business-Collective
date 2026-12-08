export const channels=["Payhip","YouTube Shorts","TikTok","Instagram Reels","Facebook Reels","SEO / website","Affiliate / ad-supported","Music marketplace"];
export function validate(rows){
 if(!Array.isArray(rows)||rows.length>500)throw Error("Maximum 500 records");
 const ids=new Set();
 return rows.map(r=>{
 if(!r||typeof r.id!=="string"||!r.id||r.id.length>80||ids.has(r.id)||typeof r.product!=="string"||!r.product.trim()||r.product.length>100||!channels.includes(r.channel)||!["draft","reviewed","published"].includes(r.stage)||typeof r.reviewed!=="boolean"||typeof r.date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(r.date)||!Number.isFinite(Date.parse(r.date))||new Date(r.date).toISOString().slice(0,10)!==r.date)throw Error("Invalid campaign record");
 ids.add(r.id);
 for(const k of ["visits","orders","gross","fees","refunds"])if(!Number.isSafeInteger(r[k])||r[k]<0||r[k]>1000000000)throw Error("Invalid metric: "+k);
 if(r.stage!=="draft"&&!r.reviewed)throw Error("Review accuracy, rights and destination first");
 if(r.stage!=="published"&&[r.visits,r.orders,r.gross,r.fees,r.refunds].some(Boolean))throw Error("Enter actual activity only for published records");
 const {id,product,channel,stage,reviewed,date,visits,orders,gross,fees,refunds}=r;
 return {id,product:product.trim(),channel,stage,reviewed,date,visits,orders,gross,fees,refunds};
 });
}
export function cents(s){s=String(s).trim();if(!/^\d{1,8}(\.\d{1,2})?$/.test(s))throw Error("Enter dollars to two decimal places");const [a,b=""]=s.split(".");const n=Number(a)*100+Number(b.padEnd(2,"0"));if(n>1000000000)throw Error("Amount too large");return n;}
export function totals(rows){const t={campaigns:0,published:0,visits:0,orders:0,gross:0,fees:0,refunds:0};for(const r of validate(rows)){t.campaigns++;if(r.stage==="published")t.published++;for(const k of ["visits","orders","gross","fees","refunds"])t[k]+=r[k];}return {...t,net:t.gross-t.fees-t.refunds};}
export function backup(rows){return JSON.stringify({version:1,records:validate(rows)});}
export function restore(raw){if(typeof raw!=="string"||raw.length>1000000)throw Error("Invalid backup size");const b=JSON.parse(raw);if(b.version!==1)throw Error("Unsupported backup");return validate(b.records);}
