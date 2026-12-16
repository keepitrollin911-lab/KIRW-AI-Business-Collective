import express from "express";
import crypto from "node:crypto";

export const RIGHTS_BASES = new Set(["owner","licensed","permission","public_domain"]);
export function validateContentRequest(body = {}) {
  const sourceUrl = String(body.sourceUrl || "").trim();
  let parsed;
  try { parsed = new URL(sourceUrl); } catch { return "Provide a valid source URL."; }
  if (!["http:","https:"].includes(parsed.protocol)) return "Source URL must use HTTP or HTTPS.";
  if (!RIGHTS_BASES.has(body.rightsBasis)) return "Select a valid rights basis: ownership, license, permission, or verified public domain.";
  const title = String(body.title || "").trim();
  if (title.length < 3 || title.length > 180) return "Title must be 3–180 characters.";
  const platforms = Array.isArray(body.platforms) ? [...new Set(body.platforms.map(String))] : [];
  const allowed = new Set(["youtube-shorts","tiktok","instagram-reels","facebook-reels"]);
  if (!platforms.length || platforms.some(p => !allowed.has(p))) return "Choose at least one supported short-video platform.";
  return null;
}

const PLATFORMS={
 "youtube-shorts":{name:"YouTube Shorts",hook:"Here’s the quick breakdown",close:"End with the takeaway or show one final number."},
 "tiktok":{name:"TikTok",hook:"Start with the decision",close:"End with a question: what would you do?"},
 "instagram-reels":{name:"Instagram Reels",hook:"Here’s what to look for",close:"End with a short summary people can save."},
 "facebook-reels":{name:"Facebook Reels",hook:"Here’s a practical example",close:"End by inviting viewers to share their own example."}
};
const tidy=text=>text.trim().replace(/\s+/g," ");
const excerpt=(text,limit)=>text.length<=limit?text:text.slice(0,limit).replace(/\s+\S*$/,"")+"…";

function buildBrief({title,sourceUrl,rightsBasis,audience,notes,platforms}){
 const lines=notes.split(/\n+/).map(tidy).filter(Boolean);
 if(lines.join(" ").replace(/\s/g,"").length<24 || lines.join(" ").split(/\s+/).length<5)return null;
 const key=excerpt(lines[0],180);
 const hook=title+": "+key;
 return {
  label:"Local template draft from owner-supplied notes. Source not fetched or verified.",
  title,audience,hook,
  script:[hook,...lines.slice(1),"Close in your own words: what should the viewer do with this information?"],
  shots:["Open on an original visual with the title on screen.","Show an owned example as you deliver the first point: "+key,"End on an original takeaway card."],
  platforms:platforms.map(id=>({name:PLATFORMS[id].name,hook:PLATFORMS[id].hook+": "+hook,caption:title+"\n"+excerpt(lines.join(" "),350),editNote:PLATFORMS[id].close})),
  rightsReview:["Owner-stated basis: "+rightsBasis+". This is not verified.","Verify permission for all footage, audio and images on each platform.","Use your own narration and verify facts and claims before sharing."],
  sourceReference:sourceUrl
 };
}
function briefText(d){
 return [d.label,d.title,"Audience: "+d.audience,"Hook: "+d.hook,"Script",...d.script,"Shot plan",...d.shots,
 ...d.platforms.flatMap(p=>[p.name,"Hook: "+p.hook,"Caption: "+p.caption,p.editNote]),"Rights checklist",...d.rightsReview,"Reference (not fetched): "+d.sourceReference].join("\n\n");
}
export function createContentRouter() {
  const router = express.Router();
  const jobs = new Map();

  router.get("/status", (_req,res) => res.json({
    ok:true, module:"KIRW Faceless Content Money Engine", jobs:jobs.size,
    persistence:"memory-only", publishingEnabled:false,
    note:"Plans and drafts only. No video download, editing, or social publishing is performed by this module."
  }));
  router.get("/jobs", (_req,res) => res.json([...jobs.values()].sort((a,b)=>b.createdAt-a.createdAt)));
  router.get("/jobs/:id", (req,res) => {
    const job=jobs.get(req.params.id);
    if(!job) return res.status(404).json({error:"Content job not found."});
    res.json(job);
  });
  router.post("/plan", (req,res) => {
    const error=validateContentRequest(req.body);
    if(error) return res.status(400).json({error});
    const { sourceUrl, rightsBasis, title }=req.body;
    const platforms=[...new Set(req.body.platforms.map(String))];
    const audience=String(req.body.audience||"general audience").slice(0,300);
    const notes=String(req.body.notes||"").slice(0,3000);
    const id=crypto.randomUUID();
    const job={id,title:String(title).trim(),sourceUrl:String(sourceUrl).trim(),rightsBasis,platforms,audience,notes,createdAt:Date.now()};
    const draft=buildBrief(job);
    job.draft=draft;
    job.mode="local-template";
    job.status=draft?"awaiting_approval":"needs_source_notes";
    const message=draft?"Local draft ready to review.":"Add an original example, key point or takeaway, then submit again.";
    if(!draft)job.error=message;
    job.approval={required:true,approved:false,message:draft?"Review rights, originality, claims and assets before manual export.":message};
    jobs.set(id,job);
    res.status(202).json({id,status:job.status,message});
  });
  router.get("/jobs/:id/export", (req,res) => {
    const job=jobs.get(req.params.id);
    if(!job) return res.status(404).json({error:"Content job not found."});
    if(job.status!=="approved_for_manual_export"||!job.draft) return res.status(409).json({error:"Approve this draft before exporting it."});
    res.attachment("kirw-content-brief.txt").type("text/plain").send(briefText(job.draft));
  });
  router.post("/jobs/:id/review", (req,res) => {
    const job=jobs.get(req.params.id);
    if(!job) return res.status(404).json({error:"Content job not found."});
    if(job.status!=="awaiting_approval") return res.status(409).json({error:"Only completed drafts can be reviewed."});
    const approved=req.body?.approved===true;
    job.approval={required:true,approved,reviewedAt:Date.now(),message:"Review recorded only. No social account was accessed and nothing was published."};
    job.status=approved?"approved_for_manual_export":"changes_requested";
    res.json({ok:true,status:job.status,note:"This does not publish or schedule content."});
  });
  return router;
}
