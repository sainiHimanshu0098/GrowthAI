import React, { useState } from "react";
import { createPortal } from "react-dom";
import { Studio, Box, Control } from "./StudioUI.jsx";
import "./printable-document.css";

export default function PrintableDocument() {
  const [title,setTitle]=useState(""),[subtitle,setSubtitle]=useState(""),[body,setBody]=useState("");
  const [paper,setPaper]=useState("A4"),[font,setFont]=useState("Arial"),[fontSize,setFontSize]=useState("12");
  const [align,setAlign]=useState("Left"),[margin,setMargin]=useState("20");
  const width=paper==="A4"?210:215.9, height=paper==="A4"?297:279.4;
  const style={fontFamily:font==="Georgia"?"Georgia, serif":font==="Times New Roman"?"'Times New Roman', serif":"Arial, sans-serif",fontSize:fontSize+"pt",padding:margin+"mm",textAlign:align.toLowerCase()};
  const sheet=<article className="printable-doc-sheet" style={{...style,width:width+"mm",minHeight:height+"mm"}}>
    {title&&<h2>{title}</h2>}{subtitle&&<p className="printable-doc-subtitle">{subtitle}</p>}
    <div className="printable-doc-body">{body}</div>
  </article>;
  return <Studio title="Printable Document" description="Title aur content likhein, preview dekhein aur print ya PDF save karein.">
    <div className="studio-layout"><div>
      <Box title="Document content">
        <Control label="Title" value={title} onChange={setTitle}/>
        <Control label="Subtitle" value={subtitle} onChange={setSubtitle}/>
        <label className="studio-control"><span>Document text</span><textarea rows="12" value={body} onChange={e=>setBody(e.target.value)} placeholder="Enter your document text…"/></label>
      </Box>
      <Box title="Page settings"><div className="studio-grid">
        <Control label="Paper" options={["A4","Letter"]} value={paper} onChange={setPaper}/>
        <Control label="Font" options={["Arial","Georgia","Times New Roman"]} value={font} onChange={setFont}/>
        <Control label="Font size (pt)" options={["10","11","12","14","16","18"]} value={fontSize} onChange={setFontSize}/>
        <Control label="Alignment" options={["Left","Center","Right"]} value={align} onChange={setAlign}/>
        <Control label="Margin (mm)" options={["10","15","20","25","30"]} value={margin} onChange={setMargin}/>
      </div><button className="studio-primary" disabled={!title.trim()&&!body.trim()} onClick={()=>window.print()}>Print / Save PDF</button></Box>
    </div><Box title="Live preview"><div className="printable-doc-preview">{sheet}</div></Box></div>
    <style>{`@page { size: ${paper}; margin: 0; }`}</style>
    {createPortal(<div id="printable-doc-root">{sheet}</div>,document.body)}
  </Studio>;
}
