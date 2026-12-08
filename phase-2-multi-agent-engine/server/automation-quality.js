import {validateBuyerFiles} from "../public/revenue/product-bundle.mjs";
const required=["listing","seo","organicPlan","scriptPlan","musicBrief","promptDraft"];
const credential=/(?:sk-(?:proj-)?[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|(?:api[_ -]?key|password|access[_ -]?token)\s*[:=]\s*["']?[A-Za-z0-9_\-+/=]{16,})/i;
const active=/<\s*(?:script|iframe|object|embed)\b|javascript\s*:/i;
const guarantee=/(?:guaranteed (?:income|profits?|earnings|sales|results)|risk[- ]free profits?|make \$[\d,.]+ (?:per day|daily) guaranteed)/i;
const internal=/KIRW INTERNAL SELLER DRAFT|PUBLISHING-STATUS\.json|NEVER SEND THIS ARCHIVE TO A BUYER/i;
export function inspectOutput(out){
 const checks=[],add=(id,state,detail)=>checks.push({id,state,detail});
 const a=out?.artifacts||{};
 const missing=required.filter(k=>typeof a[k]!=="string"||!a[k].trim()||a[k].length>24000);
 add("seller_sections",missing.length?"fail":"pass",missing.length?"Missing or invalid sections: "+missing.join(", "):"All six seller sections present.");
 const seller=required.map(k=>typeof a[k]==="string"?a[k]:"").join("\n");
 add("seller_secrets",credential.test(seller)?"fail":"pass","Pattern scan for possible exposed credentials; no matched secret is displayed.");
 add("seller_claims",guarantee.test(seller)?"review":"pass","Pattern scan for earnings or outcome guarantees; not a factual verification.");
 const eligible=["business","prompts"].includes(a.format);
 let files=[],valid=false;
 if(eligible){try{files=validateBuyerFiles(a.format,a.buyerFiles);valid=true;}catch{}}
 add("buyer_structure",eligible?(valid?"pass":"fail"):"not_applicable",eligible?(valid?"Expected filenames, count and nonempty content validated.":"Expected file structure not satisfied."):"No customer files for this division.");
 if(valid){
  const contents=files.map(f=>f.content),combined=contents.join("\n");
  add("buyer_duplicates",new Set(contents.map(t=>t.trim())).size===contents.length?"pass":"fail","No identical buyer file bodies.");
  add("buyer_secrets",credential.test(combined)?"fail":"pass","Pattern scan for possible exposed credentials.");
  add("buyer_active_markup",active.test(combined)?"fail":"pass","Pattern scan for embedded active HTML or JavaScript URLs.");
  add("buyer_internal_material",internal.test(combined)?"fail":"pass","Internal seller-only markers must not be included.");
  const start=files[0].content;const namesMissing=files.slice(1).filter(f=>!start.includes(f.name));
  add("buyer_instructions",namesMissing.length?"fail":"pass","Start-here file must reference each included customer file.");
  if(a.format==="business"){
   const csv=files.find(f=>f.name==="EXPERIMENT-TRACKER.csv")?.content.trimEnd().split(/\r?\n/)||[];
   // Generated template has unquoted columns; do not pretend to validate arbitrary CSV dialects.
   add("tracker_columns",csv.length>=2&&csv[0]==="Date,Channel,Hypothesis,Action,Visits,Orders,Measured result,Next change"&&csv.slice(1).every(line=>line.split(",").length===8)?"pass":"fail","Expected generated tracker header and column counts.");
  }
  add("buyer_claims",guarantee.test(combined)?"review":"pass","Possible earnings or outcome guarantee; contextual review required.");
 }
 add("accuracy_and_rights","review","Independent factual accuracy, usefulness, licensing and platform compliance are not verified by rule checks.");
 const failures=checks.filter(c=>c.state==="fail").length;
 const buyerFailures=checks.filter(c=>c.state==="fail"&&(c.id.startsWith("buyer_")||c.id==="tracker_columns")).length;
 return {version:1,division:out?.id??null,checks,failures,buyerEligible:eligible,buyerBlocked:eligible&&(!valid||buyerFailures>0),state:failures?"blocked":"needs_independent_review",publication:"blocked"};
}
