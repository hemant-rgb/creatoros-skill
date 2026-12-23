/* Shared offline renderer. No imports, network requests or dynamic code. */
(function (host) {
  "use strict";
  const demo = {
    title: "Can a cube cast a hexagonal shadow?",
    series: "GEOMETRY LAB", format: "wide", accent: "#ffba58", tones: true, cover:10.5,
    description: "Follow the outline of one rotating cube under parallel light. Look straight along a body diagonal and six outer edges form a regular hexagon.",
    scenes: [
      {kind:"shape", label:"The puzzle", headline:"Six sides.\nOne cube?", seconds:3.5,
       from:[-35.264,45,-33],to:[-35.264,45,0], shadow:true,
       caption:"Could this shadow come from a cube?"},
      {kind:"shape",label:"Face first",headline:"Start with\na square.",seconds:3.5,
       from:[-16,26,-8], to:[0,0,0],caption:"Shine parallel light straight at one face."},
      {kind:"shape",label:"Change the angle",headline:"Aim for\na corner.",seconds:4,
       from:[0,0,0],to:[-35.264,45,0], caption:"Turn the cube until two opposite corners line up."},
      {kind:"shape",label:"The reveal",headline:"Trace the\noutline.",seconds:4,
       from:[-35.264,45,0],to:[-35.264,45,0], trace:true,
       caption:"Six equal edges make a regular hexagon."}
    ]
  };
  const profiles = {draft:[640,360,15],hd:[1280,720,24],full:[1920,1080,30]};
  const media = {image:/\.(png|jpe?g|webp)$/i,clip:/\.(mp4|mov|webm)$/i,
                 voice:/\.(wav|mp3|m4a)$/i,music:/\.(wav|mp3|m4a)$/i};
  const ok = (v,msg) => { if (!v) throw Error(msg); };
  const between = (v,min,max) => Number.isFinite(v) && v>=min && v<=max;
  const plain = v => v && typeof v === "object" && !Array.isArray(v);
  function fields(obj, list, where) {
    ok(plain(obj),where+" must be an object");
    for (const k of Object.keys(obj)) ok(list.includes(k),where+" has unknown field "+k);
  }
  function string(v,n,label,optional=false) {
    if (optional && v===undefined) return;
    ok(typeof v==="string" && v.trim() && v.length<=n && !/[\x00-\x09\x0b-\x1f\x7f]/.test(v),
       label+" must be 1–"+n+" characters");
  }
  function file(v,kind) {
    string(v,128,kind);
    ok(/^[^\s.][^/\\:*?"<>|]*$/u.test(v) && !/[/\\:*?"<>|]/.test(v) &&
      !/^(con|prn|aux|nul|com\d|lpt\d)\./i.test(v) && media[kind].test(v),
      "Use a simple local "+kind+" filename with a supported extension");
  }
  function timeline(p,quality="draft") {
    fields(p,["title","series","format","accent","tones","voice","music","description","scenes","cover"],"Project");
    string(p.title,100,"title"); string(p.series,32,"series",true); string(p.description,4000,"description",true);
    ok(["wide","short","square"].includes(p.format),"Choose wide, short or square");
    ok(!("accent" in p) || /^#[a-f0-9]{6}$/i.test(p.accent) && typeof p.accent==="string","Use a #rrggbb accent");
    ok(!("tones" in p) || typeof p.tones==="boolean","tones must be a boolean");
    ok(!(p.music && p.tones),"Choose tones or music");
    ok(Object.hasOwn(profiles,quality),"Choose draft, hd or full");
    let [w,h,fps]=profiles[quality];
    if (p.format==="short") [w,h]=[h,w];
    if (p.format==="square") w=h;
    ok(Array.isArray(p.scenes) && between(p.scenes.length,1,80),"Use 1–80 shots per sequence");
    const files=new Set();
    for(const key of ["voice","music"]) if(key in p){file(p[key],key);files.add(p[key]);}
    let frames=0;
    const shots=p.scenes.map((s,i)=>{
      const at="Shot "+(i+1);
      const specific={shape:["from","to","solid","trace","shadow"],type:["text"],
        bars:["bars"],image:["file","fit"],clip:["file","fit","offset"]};
      ok(plain(s) && typeof s.kind==="string" && Object.hasOwn(specific,s.kind),at+" needs a valid kind");
      fields(s,["kind","seconds","headline","label","caption",...specific[s.kind]],at);
      string(s.headline,70,at+" headline"); string(s.label,32,at+" label",true);
      string(s.caption,125,at+" caption",true);
      ok(between(s.seconds,0.5,30),at+" needs 0.5–30 seconds");
      if(s.kind==="shape") {
        ok(["cube","octahedron","pyramid"].includes(s.solid??"cube"),at+" unsupported solid");
        for(const key of ["trace","shadow"]) if(key in s)ok(typeof s[key]==="boolean",at+" use true or false");
        for(const key of ["from","to"]) if(key in s)ok(Array.isArray(s[key])&&s[key].length===3&&
          s[key].every(v=>between(v,-1440,1440)),at+" needs [pitch,yaw,roll] in degrees");
      } else if(s.kind==="type") string(s.text,40,at+" text");
      else if(s.kind==="bars"){
        ok(Array.isArray(s.bars)&&between(s.bars.length,1,5),at+" needs 1–5 bars");
        s.bars.forEach(row=>{
          ok(Array.isArray(row)&&row.length===2&&between(row[1],0,1e9),at+" needs [label, nonnegative value]");
          string(row[0],20,at+" bar label");
        });
      } else {
        file(s.file,s.kind); files.add(s.file);
        ok(["cover","contain"].includes(s.fit??"contain"),at+" fit must be contain or cover");
        if("offset" in s) ok(between(s.offset,0,86400),at+" invalid offset");
      }
      const start=frames; frames+=Math.round(s.seconds*fps);
      return {s,i,start,end:frames};
    });
    ok(frames<=fps*180,"Split sequences over 180 seconds into chapters");
    if ("cover" in p) ok(between(p.cover,0,(frames-1)/fps),"cover must be a time inside this cut");
    return {p,w,h,fps,frames,seconds:frames/fps,shots,files:[...files],quality};
  }

  function stamp(seconds) {
    return new Date(Math.round(seconds*1000)).toISOString().slice(11,23).replace(".",",");
  }
  function srt(t) {
    let id=0;
    return t.shots.filter(q=>q.s.caption).map(q=>[
      ++id,stamp(q.start/t.fps)+" --> "+stamp(q.end/t.fps),
      q.s.caption.replace(/\s+/g," ").trim(),"\n"
    ].join("\n")).join("");
  }
  const clamp=x=>Math.min(1,Math.max(0,x));
  const smooth=x=>clamp(x)**2*(3-2*clamp(x));
  const two=n=>String(n).padStart(2,"0");
  const paper="#fff7e7", ink="#101b29", faded="#adbed1", teal="#58e1cc";
  const cube=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]];
  const solids={
    cube:[cube,[[0,1,2,3],[0,1,5,4],[1,2,6,5],[3,2,6,7],[0,3,7,4],[4,5,6,7]]],
    pyramid:[[...cube.slice(2,4),cube[6],cube[7],[0,-1.45,0]],[[0,1,3,2],[0,1,4],[1,3,4],[3,2,4],[2,0,4]]],
    octahedron:[[[0,-1.62,0],[0,1.62,0],[1.5,0,0],[0,0,1.5],[-1.5,0,0],[0,0,-1.5]],
      [[0,2,3],[0,3,4],[0,4,5],[0,5,2],[1,2,3],[1,3,4],[1,4,5],[1,5,2]]]
  };
  // Rotate 3D vertices in world space, then project along the Z axis (parallel light).
  function geometry(s,u) {
    const [vertices,faces]=solids[s.solid||"cube"];
    const a=s.from||[-20,18,0],b=s.to||[-28,100,0];
    const [x,y,z]=a.map((v,i)=>(v+(b[i]-v)*smooth((u-.07)/.83))*Math.PI/180);
    const rot=(a,b,t)=>[a*Math.cos(t)-b*Math.sin(t),a*Math.sin(t)+b*Math.cos(t)];
    const points=vertices.map(([X,Y,Z])=>{
      [X,Z]=rot(X,Z,y); [Y,Z]=rot(Y,Z,x); [X,Y]=rot(X,Y,z); return [X,Y,Z];
    });
    const order=faces.map((face,i)=>({i,face:face.map(j=>points[j]),
      z:face.reduce((sum,j)=>sum+points[j][2],0)/face.length})).sort((l,r)=>l.z-r.z);
    // Monotone chain convex hull eliminates internal edges and coincident vertices.
    const sorted=points.slice().sort((p,q)=>p[0]-q[0]||p[1]-q[1]);
    function side(arr){
      const result=[];
      for(const p of arr) {
        while(result.length>1){
          const [a,b]=result.slice(-2);
          if((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])>1e-7)break;
          result.pop();
        }
        result.push(p);
      }
      return result.slice(0,-1);
    }
    return {order,hull:side(sorted).concat(side(sorted.reverse()))};
  }

  function draw(ctx,t,frame,assets={},cover=false){
    const {p,w,h,fps}=t;
    const q=t.shots.find(q=>q.end>frame);
    ok(q && frame>=0,"Frame outside timeline");
    const {s,i,start,end}=q, u=(frame-start)/Math.max(1,end-start-1);
    const wide=w>h, tall=w<h, unit=Math.min(w,h)/720, W=w/unit,H=h/unit;
    const accent=p.accent||"#ffba58";
    ctx.save();ctx.scale(unit,unit);
    const line=(x,y,X,Y,color,width=1)=>{
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
    };
    const circle=(x,y,r,color,stroke=false)=>{
      ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);
      if(stroke){ctx.strokeStyle=color;ctx.lineWidth=1.3;ctx.stroke();}
      else {ctx.fillStyle=color;ctx.fill();}
    };
    function type(str,x,y,width,size,color,align="left",weight=700,rows=1,mono=false) {
      const words=str.trim().split("\n"); let lines;
      for(;;size-=1){
        ctx.font=weight+" "+size+"px "+(mono?'Menlo, Consolas, monospace':'Arial, "DejaVu Sans", sans-serif');
        lines=[];
        for(const part of words){
          let l="";
          for (const word of part.trim().split(/\s+/)){
            const next=l?l+" "+word:word;
            if(l && ctx.measureText(next).width>width){lines.push(l);l=word;}
            else l=next;
          }
          lines.push(l);
        }
        if(lines.length<=rows && lines.every(l=>ctx.measureText(l).width<=width))break;
        if(size<=15)throw Error("Shot "+(i+1)+" text does not fit. Shorten “"+str.slice(0,20)+"…”");
      }
      ctx.textAlign=align;ctx.textBaseline="middle";ctx.fillStyle=color;
      lines.forEach((l,j)=>ctx.fillText(l,x,y+(j-(lines.length-1)/2)*size*1.07));
    }
    const X=wide?W*.716:W*.5,Y=wide?H*.49:tall?H*.499:H*.536;
    const R=wide?207:tall?228:144;
    const bg=ctx.createRadialGradient(X,Y,0,X,Y,Math.max(W,H)*.73);
    bg.addColorStop(0,"#203651");bg.addColorStop(1,"#0a121f");
    ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
    const pad=wide?70:48, top=tall?100:wide?54:34;
    const intro=cover?1:smooth((frame-start)/(fps*.35));
    const tag=(p.series||"").toUpperCase();
    if(tag) {
      ctx.fillStyle=accent;ctx.fillRect(pad,top-10,7,20);
      type(tag,pad+20,top,W*.58,19,paper,"left",700,1,true);
    }
    if(!cover){
      type(two(i+1)+" / "+two(t.shots.length),W-pad,top,140,18,faded,"right",500,1,true);
      line(pad,top+26,W-pad,top+26,"#ffffff33",2);
      line(pad,top+26,pad+(W-pad*2)*(frame+1)/t.frames,top+26,accent,3);
    }
    const left=wide?pad:W/2, align=wide?"left":"center";
    const titleY=wide?H*.48:tall?H*.209:139;
    if(s.label)type(s.label.toUpperCase(),left,wide?titleY-139:tall?titleY-102:titleY-56,
      wide?W*.38:W-pad*2,wide?22:tall?20:16,accent,align,700,1,true);
    type(s.headline,left,titleY+9*(1-intro),wide?W*.392:W-pad*2,wide?87:tall?66:36,paper,align,800,2);
    if(s.kind==="shape"){
      for(let j=-11;j<=11;j++)for(let k=-11;k<=11;k++){
        if(j*j+k*k<115)circle(X+j*R/8,Y+k*R/8,1.3,"#c6e2ff35");
      }
      circle(X,Y,R*1.18,"#9cc6e342",true);
      for(let j=0;j<60;j++) {
        const a=j*Math.PI/30;
        const tick=(n)=>[X+Math.cos(a)*n*R,Y+Math.sin(a)*n*R];
        line(...tick(1.18),...tick(j%5===0?1.245:1.208),j%5===0?"#94bed3":"#53718b",1.5);
      }
      const {order,hull}=geometry(s,u);
      const pos=([x,y])=>[X+x*R*.584,Y+y*R*.584];
      const path=points=>{
        ctx.beginPath();points.forEach((p,j)=>j?ctx.lineTo(...pos(p)):ctx.moveTo(...pos(p)));ctx.closePath();
      };
      const colors=["#ef8069","#ffdf95","#fc8b71","#32b5bb","#52ccca",accent,teal,"#e58c68"];
      ctx.lineJoin="round";
      if(!s.shadow){
        for(const {face,i:idx} of order){
          path(face);ctx.fillStyle=colors[idx];ctx.fill();ctx.strokeStyle=ink;ctx.lineWidth=3;ctx.stroke();
        }
      }
      if(s.trace||s.shadow){
        const f=s.shadow?1:smooth(u*2);
        path(hull);ctx.fillStyle="rgba(9,18,34,"+f*.96+")";ctx.fill();
        ctx.lineWidth=4;ctx.strokeStyle=teal;ctx.stroke();
        hull.forEach((point,k)=>{
          if(s.shadow||u*1.32>=k/hull.length) {
            const [x,y]=pos(point);circle(x,y,9,ink);circle(x,y,6,accent);
            if(!s.shadow)type(String(k+1),X+(x-X)*1.113,Y+(y-Y)*1.113,35,19,paper,"center",700,1,true);
          }
        });
      }
    } else if(s.kind==="bars"){
      const max=Math.max(...s.bars.map(row=>row[1]),1e-9);
      const bw=R*2.34, gap=R*.41;
      s.bars.forEach(([name,value],j)=>{
        const y=Y+(j-(s.bars.length-1)/2)*gap;
        type(name,X-bw/2,y-17,bw*.64,25,paper);
        type(String(value),X+bw/2,y-17,bw*.34,24,teal,"right",700,1,true);
        ctx.fillStyle="#ffffff21";ctx.fillRect(X-bw/2,y+6,bw,16);
        ctx.fillStyle=j===0?accent:teal;ctx.fillRect(X-bw/2,y+6,bw*value/max*smooth(u*2.7-j*.14),16);
      });
    } else if(s.kind==="type"){
      const r=R*(.98+.03*intro);
      for(let j=0;j<6;j++)circle(X,Y,r*(.9+j*.066),j===5?accent:"#ffffff26",true);
      type(s.text,X,Y,R*1.92,116,accent,"center",800,2);
    } else {
      const img=assets[s.file];ok(img,"Attach "+s.file);
      const iw=img.videoWidth||img.width, ih=img.videoHeight||img.height;
      const bw=wide?W*.45:W-pad*2,bh=R*2.35;
      const factor=(s.fit==="cover"?Math.max:Math.min)(bw/iw,bh/ih);
      ctx.save();ctx.beginPath();ctx.rect(X-bw/2,Y-bh/2,bw,bh);ctx.clip();
      ctx.drawImage(img,X-iw*factor/2,Y-ih*factor/2,iw*factor,ih*factor);ctx.restore();
    }
    if(s.caption && !cover)type(s.caption.replace(/\s+/g," "),W/2,tall?H*.796:H*.898,
      wide?W*.84:W*.8,tall?34:31,paper,"center",500,tall?3:2);
    ctx.restore();
  }

  // A quiet, original mallet motif keyed to each shot boundary, in mono PCM.
  function tones(t,rate){
    const out=new Float32Array(Math.ceil(t.seconds*rate));
    const pitches=[220,329.628,440,493.883,659.255,587.33,329.628,246.942];
    for(const q of t.shots)for(let k=0;k<4;k++){
      const st=Math.round((q.start/t.fps+k*.26)*rate),hz=pitches[(2*q.i+k)%8];
      if(st>=(q.end/t.fps)*rate)break;
      for(let n=0;n<1.8*rate&&st+n<out.length;n++){
        const d=n/rate,x=2*Math.PI*hz*d;
        out[st+n]+=.095*Math.min(1,d*120)*Math.exp(-3.7*d)*(Math.sin(x)+.22*Math.sin(2.01*x))
          *Math.min(1,(out.length-st-n)/(.2*rate));
      }
    }
    return out;
  }
  const api={timeline,draw,geometry,stamp,srt,tones,demo,profiles};
  if(typeof module==="object" && module.exports)module.exports=api;else host.CreatorStudio=api;
})(globalThis);
