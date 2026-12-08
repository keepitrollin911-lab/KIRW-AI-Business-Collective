import {mkdtemp,writeFile,readFile,rm,stat} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
const exec=promisify(execFile);
const clean=x=>String(x??"").replace(/[\x00-\x1f\x7f]/g," ").trim().slice(0,100);
const esc=x=>clean(x).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&apos;"}[c]));
export function mediaPlan(run){
 const topic=clean(run.topic);
 return {topic,assets:["poster.svg","soundtrack.wav","captions.vtt"],optional:["preview.mp4"],durationSeconds:12,origin:"original deterministic graphic, synthesized instrumental and planned on-screen text; no voice or source footage",captions:["Explore "+topic,"Start with one small, useful experiment.","Review the result before sharing."],publishState:"blocked_unverified"};
}
export function poster(plan){
 return '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920"><rect width="1080" height="1920" fill="#08160e"/><rect x="60" y="60" width="960" height="1800" rx="35" stroke="#76ff9a" stroke-width="6" fill="none"/><text x="100" y="180" fill="#76ff9a" font-size="46" font-family="sans-serif">KIRW / ORIGINAL DRAFT</text><text x="100" y="350" font-size="48" fill="#ffffff" font-family="sans-serif">'+esc(plan.topic.slice(0,28))+'</text><text x="100" y="420" fill="#bde4c9" font-size="32" font-family="sans-serif">One idea. One useful experiment.</text></svg>';
}
export function captions(plan){return "WEBVTT\n\n"+plan.captions.map((line,i)=>"00:00:"+String(i*4).padStart(2,"0")+".000 --> 00:00:"+String((i+1)*4).padStart(2,"0")+".000\n"+clean(line).replace(/-->/g,"→").replace(/[<>]/g,"")+"\n").join("\n");}
export function soundtrack(){
 const rate=8000,count=rate*12,b=Buffer.alloc(44+count*2);
 b.write("RIFF",0);b.writeUInt32LE(b.length-8,4);b.write("WAVEfmt ",8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write("data",36);b.writeUInt32LE(count*2,40);
 const notes=[130.81,164.81,196,220,146.83,174.61,196,130.81];
 for(let i=0;i<count;i++){const t=i/rate,k=Math.floor(t/0.75)%notes.length,phase=t%0.75,env=Math.min(1,phase/.05)*Math.exp(-phase*4)*Math.min(1,(12-t)/.2);const val=Math.round(5200*env*(Math.sin(2*Math.PI*notes[k]*t)+0.28*Math.sin(4*Math.PI*notes[k]*t)));b.writeInt16LE(val,44+2*i);}
 return b;
}
let rendering=false;
export async function renderPreview(plan,{enabled=false}={}){
 if(!enabled)throw Error("FFmpeg preview rendering disabled");
 if(rendering)throw Error("Preview renderer busy");
 rendering=true;let dir;
 try{
  dir=await mkdtemp(path.join(tmpdir(),"kirw-media-"));
  const w=360,h=640,pix=Buffer.alloc(w*h*3);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*3,edge=x<5||x>w-6||y<5||y>h-6,grid=x%36===0||y%36===0;pix[i]=edge?100:8;pix[i+1]=edge?240:grid?70:24;pix[i+2]=edge?120:18;}
  await Promise.all([writeFile(path.join(dir,"frame.ppm"),Buffer.concat([Buffer.from("P6\n"+w+" "+h+"\n255\n"),pix])),writeFile(path.join(dir,"audio.wav"),soundtrack()),writeFile(path.join(dir,"text.vtt"),captions(plan))]);
  const output=path.join(dir,"preview.mp4");
  await exec("ffmpeg",["-nostdin","-hide_banner","-loglevel","error","-loop","1","-framerate","15","-i",path.join(dir,"frame.ppm"),"-i",path.join(dir,"audio.wav"),"-i",path.join(dir,"text.vtt"),"-t","12","-c:v","libx264","-pix_fmt","yuv420p","-c:a","aac","-c:s","mov_text","-threads","1","-movflags","+faststart",output],{timeout:25000,maxBuffer:128000});
  if((await stat(output)).size>6000000)throw Error("Preview exceeds size limit");
  return await readFile(output);
 }finally{if(dir)await rm(dir,{recursive:true,force:true}).catch(()=>{});rendering=false;}
}
