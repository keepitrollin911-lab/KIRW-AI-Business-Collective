import {zipFiles} from "../gold-rush/zip.mjs";

const layouts = {
  prompts: ["START-HERE.txt", "PROMPT-PACK.md", "WORKED-EXAMPLE.md"],
  business: ["START-HERE.txt", "LAUNCH-PLAN.md", "EXPERIMENT-TRACKER.csv", "QUALITY-CHECKLIST.md"],
};
const safeName = (value) => String(value).normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,65).replace(/-$/,"") || "kirw-product";
const file = (name, content) => ({name, content: content.trim() + "\n"});
const promptTasks = [
  ["Choose a first outcome","Turn the goal into one measurable outcome, an example and three first steps."],
  ["Find the bottleneck","Compare the three most likely blockers in the supplied notes and pick one small test."],
  ["Build a realistic plan","Make a three-step plan that fits the supplied time and budget. Name the first 15-minute action."],
  ["Draft a reusable checklist","Write a five-item checklist, assign one observable pass condition to each item, and mark what needs human review."],
  ["Explain a worked example","Use the supplied sample to show the full workflow. Mark facts, assumptions and missing information."],
  ["Compare options","Compare two options against the supplied constraints. Recommend one and name the tradeoff."],
  ["Review the result","Check the supplied draft for accuracy, clarity, accessibility and rights. Return a short revision list."],
  ["Measure a small experiment","Suggest one metric, a way to measure it, and what would count as a useful result. Do not invent metrics."],
  ["Plan the next version","Use the supplied feedback to prioritize one change. Separate evidence from speculation."],
];

export function makeProductBundle(c, type) {
  const names = layouts[type];
  if (!Object.hasOwn(layouts,type) || !c?.topic || !c?.audience || !c?.benefit) throw Error("Choose a product type and build a campaign first.");
  const {topic,audience,benefit} = c;
  const title = topic + (type==="prompts" ? " Prompt Pack" : " Business Template Kit");
  const start = file(names[0], title+"\n\nFor: "+audience+"\nGoal: "+benefit+"\n\nFiles:\n"+names.slice(1).map(n=>"- "+n).join("\n")+"\n\nExtract this ZIP before use. TXT and Markdown open in a text editor. CSV opens in a spreadsheet.\n"+(type==="prompts"?"Copy one prompt into an AI tool of your choice, replace the bracketed input with non-sensitive details, and check the answer. The download does not include AI access.":"Fill in the launch plan, log one experiment, and use the checklist to review your work before publication."));
  const files = type === "prompts" ? [
    start,
    file(names[1],"# "+title+"\n\n"+promptTasks.map(([name,task],i)=>"## "+(i+1)+". "+name+"\n\nHelp "+audience+" work on "+topic+" and aim to "+benefit+".\n\nInput: [add relevant facts, time, constraints and an example].\n\n"+task+" If key facts are unknown, ask one clarifying question. Do not invent evidence or guarantee results.").join("\n\n")),
    file(names[2],"# Worked example: choose a first outcome\n\nTopic: "+topic+"\nAudience: "+audience+"\n\n**Sample input:** I have 30 minutes and no budget. I want to "+benefit+". I can make a draft and ask one person for feedback.\n\n**Example output (illustration, not a tested outcome):** Draft one small version in 15 minutes. Use 10 minutes to check that someone else can follow it. Spend five minutes recording one improvement. Success here means finishing one reviewed draft, not earning a sale.\n\n**Your turn:** Replace the sample details with your own. Check that the suggested first step fits your time and tools."),
  ] : [
    start,
    file(names[1],"# "+title+"\n\nAudience: "+audience+"\nOutcome to test: "+benefit+"\n\n## One-week plan\n1. Write one problem the intended customer can recognize.\n2. Make one small sample that solves part of it.\n3. Ask a prospective user to try it without coaching.\n4. Fix the first place they get stuck.\n5. Write a listing that names the actual files.\n6. Test that the download opens.\n7. Review what people did and pick one next test.\n\n## Fill in before launch\n- Customer problem:\n- First useful result:\n- Sales channel:\n- First test and deadline:\n- What will count as evidence:"),
    file(names[2],"Date,Channel,Hypothesis,Action,Visits,Orders,Measured result,Next change\n,,,,,,,"),
    file(names[3],"# Quality checklist\n\n- [ ] A new buyer can open each file on a phone.\n- [ ] The instructions work with one example.\n- [ ] The listing matches the delivered files.\n- [ ] Rights to included examples, images and audio are clear.\n- [ ] No customer information, passwords, or private notes are included.\n- [ ] One complete test download succeeded."),
  ];
  const listing = [title,"For "+audience+" who want to "+benefit+".","Digital download: "+names.join(", ")+".", type==="prompts"?"Requires access to your own AI tool. No AI subscription is included.":"Open the CSV in a spreadsheet app; edit the text templates in any text editor.","Seller: verify the edited files and terms before publishing."].join("\n\n");
  return {type,title,files,listing,filename:safeName(title)+".zip"};
}

export function validateBuyerFiles(type, files) {
  const required = Object.hasOwn(layouts,type) ? layouts[type] : null;
  if (!required || !Array.isArray(files) || files.length !== required.length ||
      files.some((item,i)=>item?.name!==required[i] || typeof item.content!=="string" ||
        !item.content.trim() || item.content.length>24000)) throw Error("Every buyer file must be nonempty and under 24,001 characters.");
  return files;
}
export function exportBuyerZip({type,files,approved}) {
  if (approved !== true) throw Error("Review and approve the buyer files before exporting.");
  return zipFiles(validateBuyerFiles(type,files));
}
