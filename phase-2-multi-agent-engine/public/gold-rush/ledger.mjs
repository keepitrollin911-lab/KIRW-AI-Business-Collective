export function entry(kind,amount,date,note=""){
 if(!["sale","expense","refund"].includes(kind))throw Error("Invalid entry type");
 if(!/^\d{1,7}(\.\d{1,2})?$/.test(String(amount)))throw Error("Enter a positive USD amount with up to two decimals");
 const cents=Math.round(Number(amount)*100);if(cents<=0)throw Error("Amount must be positive");
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)throw Error("Invalid date");
 return {kind,cents,date,note:String(note).slice(0,200)};
}
export function totals(rows){let sales=0,expenses=0,refunds=0;for(const r of rows){if(!Number.isSafeInteger(r.cents)||r.cents<=0)throw Error("Invalid amount");if(r.kind==="sale")sales+=r.cents;else if(r.kind==="expense")expenses+=r.cents;else if(r.kind==="refund")refunds+=r.cents;else throw Error("Invalid type")}return {sales,expenses,refunds,net:sales-expenses-refunds}}
export function backup(products,ledger){return JSON.stringify({version:1,exportedAt:new Date().toISOString(),products,ledger},null,2)}
