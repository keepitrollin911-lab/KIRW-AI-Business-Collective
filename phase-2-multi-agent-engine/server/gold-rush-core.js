import { randomUUID } from "node:crypto";
export function buildProduct(topic) {
  if(typeof topic !== "string" || !topic.trim() || topic.length > 120) throw new Error("Enter a topic of 1–120 characters");
  topic=topic.trim();
  return {id:randomUUID(),topic,title:topic+" Action Planner",status:"awaiting_approval",createdAt:new Date().toISOString(),priceCents:900,
    product:["# "+topic+" Action Planner","## Define your goal","Write one measurable outcome and a deadline.","## Research","List three reliable sources and verify assumptions.","## Action plan","| Task | Deadline | Done |","| --- | --- | --- |","| Identify resources | | |","| Complete first action | | |","| Review results | | |","## Weekly review","What worked? What needs improvement?"].join("\n"),
    marketing:{description:"A printable action planner for organizing your "+topic+" goals, tasks and weekly reviews.",post:"Working on "+topic+"? Organize your next steps with a structured action planner."},
    audit:[{event:"generated",at:new Date().toISOString()}]};
}
export function reviewProduct(product,approved) {
  if(product.status!=="awaiting_approval" || typeof approved!=="boolean") throw new Error("Invalid review");
  return {...product,status:approved?"approved":"changes_requested",audit:[...product.audit,{event:approved?"approved":"rejected",at:new Date().toISOString()}]};
}
export function salesTotal(sales) {
  return sales.reduce((sum,s)=>{if(!Number.isSafeInteger(s.amountCents)||s.amountCents<0)throw new Error("Invalid sale");return sum+s.amountCents;},0);
}
