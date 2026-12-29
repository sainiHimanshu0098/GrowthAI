import React, { useEffect, useRef, useState } from "react";
import { PDFDocument, StandardFonts, rgb, degrees } from "pdf-lib";
import { zipSync } from "fflate";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { Studio, Box, Control, FileButton, fileDataUrl } from "./StudioUI.jsx";
import { save } from "./imageHelpers.js";

const positions=["Top left","Top center","Top right","Middle left","Center","Middle right","Bottom left","Bottom center","Bottom right"];
const anchor=(w,h,pos)=>{
  const i=positions.indexOf(pos), col=i%3,row=Math.floor(i/3);
  return [w*[.2,.5,.8][col],h*[.15,.5,.85][row]];
};
const expand=(s,file,page,total)=>s.replaceAll("{date}",new Date().toLocaleDateString("en-GB")).replaceAll("{time}",new Date().toLocaleTimeString()).replaceAll("{page_number}",String(page)).replaceAll("{total_pages}",String(total)).replaceAll("{filename}",file.replace(/\.pdf$/i,""));
const centers=(w,h,s)=>s.repeat?Array.from({length:9},(_,i)=>[w*(i%3+.5)/3,h*(Math.floor(i/3)+.5)/3]):[anchor(w,h,s.position)];
const colorHex=hex=>rgb(parseInt(hex.slice(1,3),16)/255,parseInt(hex.slice(3,5),16)/255,parseInt(hex.slice(5,7),16)/255);
const fonts={"Helvetica":StandardFonts.Helvetica,"Helvetica Bold":StandardFonts.HelveticaBold,"Times Roman":StandardFonts.TimesRoman,"Courier":StandardFonts.Courier};
export default function PdfWatermarkStudio() {
  const [files,setFiles]=useState([]),[selected,setSelected]=useState(0),[page,setPage]=useState(1),[total,setTotal]=useState(0),[size,setSize]=useState([595,842]);
  const [logo,setLogo]=useState(null),[logoUrl,setLogoUrl]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  const [s,setS]=useState({text:"CONFIDENTIAL",font:"Helvetica Bold",fontSize:46,color:"#64748b",opacity:18,angle:45,position:"Center",repeat:false,mode:"Text",logoSize:25,numbers:false,numberPosition:"Bottom center",start:1});
  const change=(k,v)=>setS(old=>({...old,[k]:v}));
  const canvas=useRef(null);
  const file=files[selected];
  useEffect(()=>{
    if(!file) return;
    let cancelled=false,doc,task;
    (async()=>{
      try {
        const lib=await import("pdfjs-dist/build/pdf.mjs");lib.GlobalWorkerOptions.workerSrc=workerUrl;
        doc=await lib.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise;
        if(cancelled) {await doc.destroy();return;}
        setTotal(doc.numPages);
        const p=await doc.getPage(Math.min(page,doc.numPages));
        const v=p.getViewport({scale:1});setSize([v.width,v.height]);
        const view=p.getViewport({scale:Math.min(1.4,650/v.width)});
        if(cancelled||!canvas.current) return;
        const c=canvas.current; c.width=view.width;c.height=view.height;
        task=p.render({canvasContext:c.getContext("2d"),viewport:view});
        await task.promise;
      } catch(e) {if(!cancelled&&e.name!=="RenderingCancelledException") setError(e.message||"PDF preview failed.");}
    })();
    return()=>{cancelled=true;task?.cancel();if(doc) doc.destroy();};
  },[file,page]);
  const add=chosen=>{
    const good=chosen.filter(f=>f.name.toLowerCase().endsWith(".pdf")&&f.size<=100*1024*1024);
    setFiles(good);setSelected(0);setPage(1);setTotal(0);setError(good.length===chosen.length?"":"PDF only, max 100 MB each.");
  };
  const logoUpload=async chosen=>{
    try {
      const f=chosen[0];if(!f)return;
      if(!["image/png","image/jpeg"].includes(f.type)||f.size>5*1024*1024) throw new Error("PNG/JPG logo max 5 MB.");
      setLogoUrl(await fileDataUrl(f));setLogo(f);setError("");
    } catch(e){setError(e.message);}
  };
  const exportFiles=async()=>{
    setBusy(true);setError("");
    try {
      const out={};
      for(const f of files) {
        const pdf=await PDFDocument.load(await f.arrayBuffer());
        const font=await pdf.embedFont(fonts[s.font]);
        let image;
        if(s.mode==="Logo"&&logo) {
          const bytes=new Uint8Array(await logo.arrayBuffer());
          image=logo.type==="image/png"?await pdf.embedPng(bytes):await pdf.embedJpg(bytes);
        }
        const pages=pdf.getPages();
        pages.forEach((p,i)=>{
          const {width:w,height:h}=p.getSize();
          const text=expand(s.text,f.name,i+1,pages.length);
          const points=centers(w,h,s);
          for(const [cx,top] of points) {
            const cy=h-top,rad=s.angle*Math.PI/180;
            if(s.mode==="Logo"&&image) {
              const iw=w*s.logoSize/100,ih=iw*image.height/image.width;
              p.drawImage(image,{x:cx-iw/2*Math.cos(rad)+ih/2*Math.sin(rad),y:cy-iw/2*Math.sin(rad)-ih/2*Math.cos(rad),width:iw,height:ih,rotate:degrees(s.angle),opacity:s.opacity/100});
            } else if(s.mode==="Text"&&text) {
              const tw=font.widthOfTextAtSize(text,s.fontSize);
              p.drawText(text,{x:cx-tw/2*Math.cos(rad),y:cy-tw/2*Math.sin(rad)-s.fontSize*.3,size:s.fontSize,font,color:colorHex(s.color),opacity:s.opacity/100,rotate:degrees(s.angle)});
            }
          }
          if(s.numbers) {
            const label=String(s.start+i),[x,y]=anchor(w,h,s.numberPosition),fs=12,tw=font.widthOfTextAtSize(label,fs);
            p.drawText(label,{x:x-tw/2,y:h-y,size:fs,font,color:rgb(.12,.16,.2)});
          }
        });
        let name=f.name.replace(/\.pdf$/i,"")+"-watermarked.pdf";let n=1;while(out[name]) name=(n++)+"-"+f.name.replace(/\.pdf$/i,"")+"-watermarked.pdf";
        out[name]=await pdf.save();
      }
      if(files.length===1) {const [name,bytes]=Object.entries(out)[0];save(new Blob([bytes],{type:"application/pdf"}),name);}
      else save(new Blob([zipSync(out)],{type:"application/zip"}),"watermarked-pdfs.zip");
    } catch(e){setError(e.message||"PDF export failed.");}
    finally{setBusy(false);}
  };
  const [w,h]=size;
  const previewText=expand(s.text,file?.name||"sample.pdf",page,total||1);
  return <Studio title="PDF Watermark & Page Numbers Studio" description="PDFs par text, logo aur page numbers lagayein. Processing browser mein hoti hai.">
    <div className="studio-layout"><div>
      <Box title="1 · Document & live preview"><div className="studio-drop" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();add(Array.from(e.dataTransfer.files));}}>
        <FileButton accept=".pdf,application/pdf" multiple onFiles={add}>Choose PDFs</FileButton><p className="studio-note">Ya PDFs yahan drag & drop karein</p></div>
        {!!files.length&&<><Control label="Document" options={files.map((f,i)=>String(i+1)+" · "+f.name)} value={String(selected+1)+" · "+file?.name} onChange={v=>{setSelected(parseInt(v)-1);setPage(1);}}/>
          <Control label={"Page · "+page+" / "+total} type="range" min="1" max={Math.max(1,total)} value={page} onChange={setPage}/>
          <div className="watermark-preview"><canvas ref={canvas}/><svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
            {centers(w,h,s).map(([x,y],i)=><g key={i} transform={`translate(${x} ${y}) rotate(${-s.angle})`} opacity={s.opacity/100}>
              {s.mode==="Logo"&&logoUrl?<image href={logoUrl} x={-w*s.logoSize/200} y={-w*s.logoSize/200} width={w*s.logoSize/100} height={w*s.logoSize/100} preserveAspectRatio="xMidYMid meet"/>:s.mode==="Text"&&<text textAnchor="middle" dominantBaseline="middle" fill={s.color} fontSize={s.fontSize} fontFamily={s.font.startsWith("Times")?"Times New Roman":s.font==="Courier"?"monospace":"Helvetica, Arial"} fontWeight={s.font.includes("Bold")?"bold":"normal"}>{previewText}</text>}
            </g>)}
            {s.numbers&&(()=>{const [x,y]=anchor(w,h,s.numberPosition);return <text x={x} y={y} textAnchor="middle" fontSize="12" fill="#1f2937">{s.start+page-1}</text>;})()}
          </svg></div></>}
      </Box>
    </div><Box title="2 · Watermark controls">
      <div className="studio-chips">{["Text","Logo"].map(m=><button key={m} className={s.mode===m?"active":""} onClick={()=>change("mode",m)}>{m}</button>)}</div>
      {s.mode==="Text"?<><Control label="Watermark text" value={s.text} onChange={v=>change("text",v)} maxLength="150"/>
        <div className="studio-chips">{["{date}","{time}","{page_number}","{total_pages}","{filename}"].map(t=><button key={t} onClick={()=>change("text",s.text+t)}>{t}</button>)}</div>
        <div className="studio-chips">{["CONFIDENTIAL","SAMPLE","APPROVED","COPY"].map(t=><button key={t} onClick={()=>change("text",t)}>{t}</button>)}</div>
        <div className="studio-grid"><Control label="Font" options={Object.keys(fonts)} value={s.font} onChange={v=>change("font",v)}/><Control label="Color" type="color" value={s.color} onChange={v=>change("color",v)}/></div>
        <Control label={"Font size · "+s.fontSize+" pt"} type="range" min="10" max="150" value={s.fontSize} onChange={v=>change("fontSize",v)}/>
      </>:<><FileButton accept="image/png,image/jpeg" onFiles={logoUpload}>Upload logo</FileButton>
        <Control label={"Logo width · "+s.logoSize+"%"} type="range" min="5" max="80" value={s.logoSize} onChange={v=>change("logoSize",v)}/></>}
      <Control label={"Opacity · "+s.opacity+"%"} type="range" min="1" max="100" value={s.opacity} onChange={v=>change("opacity",v)}/>
      <Control label={"Rotation · "+s.angle+"°"} type="range" min="-180" max="180" value={s.angle} onChange={v=>change("angle",v)}/>
      <div className="studio-chips">{[0,45,-45,90].map(a=><button key={a} onClick={()=>change("angle",a)}>{a}°</button>)}</div>
      <Control label="Placement" options={positions} value={s.position} onChange={v=>change("position",v)}/>
      <label className="studio-check"><input type="checkbox" checked={s.repeat} onChange={e=>change("repeat",e.target.checked)}/> Repeat 3×3 grid</label>
      <label className="studio-check"><input type="checkbox" checked={s.numbers} onChange={e=>change("numbers",e.target.checked)}/> Add page numbers</label>
      {s.numbers&&<><Control label="Number position" options={positions} value={s.numberPosition} onChange={v=>change("numberPosition",v)}/><Control label="Start number" type="number" min="1" value={s.start} onChange={v=>change("start",Math.max(1,v))}/></>}
      <button className="studio-primary" disabled={!files.length||busy||(s.mode==="Logo"&&!logo)} onClick={exportFiles}>{busy?"Processing…":files.length>1?"Download ZIP":"Download PDF"}</button>
      {error&&<p role="alert" className="studio-error">{error}</p>}
    </Box></div>
  </Studio>;
}
