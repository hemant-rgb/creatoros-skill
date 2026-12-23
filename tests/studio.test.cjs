const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const base = "../skills/youtube-studio/";
const E = require(base + "engine.js");
const {plan,project} = require(base + "render.cjs");
const fixture = f => path.resolve(__dirname,base,"examples",f+".json");
const shot = {kind:"type",headline:"One",text:"test",seconds:2};
const video = (s=shot) => ({title:"Test",format:"wide",scenes:[s]});

test("Both example projects work with all three profiles",()=>{
  for(const name of ["cube","short"])for(const profile of ["draft","hd","full"]){
    const t=project(fixture(name),profile);
    assert.equal(t.files.length,0);
    assert.equal(t.shots.at(-1).end,t.frames);
    assert.equal(t.w>t.h,name==="cube");
    assert.equal(t.frames,t.shots.reduce((sum,q)=>sum+Math.round(q.s.seconds*t.fps),0));
  }
  assert.deepEqual(project(fixture("cube"),"hd").p,E.demo);
});
test("The same cube projects a square and a regular hexagon",()=>{
  const {scenes}=E.demo;
  assert.equal(E.geometry(scenes[2],0).hull.length,4);
  const hex=E.geometry(scenes[2],1).hull;
  assert.equal(hex.length,6);
  const lengths=hex.map(([x,y],i)=>Math.hypot(x-hex[(i+1)%6][0],y-hex[(i+1)%6][1]));
  assert.ok(Math.max(...lengths)-Math.min(...lengths)<0.0001);
  assert.deepEqual(hex,E.geometry(scenes[3],0).hull);
});
test("Captions follow frame boundaries and skip uncued shots",()=>{
  const t=E.timeline({...video(),scenes:[{...shot,seconds:1.5}, {...shot,caption:"Hello\nworld"}]});
  assert.equal(E.srt(t),"1\n00:00:01,533 --> 00:00:03,533\nHello world\n\n");
  assert.equal(E.srt(E.timeline(video())),"");
});
test("Local score has a bounded peak and matches the timeline",()=>{
  const t=E.timeline(E.demo);
  const samples=E.tones(t,24000);
  assert.equal(samples.length,Math.ceil(t.seconds*24000));
  const peak=samples.reduce((peak,x)=>Math.max(peak,Math.abs(x)),0);
  assert.ok(peak>0.05&&peak<1);
});
test("Invalid shots, excessive durations and unexpected directives are rejected",()=>{
  for(const s of [{seconds:-1},{seconds:NaN},{seconds:31},{kind:"script"},{code:"do something"},
      {headline:""},{kind:"bars",bars:[["a",-1]]},{kind:"shape",from:[1,2]}]){
    assert.throws(()=>E.timeline(video({...shot,...s})));
  }
  assert.throws(()=>E.timeline({...video(),scenes:Array(7).fill({...shot,seconds:30})}),/180/);
  assert.throws(()=>E.timeline({...video(),scenes:Array(81).fill(shot)}),/80/);
  assert.throws(()=>E.timeline({...video(),cover:3}),/cover/);
  assert.throws(()=>E.timeline({...video(),voice:"https://host/clip.mp3"}));
  assert.throws(()=>E.timeline({...video(),tones:true,music:"bed.wav"}));
});
test("Only plain local filenames are accepted and reused sources count once",()=>{
  const image={kind:"image",headline:"Photo",file:"a photo.jpg",seconds:1};
  for(const file of ["../s.jpg","/s.jpg","..\\s.jpg","C:\\s.jpg","https://x/y.jpg",".hidden.jpg","test.svg","CON.jpg"]){
    assert.throws(()=>E.timeline(video({...image,file})));
  }
  assert.deepEqual(E.timeline({...video(),scenes:[image,image]}).files,[image.file]);
  const clip={kind:"clip",headline:"Shot",seconds:2,file:"shot.mp4",offset:1};
  assert.equal(E.timeline(video(clip)).shots[0].s.offset,1);
  assert.throws(()=>E.timeline(video({...clip,offset:-1})));
});
test("Estimate counts media and other usage and blocks a job at the limit",()=>{
  const t=project(fixture("cube"),"hd");
  const initial=plan(t,__dirname);
  t.inputBytes=2000000;
  const measured=plan(t,__dirname,512,25);
  assert.equal(measured.projectedMB,initial.projectedMB+27);
  assert.throws(()=>plan(t,__dirname,100,90),/Storage guard/);
  assert.throws(()=>plan(t,__dirname,30001),/limit/);
  assert.throws(()=>plan(t,__dirname,100,-1),/limit/);
});
