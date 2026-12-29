import React, { useEffect, useRef, useState } from "react";
import { zipSync } from "fflate";
import { Studio, Box, Control, FileButton, canvasBlob } from "./StudioUI.jsx";
import { save, loadImage } from "./imageHelpers.js";

const presets = [
  ["Passport",3.5,4.5,"cm",50],["Signature",4.5,2,"cm",20],
  ["Square photo",213,213,"px",30],["SSC Photo",3.5,4.5,"cm",40],
  ["SSC Sign",4,2,"cm",15],["Portrait",350,450,"px",60],
];
const crc32 = bytes => { let c=0xffffffff; for (const b of bytes) { c ^= b; for(let k=0;k<8;k++) c=(c>>>1)^((c&1)?0xedb88320:0); } return (c^0xffffffff)>>>0; };
async function withDpi(blob, dpi, format) {
  const bytes=new Uint8Array(await blob.arrayBuffer());
  if (format==="JPG") {
    if (bytes[2]===0xff && bytes[3]===0xe0 && String.fromCharCode(...bytes.slice(6,11))==="JFIF\0") {
      bytes[13]=1; bytes[14]=(dpi>>8)&255; bytes[15]=dpi&255; bytes[16]=(dpi>>8)&255; bytes[17]=dpi&255;
    }
    return new Blob([bytes],{type:"image/jpeg"});
  }
  const chunk=new Uint8Array(21), view=new DataView(chunk.buffer);
  view.setUint32(0,9); chunk.set([112,72,89,115],4);
  const ppm=Math.round(dpi/0.0254); view.setUint32(8,ppm); view.setUint32(12,ppm); chunk[16]=1; view.setUint32(17,crc32(chunk.slice(4,17)));
  const parts=[bytes.slice(0,8)]; let pos=8;
  while(pos+12<=bytes.length) {
    const len=new DataView(bytes.buffer,bytes.byteOffset+pos,4).getUint32(0);
    const name=String.fromCharCode(...bytes.slice(pos+4,pos+8));
    if(name!=="pHYs") parts.push(bytes.slice(pos,pos+12+len));
    if(name==="IHDR") parts.push(chunk);
    pos+=12+len;
  }
  return new Blob(parts,{type:"image/png"});
}
async function resize(file,s) {
  const image=await loadImage(file);
  const factor=s.unit==="cm"?s.dpi/2.54:s.unit==="mm"?s.dpi/25.4:1;
  const w=s.dimensions?Math.max(1,Math.round(s.width*factor)):image.width;
  const h=s.dimensions?Math.max(1,Math.round(s.height*factor)):image.height;
  if(w>8192||h>8192||w*h>16000000) throw new Error("Dimensions bahut badi hain (max 16 MP).");
  const c=document.createElement("canvas"); c.width=w;c.height=h;
  const ctx=c.getContext("2d");
  if(s.format==="JPG") {ctx.fillStyle="#ffffff";ctx.fillRect(0,0,w,h);}
  const scale=s.fit==="Stretch"?null:(s.fit==="Crop to fill"?Math.max(w/image.width,h/image.height):Math.min(w/image.width,h/image.height));
  const dw=scale===null?w:image.width*scale,dh=scale===null?h:image.height*scale;
  ctx.drawImage(image,(w-dw)/2,(h-dh)/2,dw,dh);
  const mime=s.format==="JPG"?"image/jpeg":"image/png";
  let blob=await canvasBlob(c,mime,s.quality/100);
  if(!blob) throw new Error("Image export failed.");
  if(s.target&&s.format==="JPG" && blob.size>s.kb*1024) {
    let lo=.05,hi=s.quality/100,best=await canvasBlob(c,mime,lo);
    if(!best) throw new Error("Compression failed.");
    for(let i=0;i<9;i++) {
      const mid=(lo+hi)/2,b=await canvasBlob(c,mime,mid);
      if(b&&b.size<=s.kb*1024) {best=b;lo=mid;} else hi=mid;
    }
    blob=best;
  }
  blob=await withDpi(blob,s.dpi,s.format);
  return {blob,w,h};
}
export default function ImageResizeStudio() {
  const [files,setFiles]=useState([]),[results,setResults]=useState([]),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  const [s,setS]=useState({unit:"cm",width:3.5,height:4.5,dpi:300,dimensions:true,target:true,kb:50,fit:"Fit frame",format:"JPG",quality:90,lock:false,prefix:"resized-"});
  const urls=useRef([]);
  const change=(k,v)=>setS(old=>({...old,[k]:v}));
  const add=chosen=>{
    const good=chosen.filter(f=>["image/jpeg","image/png","image/webp"].includes(f.type)&&f.size<=30*1024*1024);
    setError(good.length===chosen.length?"":"Sirf JPG/PNG/WebP, max 30 MB per image.");
    setFiles(old=>[...old,...good].slice(0,30).map((f,i)=>f instanceof File?{file:f,id:Date.now()+"-"+i}:f));
  };
  useEffect(()=>{
    let cancelled=false, owned=[];
    if(!files.length) {setResults([]);setBusy(false);return;}
    setBusy(true);
    const timer=setTimeout(async()=>{
      const next=[];
      for(const item of files) {
        if(cancelled) break;
        try {
          const out=await resize(item.file,s),url=URL.createObjectURL(out.blob); owned.push(url);
          next.push({...item,...out,url});
        } catch(e) {next.push({...item,error:e.message});}
      }
      if(!cancelled) {setResults(next);setBusy(false);}
    },180);
    return ()=>{cancelled=true;clearTimeout(timer);owned.forEach(u=>URL.revokeObjectURL(u));};
  },[files,s]);
  useEffect(()=>{
    const paste=e=>{const images=Array.from(e.clipboardData?.files||[]).filter(f=>f.type.startsWith("image/"));if(images.length)add(images);};
    window.addEventListener("paste",paste);return()=>window.removeEventListener("paste",paste);
  },[]);
  const dimension=(key,val)=>setS(old=>({...old,[key]:val,...(old.lock&&old.width>0&&old.height>0?{[key==="width"?"height":"width"]:key==="width"?+(val*old.height/old.width).toFixed(3):+(val*old.width/old.height).toFixed(3)}:{})}));
  const unitChange=unit=>setS(old=>{
    const mm=u=>u==="cm"?10:u==="mm"?1:25.4/old.dpi;
    return {...old,unit,width:+(old.width*mm(old.unit)/mm(unit)).toFixed(3),height:+(old.height*mm(old.unit)/mm(unit)).toFixed(3)};
  });
  const name=r=>(s.prefix||"")+r.file.name.replace(/\.[^.]+$/,"")+"."+(s.format==="JPG"?"jpg":"png");
  const downloadAll=()=>results.filter(r=>r.blob).forEach(r=>save(r.blob,name(r)));
  const zip=async()=>{
    const entries={}; let i=0;
    for(const r of results.filter(x=>x.blob)) {let n=name(r);while(entries[n]) n=(++i)+"-"+name(r);entries[n]=new Uint8Array(await r.blob.arrayBuffer());}
    save(new Blob([zipSync(entries)],{type:"application/zip"}),"resized-images.zip");
  };
  const upload=<FileButton accept="image/jpeg,image/png,image/webp" multiple onFiles={add}>Select images</FileButton>;
  return <Studio title="Image Resizer & Target KB Studio" description="Batch resize, dimensions aur file size set karke images save karein.">
    <div className="studio-layout"><div>
      <Box title="1 · Upload photos"><div className="studio-drop" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();add(Array.from(e.dataTransfer.files));}}>{upload}<p className="studio-note">Click, drag & drop, ya Ctrl+V · JPG, PNG, WebP</p></div></Box>
      <Box title="2 · Presets"><div className="studio-chips">{presets.map(([label,w,h,unit,kb])=><button key={label} onClick={()=>setS(old=>({...old,width:w,height:h,unit,kb,dimensions:true,target:true}))}>{label} · {w}×{h} {unit}</button>)}</div></Box>
      <Box title="3 · Settings">
        <label className="studio-check"><input type="checkbox" checked={s.target} onChange={e=>change("target",e.target.checked)}/> Target maximum KB</label>
        <Control label="Target KB" type="number" min="1" max="20000" value={s.kb} onChange={v=>change("kb",Math.max(1,v))}/>
        <div className="studio-chips">{[20,50,100,200,300,500].map(k=><button className={s.kb===k?"active":""} key={k} onClick={()=>change("kb",k)}>{k} KB</button>)}</div>
        <label className="studio-check"><input type="checkbox" checked={s.dimensions} onChange={e=>change("dimensions",e.target.checked)}/> Resize dimensions</label>
        <div className="studio-grid"><Control label="Unit" options={["px","cm","mm"]} value={s.unit} onChange={unitChange}/>
          <Control label="Width" type="number" min=".01" step="any" value={s.width} onChange={v=>dimension("width",v)}/>
          <Control label="Height" type="number" min=".01" step="any" value={s.height} onChange={v=>dimension("height",v)}/>
          <Control label="DPI" options={["72","150","300","600"]} value={String(s.dpi)} onChange={v=>change("dpi",Number(v))}/>
          <Control label="Fit" options={["Fit frame","Crop to fill","Stretch"]} value={s.fit} onChange={v=>change("fit",v)}/>
          <Control label="Format" options={["JPG","PNG"]} value={s.format} onChange={v=>change("format",v)}/>
          <Control label="Filename prefix" value={s.prefix} onChange={v=>change("prefix",v.replace(/[\\/]/g,"-"))}/>
        </div>
        <label className="studio-check"><input type="checkbox" checked={s.lock} onChange={e=>change("lock",e.target.checked)}/> Lock current ratio</label>
        <Control label={"JPG quality · "+s.quality+"%"} type="range" min="5" max="100" value={s.quality} onChange={v=>change("quality",v)}/>
        <p className="studio-note">Target JPG quality se approximate hota hai. PNG ya fixed dimensions mein target miss ho sakta hai.</p>
      </Box>
    </div><Box title={"Image queue · "+files.length+" files"}>
      <div className="studio-actions"><button disabled={busy||!results.some(r=>r.blob)} onClick={zip}>Download ZIP</button><button disabled={busy||!results.some(r=>r.blob)} onClick={downloadAll}>Download all</button><button disabled={!files.length} onClick={()=>setFiles([])}>Clear</button></div>
      {error&&<p role="status" className="studio-error">{error}</p>}
      {busy&&<p className="studio-note">Processing…</p>}
      {!files.length&&<div className="studio-drop">No images uploaded</div>}
      <div className="studio-queue">{!busy&&results.map(r=><div className="studio-item" key={r.id}>
        {r.url&&<img src={r.url} alt="Resized preview"/>}<div><strong>{r.file.name}</strong><p className="studio-note">{r.error||((r.file.size/1024).toFixed(1)+" KB → "+(r.blob.size/1024).toFixed(1)+" KB · "+r.w+"×"+r.h+" px")}</p>
        {r.blob&&s.target&&r.blob.size>s.kb*1024&&<p className="studio-error">Target se bada hai.</p>}
        <div className="studio-actions">{r.blob&&<button onClick={()=>save(r.blob,name(r))}>Save</button>}<button onClick={()=>setFiles(old=>old.filter(x=>x.id!==r.id))}>Remove</button></div></div>
      </div>)}</div>
    </Box></div>
  </Studio>;
}
