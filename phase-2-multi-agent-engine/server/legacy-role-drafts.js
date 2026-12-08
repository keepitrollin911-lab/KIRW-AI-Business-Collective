// Deterministic role-specific outputs for the original six profiles. No external inference.
export function legacyRoleDraft(id,goal){
 const topic=String(goal??"").trim().replace(/[\r\n]/g," ").slice(0,240);
 const plans={
 research:["Evidence inventory: record source, date and repeated buyer problem; no demand verified.","Hypothesis: identify one measurable problem and ask three independent sources.","Decision: compare evidence before selecting a product."],
 product:["Define a minimum useful deliverable, instructions and example.","Acceptance: files open, steps reproduce, scope and limitations are clear.","Do not claim a finished product until artifacts are reviewed."],
 creative:["Draft an original hook explaining the problem, then demonstrate one useful step.","Storyboard: hook, teaching point, example, clear next action.","Verify asset rights and captions; avoid invented testimonials."],
 growth:["Choose one relevant organic channel and define a baseline.","Test one variable; track qualified visits and orders using comparable dates.","No paid ads, automated posting or artificial engagement."],
 sales:["Draft a transparent offer naming exact deliverables and intended audience.","State limitations, price only after owner review, and honest FAQs.","No outcome guarantees; test listing clarity against actual observations."],
 quality:["Review evidence, file integrity, instructions and factual claims.","Check rights, privacy, accessibility and unresolved safety issues.","Escalate missing evidence and block publication until owner review."]
 };
 if(!Object.hasOwn(plans,id))throw Error("Unknown legacy role");
 return {mode:"local-template",provider:null,failures:[],content:["LOCAL ROLE PLAN — not AI inference or verified market demand",topic,...plans[id]].join("\n")};
}
