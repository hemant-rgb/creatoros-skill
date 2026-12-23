#!/usr/bin/env node
// Local, single-job MP4 exporter. All process arguments are passed without a shell.
"use strict";
const fs=require("node:fs"), path=require("node:path");
const {spawn,spawnSync}=require("node:child_process");
const {once}=require("node:events");
const E=require("./engine.js");
const MB=1000000;
const formats="mov,mp4,m4a,3gp,3g2,mj2,matroska,webm,wav,mp3,png_pipe,jpeg_pipe,webp_pipe";
const local=["-protocol_whitelist","file","-format_whitelist",formats];
const ff=["-hide_banner","-loglevel","error","-nostdin","-n"];
function requireThat(v,msg){if(!v) throw Error(msg);}
function run(bin,args) {
  const r=spawnSync(bin,args,{encoding:"utf8",timeout:30000,maxBuffer:MB,windowsHide:true});
  if(r.error)throw r.error;
  requireThat(r.status===0,bin+" failed. "+r.stderr.slice(-500));
  return r.stdout;
}
function probe(file){
  const args=["-v","error",...local,"-show_entries",
    "stream=codec_type,codec_name,width,height,nb_frames,duration:format=duration","-of","json",file];
  return JSON.parse(run("ffprobe",args));
}
function checkedFile(p){
  const stat=fs.lstatSync(p);
  requireThat(stat.isFile() && !stat.isSymbolicLink(),"Use a regular local file: "+path.basename(p));
  return stat.size;
}
function project(filename,quality) {
  const file=path.resolve(filename);
  requireThat(checkedFile(file)<=256000,"Project JSON exceeds 256 KB");
  const t=E.timeline(JSON.parse(fs.readFileSync(file,"utf8")),quality);
  t.dir=path.dirname(file);
  let bytes=0;
  for(const name of t.files){
    bytes+=checkedFile(path.join(t.dir,name));
    requireThat(bytes<=500*MB,"Inputs exceed 500 MB. Use smaller proxies.");
  }
  t.inputBytes=bytes;
  return t;
}
function inspect(t) {
  const info=new Map();
  for(const f of t.files){
    const meta=probe(path.join(t.dir,f));
    const video=meta.streams.find(s=>s.codec_type==="video");
    const audio=meta.streams.find(s=>s.codec_type==="audio");
    if(video) requireThat(video.width*video.height<=12500000,"Use media up to 12.5 megapixels");
    if(f===t.p.voice || f===t.p.music){
      requireThat(audio,"No audio in "+f);
      if(f===t.p.voice)requireThat(Number(audio.duration||meta.format.duration)<=t.seconds+.08,
        "Voice exceeds timeline. Retime the shots first.");
    }else requireThat(video,"No image or video in "+f);
    info.set(f,{video,seconds:Number(video?.duration||meta.format.duration)});
  }
  for(const {s,start,end} of t.shots)if(s.kind==="clip"){
    requireThat(info.get(s.file).seconds+.05>=(s.offset||0)+(end-start)/t.fps,
      "Clip is shorter than the shot at this offset: "+s.file);
  }
  return info;
}
function plan(t,dir,limit=512,used=0){
  requireThat(Number.isFinite(limit)&&limit>0&&limit<=30000 && Number.isFinite(used)&&used>=0,
    "Use positive MB limits up to 30000 and nonnegative external usage");
  const mbps=({draft:2,hd:5,full:10})[t.quality];
  const mb=Math.ceil(t.seconds*(mbps+.3)/8*1.3+14);
  const stat=fs.statfsSync(dir);
  const free=Math.floor(stat.bavail*stat.bsize/MB);
  const projected=used+Math.ceil(t.inputBytes/MB)+mb;
  const summary={quality:t.quality,width:t.w,height:t.h,frames:t.frames,fps:t.fps,seconds:t.seconds,
    estimatedAdditionalMB:mb,projectedMB:projected,limitMB:limit,freeMB:free,mbps};
  if(projected>=.75*limit) console.warn("Storage warning: projected use reaches at least 75% of budget.");
  requireThat(projected<.90*limit,"Storage guard: projected "+projected+" MB reaches 90% of "+limit+" MB. Reduce the job.");
  requireThat(free>=mb+256,"Keep at least 256 MB free after the job.");
  return summary;
}
const children=new Set();
function processFF(args,stdio) {
  const child=spawn("ffmpeg",[...ff,...args],{stdio,windowsHide:true});
  children.add(child);
  child.once("close",()=>children.delete(child));
  let error="";
  child.stderr.on("data",d=>{error=(error+d).slice(-1200);});
  child.stdin?.on("error",()=>{});
  const finished=once(child,"close").then(([code])=>requireThat(code===0,error||"FFmpeg stopped"));
  finished.catch(()=>{});
  return {child,finished};
}
async function* frames(t,q,info,canvas){
  const s=q.s;
  const count=q.end-q.start;
  if(!s.file){for(let i=0;i<count;i++)yield {};return;}
  const still=s.kind==="image";
  const {width,height}=info.get(s.file).video;
  const scale=Math.min(1,Math.max(t.w,t.h)/Math.max(width,height));
  const w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale));
  const {child,finished}=processFF([...local,"-threads","2",...(s.offset?["-ss",String(s.offset)]:[]),
    "-i",path.join(t.dir,s.file),"-an","-sn","-vf",(still?"":"fps="+t.fps+",")+"scale="+w+":"+h,
    "-frames:v",String(still?1:count),"-pix_fmt","rgba","-f","rawvideo","pipe:1"],["ignore","pipe","pipe"]);
  const tile=canvas.createCanvas(w,h),ctx=tile.getContext("2d");
  const pixels=ctx.createImageData(w,h),block=Buffer.from(pixels.data.buffer);
  let n=0,total=0;
  for await (const chunk of child.stdout) {
    let off=0;
    while(off<chunk.length){
      const len=Math.min(block.length-n,chunk.length-off);
      chunk.copy(block,n,off,off+len);off+=len;n+=len;
      if(n===block.length){
        n=0;ctx.putImageData(pixels,0,0);
        for(let j=0;j<(still?count:1);j++){total++;yield {[s.file]:tile};}
      }
    }
  }
  await finished;
  requireThat(total===count,"Could not decode every frame of "+s.file);
}
function mix(t,tmp){
  const args=[],streams=[];
  if(t.p.tones){
    const wave=E.tones(t,24000);
    fs.writeFileSync(tmp,Buffer.from(wave.buffer),{flag:"wx"});
    args.push("-f","f32le","-ar","24000","-ac","1","-i",tmp);
    streams.push(t.p.voice ? .27 : .8);
  }
  for(const k of ["voice","music"])if(t.p[k]){
    args.push(...local,"-i",path.join(t.dir,t.p[k]));streams.push(k==="voice"?1:.15);
  }
  if(!streams.length)return ["-map","0:v","-an"];
  const parts=streams.map((level,i)=>"["+ (i+1)+":a:0]volume="+level+",apad[a"+i+"]");
  parts.push(streams.map((_,i)=>"[a"+i+"]").join("")+"amix=inputs="+streams.length+
    ":normalize=0,alimiter=limit=0.94:latency=1[a]");
  return [...args,"-filter_complex",parts.join(";"),"-map","0:v","-map","[a]","-c:a","aac","-b:a","160k","-ar","48000"];
}
async function encode(t,out,cfg,info) {
  const canvas=require("@napi-rs/canvas");
  const surface=canvas.createCanvas(t.w,t.h),ctx=surface.getContext("2d");
  const dest=name=>path.join(out,name);
  const temp=dest("tones.partial"),partial=dest("draft.partial");
  const args=["-f","rawvideo","-pix_fmt","rgba","-s",t.w+"x"+t.h,"-r",String(t.fps),"-i","pipe:0",
    ...mix(t,temp),"-t",String(t.seconds),"-c:v","libx264","-threads","2","-preset","veryfast","-crf","18",
    "-maxrate",cfg.mbps+"M","-bufsize",cfg.mbps*2+"M","-pix_fmt","yuv420p",
    "-fs",String((cfg.estimatedAdditionalMB-4)*MB),"-movflags","+faststart","-f","mp4",partial];
  const {child,finished}=processFF(args,["pipe","ignore","pipe"]);
  const coverFrame=Math.min(t.frames-1,Math.round((t.p.cover??Math.min(.8,t.seconds*.35))*t.fps));
  let frame=0;
  for(const q of t.shots){
    for await(const assets of frames(t,q,info,canvas)){
      E.draw(ctx,t,frame,assets);
      if(frame===coverFrame){
        const cover=canvas.createCanvas(t.w,t.h);
        E.draw(cover.getContext("2d"),t,frame,assets,true);
        fs.writeFileSync(dest("cover.jpg"),cover.toBuffer("image/jpeg",93),{flag:"wx"});
      }
      const raw=Buffer.from(ctx.getImageData(0,0,t.w,t.h).data.buffer);
      await new Promise((resolve,reject)=>child.stdin.write(raw,err=>err?reject(err):resolve()));
      frame++;
    }
  }
  child.stdin.end();
  await finished;
  const check=probe(partial);
  const v=check.streams.find(s=>s.codec_type==="video");
  const hasAudio=check.streams.some(s=>s.codec_type==="audio");
  requireThat(v && v.codec_name==="h264" && v.width===t.w && v.height===t.h && Number(v.nb_frames)===t.frames &&
    Math.abs(Number(v.duration)-t.seconds)<.08 && hasAudio===Boolean(t.p.tones||t.p.music||t.p.voice),
    "Encoded file failed verification. Check resource and duration limits.");
  if(t.p.tones)fs.unlinkSync(temp);
  // Sample the actual encoded stream. Include the start, every transition in short cuts and the last frame.
  const ids=new Set([0,t.frames-1]);
  if(t.shots.length<=5)for(const q of t.shots){
    ids.add(q.start);ids.add(Math.floor((q.start+q.end)/2));ids.add(q.end-1);
  }else for(let n=1;n<12;n++)ids.add(Math.floor((t.frames-1)*n/12));
  const samples=[...ids].sort((a,b)=>a-b);
  const columns=t.w<t.h?4:3;
  const filter="select='"+samples.map(n=>"eq(n,"+n+")").join("+")+"',scale="+(t.w<t.h?190:360)+
    ":-2,tile="+columns+"x"+Math.ceil(samples.length/columns)+":padding=3";
  run("ffmpeg",[...ff,"-threads","2","-i",partial,"-an","-vf",filter,"-frames:v","1","-q:v","3",dest("review.jpg")]);
  if(E.srt(t))fs.writeFileSync(dest("captions.srt"),E.srt(t),{flag:"wx"});
  const report={...cfg,hasAudio,coverFrame,sampledFrames:samples,video:v,review:"Pending human review"};
  fs.writeFileSync(dest("report.json"),JSON.stringify(report,null,2),{flag:"wx"});
  const notes=[t.p.title,"",t.p.description||"Description pending","", "SHOT LIST (not chapter metadata)",
    ...t.shots.map(q=>E.stamp(q.start/t.fps)+"  "+q.s.headline.replace(/\n/g," ")),
    "", "Local draft only. Check facts, credits, rights, captions, disclosure and audio before sharing."];
  fs.writeFileSync(dest("draft.txt"),notes.join("\n"),{flag:"wx"});
  fs.renameSync(partial,dest("draft.mp4"));
  console.log("Verified "+t.frames+" video frames. Review "+dest("draft.mp4"));
}
async function main(argv){
  const [cmd,input,...rest]=argv;
  if(cmd==="init"&&input&&rest.length===0){
    fs.writeFileSync(input,JSON.stringify(E.demo,null,2)+"\n",{flag:"wx"});return;
  }
  requireThat(["check","render"].includes(cmd)&&input,
    "node render.cjs init NEW.json | check FILE | render FILE NEW_DIR [draft|hd|full] [limitMB] [otherUsedMB]");
  const target=cmd==="render"?rest.shift():".";
  requireThat(target && rest.length<=3,"Supply a new output folder and check arguments");
  const out=path.resolve(target),t=project(input,rest[0]||"draft");
  const parent=cmd==="render"?path.dirname(out):out;
  const cfg=plan(t,parent,Number(rest[1]??512),Number(rest[2]??0));
  console.log(JSON.stringify(cfg));
  if(cmd==="check")return;
  const info=inspect(t);
  run("ffmpeg",["-version"]);run("ffprobe",["-version"]);
  require.resolve("@napi-rs/canvas");
  fs.mkdirSync(out);
  await encode(t,out,cfg,info);
}
if(require.main===module){
  const stop=()=>{for(const child of children)child.kill();};
  process.on("SIGINT",()=>{stop();process.exit(130);});
  main(process.argv.slice(2)).catch(err=>{stop();console.error(err.message);process.exitCode=1;});
}
module.exports={plan,project,inspect};
