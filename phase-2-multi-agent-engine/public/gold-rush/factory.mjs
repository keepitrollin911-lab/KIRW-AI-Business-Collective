export function buildKit(topic){
 const t=String(topic).trim();if(!t||t.length>120||/[\r\n]/.test(t))throw Error("Enter a single topic up to 120 characters.");
 const title=t+" Starter Kit";
 const guide="# "+title+"\n\n## Define your outcome\nDescribe the result, audience, deadline and success measure.\n\n## Seven-day action plan\n"+["Define a measurable goal","List resources and constraints","Research and verify three relevant sources","Choose one achievable action","Complete and document the action","Review results against the goal","Adjust the plan and schedule the next week"].map((x,i)=>"### Day "+(i+1)+"\n"+x+".\nRecord: action, evidence, result and next step.").join("\n\n");
 const tracker="Day,Action,Deadline,Status,Evidence,Next step\n"+Array.from({length:7},(_,i)=>(i+1)+",,,Not started,,").join("\n");
 const worksheet="# "+t+" Weekly Review\n\n- Goal:\n- Baseline:\n- Result:\n- Evidence:\n- Obstacles:\n- Next action:\n- Deadline:\n";
 const listing=title+" — a reusable seven-day planning guide, CSV tracker and weekly review worksheet. Editable templates; no guaranteed outcomes.";
 return {title,status:"awaiting_approval",content:guide,marketing:listing,files:[{name:"guide.md",content:guide},{name:"tracker.csv",content:tracker},{name:"weekly-review.md",content:worksheet},{name:"listing-draft.txt",content:listing}],quality:{structuralChecksPassed:true,editorialReviewRequired:true}};
}
