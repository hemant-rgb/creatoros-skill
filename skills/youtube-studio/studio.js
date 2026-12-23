"use strict";
const E=window.CreatorStudio;
const $=id=>document.getElementById(id);
const canvas=$("screen"), ctx=canvas.getContext("2d"), editor=$("project");
const files=new Map();
let t,assets={},frame=0,dirty=false,playing=false,animation,audio,sources=[],recorder,recordURL;
const recordable=!!(window.MediaRecorder && canvas.captureStream && window.MediaStream);
function message(s,error=false){
  $("status").style.color=error?"#ffa68d":"";
  $("status").textContent=s;
}
function lock(b){
  for(const id of ["project","apply","open","media","quality","format","seek","json","cover","subs"])
    $(id).disabled=b;
  for(const btn of $("shots").children)btn.disabled=b;
  $("play").textContent=b?"■ Stop":"▶ Play";
  $("record").disabled=b||!recordable;
  $("subs").disabled=b||!E.srt(t);
}
function show(n){
  frame=Math.max(0,Math.min(t.frames-1,n));
  E.draw(ctx,t,frame,assets);
  $("seek").value=frame;
  $("time").value=(frame/t.fps).toFixed(1)+" / "+t.seconds.toFixed(1)+"s";
  for(const shot of t.shots)$("shots").children[shot.i].classList.toggle("current",
    shot.start<=frame&&frame<shot.end);
}
function save(blob,name){
  const a=document.createElement("a");a.download=name;a.href=URL.createObjectURL(blob);a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
function stale(){
  dirty=true;
  message("Apply edits before playing or saving.");
}
function clearRecording(){
  if(recordURL)URL.revokeObjectURL(recordURL);
  recordURL=null;$("save").hidden=true;$("save").removeAttribute("href");
}
function needClean(){
  if(dirty)throw Error("Apply your storyboard edits first.");
}
async function attachImage(file){
  const image=new Image(),url=URL.createObjectURL(file);
  try{
    image.src=url;await image.decode();
    if(image.width*image.height>12500000)throw Error("Use images under 12.5 megapixels.");
    return image;
  } finally{URL.revokeObjectURL(url);}
}
async function apply(format){
  if(editor.value.length>256000)throw Error("Use a smaller JSON project.");
  const p=JSON.parse(editor.value);if(format)p.format=format;
  const next=E.timeline(p,$("quality").value);
  if(next.shots.some(q=>q.s.kind==="clip"))throw Error("Use the local MP4 renderer for video clips.");
  const loaded=Object.create(null);
  let pixels=0;
  for(const name of next.files){
    const f=files.get(name);
    if(!f)throw Error("Attach "+name+" first, then apply edits.");
    if(name===p.voice||name===p.music)continue;
    const im=await attachImage(f);
    pixels+=im.width*im.height;
    if(pixels>24000000)throw Error("Use smaller images, up to 24 megapixels in total.");
    loaded[name]=im;
  }
  const test=document.createElement("canvas");test.width=next.w;test.height=next.h;
  for(const q of next.shots)E.draw(test.getContext("2d"),next,q.start,loaded);
  t=next;assets=loaded;dirty=false;clearRecording();
  $("format").value=p.format;editor.value=JSON.stringify(p,null,2);
  $("title").textContent=t.p.title;
  canvas.width=t.w;canvas.height=t.h;canvas.classList.toggle("landscape",t.w>t.h);
  $("seek").max=t.frames-1;
  $("shots").replaceChildren();
  for(const q of t.shots){
    const b=document.createElement("button"),label=document.createElement("small");
    label.textContent=String(q.i+1).padStart(2,"0")+" · "+q.s.seconds+"s";
    b.append(label,q.s.headline.replace(/\s+/g," "));
    b.onclick=()=>show(q.start);$("shots").append(b);
  }
  show(0);lock(false);
  message(t.w+" × "+t.h+" · "+t.fps+" fps · "+t.shots.length+" shots"+
    (recordable?"":" · Recording unavailable here. Use the MP4 renderer."));
}
function stop(complete=false){
  cancelAnimationFrame(animation);
  for(const src of sources){
    if(src.started)src.stop();
    src.disconnect();
  }
  sources=[];
  if(recorder && recorder.state!=="inactive"){
    recorder.finishedCut=complete;recorder.stop();
  }else if(t)lock(false);
  playing=false;
}
async function audioTracks(start,record){
  const {p}=t;
  if(!p.tones&&!p.voice&&!p.music)return [];
  audio??=new AudioContext();await audio.resume();
  const destination=record?audio.createMediaStreamDestination():null;
  const compressor=audio.createDynamicsCompressor();
  compressor.connect(destination||audio.destination);
  for(const key of ["voice","music","tones"]){
    if(!p[key])continue;
    const src=audio.createBufferSource(),gain=audio.createGain();
    if(key==="tones"){
      const data=E.tones(t,24000);
      src.buffer=audio.createBuffer(1,data.length,24000);src.buffer.copyToChannel(data,0);
    }else{
      src.buffer=await audio.decodeAudioData(await files.get(p[key]).arrayBuffer());
      if(key==="voice"&&src.buffer.duration>t.seconds+.08)throw Error("Voice is longer than the cut. Adjust the timing.");
    }
    gain.gain.value=key==="voice"?1:key==="music" ? .15 : p.voice ? .27 : .8;
    src.connect(gain).connect(compressor);
    if(start<src.buffer.duration)sources.push(src);
  }
  return destination?destination.stream.getAudioTracks():[];
}
async function play(record){
  if(playing){stop();return;}
  needClean();
  const start=record||frame===t.frames-1?0:frame;
  lock(true);playing=true;$("play").disabled=true;
  let tracks=[];
  try{
    tracks=await audioTracks(start/t.fps,record);
    if(!playing){tracks.forEach(tr=>tr.stop());return;}
    if(record){
      clearRecording();
      tracks.push(...canvas.captureStream(t.fps).getVideoTracks());
      const stream=new MediaStream(tracks);
      const mimeType=["video/webm;codecs=vp8,opus","video/webm","video/mp4"].find(x=>MediaRecorder.isTypeSupported(x));
      if(!mimeType)throw Error("No recording codec here. Use the MP4 renderer.");
      const rec=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:2200000});
      recorder=rec;
      let bytes=0;const chunks=[];
      rec.ondataavailable=e=>{
        bytes+=e.data.size;
        if(bytes>64000000){stop();message("Recording exceeds 64 MB. Use a shorter cut.",true);return;}
        if(e.data.size)chunks.push(e.data);
      };
      rec.onerror=()=>{stop();message("Recording failed. Use the MP4 renderer.",true);};
      rec.onstop=()=>{
        tracks.forEach(tr=>tr.stop());recorder=null;lock(false);
        if(!rec.finishedCut||bytes>64000000||!chunks.length){
          message("Recording stopped without a complete video.",true);return;
        }
        recordURL=URL.createObjectURL(new Blob(chunks,{type:rec.mimeType}));
        $("save").href=recordURL;$("save").download=rec.mimeType.includes("mp4")?"draft.mp4":"draft.webm";
        $("save").hidden=false;message("Recording ready. Save the video and review playback.");
      };
      rec.start(500);message("Recording from the start. Audio is routed to the file.");
    }
    for(const src of sources){src.start(0,start/t.fps);src.started=true;}
    const origin=performance.now();
    const tick=now=>{
      const f=start+Math.floor((now-origin)*t.fps/1000);
      if(f>=t.frames){show(t.frames-1);stop(true);return;}
      if(f!==frame||now===origin)show(f);
      animation=requestAnimationFrame(tick);
    };
    tick(origin);
  }catch(e){tracks.forEach(tr=>tr.stop());stop();throw e;}
  finally{$("play").disabled=false;}
}
function handle(action){
  return async event=>{
    try{await action(event);}
    catch(err){if(!playing&&t){$("format").value=t.p.format;$("quality").value=t.quality;}message(err.message,true);}
  };
}
$("apply").onclick=handle(()=>apply());
editor.oninput=stale;
$("format").onchange=handle(()=>apply($("format").value));
$("quality").onchange=handle(()=>apply());
$("seek").oninput=()=>show(Number($("seek").value));
$("open").onchange=handle(async e=>{
  const f=e.target.files[0];if(!f)return;
  e.target.value="";
  if(f.size>256000)throw Error("Project must be under 256 KB.");
  editor.value=await f.text();stale();await apply();
});
$("media").onchange=handle(e=>{
  const selected=[...e.target.files];e.target.value="";
  const proposed=new Map(files);
  for(const f of selected)proposed.set(f.name,f);
  if([...proposed.values()].reduce((s,f)=>s+f.size,0)>64000000)
    throw Error("Keep browser attachments under 64 MB. Refresh to clear older attachments.");
  for(const f of selected)files.set(f.name,f);
  stale();message("Attached "+selected.map(f=>f.name).join(", ")+". Apply edits to load.");
});
$("play").onclick=handle(()=>play(false));$("record").onclick=handle(()=>play(true));
$("json").onclick=handle(()=>{needClean();save(new Blob([editor.value],{type:"application/json"}),"project.json");});
$("subs").onclick=handle(()=>{needClean();save(new Blob([E.srt(t)],{type:"text/plain"}),"captions.srt");});
$("cover").onclick=handle(()=>{
  needClean();
  const c=document.createElement("canvas");c.width=t.w;c.height=t.h;
  E.draw(c.getContext("2d"),t,frame,assets,true);
  c.toBlob(b=>save(b,"cover.jpg"),"image/jpeg",.94);
});
document.addEventListener("visibilitychange",()=>{if(document.hidden&&playing)stop();});
editor.value=JSON.stringify(E.demo,null,2);handle(()=>apply())();
