import React, { useEffect, useRef, useState } from "react";
import { Download, Printer, Upload } from "lucide-react";
import { printCanvasOnPage } from "../printCanvas";
import { save, loadImage } from "./imageHelpers.js";
import "./studio-tools.css";
function SignaturePad({ onChange }) {
  const pad = useRef(null), drawing = useRef(false);
  const point = e => {
    const rect = pad.current.getBoundingClientRect();
    return [(e.clientX-rect.left)*pad.current.width/rect.width,(e.clientY-rect.top)*pad.current.height/rect.height];
  };
  const start = e => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    const ctx=pad.current.getContext("2d"), [x,y]=point(e);
    ctx.beginPath(); ctx.moveTo(x,y);
  };
  const move = e => {
    if (!drawing.current) return;
    const ctx=pad.current.getContext("2d"), [x,y]=point(e);
    ctx.lineWidth=3; ctx.lineCap="round"; ctx.strokeStyle="#15263d"; ctx.lineTo(x,y); ctx.stroke();
  };
  const end = () => { if (drawing.current) { drawing.current=false; onChange(pad.current.toDataURL("image/png")); } };
  return <div><canvas ref={pad} width="480" height="140" style={{width:"100%",border:"1px solid #cbd8e0",borderRadius:8,touchAction:"none",background:"#fff"}} onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end}/>
    <button type="button" onClick={()=>{pad.current.getContext("2d").clearRect(0,0,480,140);onChange("");}}>Clear signature</button></div>;
}
export default function NameDatePhoto() {
  const [image, setImage] = useState(null),
    [name, setName] = useState(""),
    [date, setDate] = useState(""),
    [prefix, setPrefix] = useState("D.O.P. : "),
    [size, setSize] = useState("35 × 45 mm");
  const [font, setFont] = useState("Arial"),
    [fontSize, setFontSize] = useState(15),
    [stripHeight, setStripHeight] = useState(18),
    [stripColor, setStripColor] = useState("#ffffff"),
    [textColor, setTextColor] = useState("#111827"),
    [bold, setBold] = useState(true),
    [italic, setItalic] = useState(false),
    [underline, setUnderline] = useState(false),
    [caseMode, setCaseMode] = useState("upper"),
    [offset, setOffset] = useState({ x: 0, y: 0 }),
    [zoom, setZoom] = useState(100),
    [format, setFormat] = useState("jpeg");
  const [signature,setSignature] = useState(null), [signatureUrl,setSignatureUrl] = useState("");
  const [signatureMode,setSignatureMode] = useState("Draw"), [signatureScale,setSignatureScale] = useState(70);
  const [textOffset,setTextOffset] = useState({x:0,y:0}), [align,setAlign] = useState("Center");
  const drag = useRef(null);
  useEffect(()=>{
    if (!signatureUrl) { setSignature(null); return; }
    let active=true; const img=new Image();
    img.onload=()=>{if(active)setSignature(img);}; img.src=signatureUrl;
    return()=>{active=false;};
  },[signatureUrl]);
  const canvas = useRef(null),
    input = useRef(null);
  const dimensions = size === "2 × 2 inch" ? [600, 600] : [413, 531];
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const [w, h] = dimensions;
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    ctx.fillStyle = stripColor;
    ctx.fillRect(0, 0, w, h);
    const stripH = Math.max(55, (h * stripHeight) / 100),
      photoH = h - stripH;
    if (image) {
      const scale =
          (Math.max(w / image.width, photoH / image.height) * zoom) / 100,
        dw = image.width * scale,
        dh = image.height * scale;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, photoH);
      ctx.clip();
      ctx.drawImage(
        image,
        (w - dw) / 2 + (offset.x * w) / 413,
        (photoH - dh) / 2 + (offset.y * h) / 531,
        dw,
        dh,
      );
      ctx.restore();
    } else {
      ctx.fillStyle = "#e5f1ed";
      ctx.fillRect(0, 0, w, photoH);
      ctx.fillStyle = "#146c60";
      ctx.beginPath();
      ctx.arc(w / 2, photoH * 0.31, w * 0.095, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(w / 2, photoH * 0.87, w * 0.34, photoH * 0.25, 0, Math.PI, 0);
      ctx.fill();
    }
    ctx.fillStyle = stripColor;
    ctx.fillRect(0, photoH, w, stripH);
    ctx.strokeStyle = "#d5dce3";
    ctx.lineWidth = Math.max(1, w / 413);
    ctx.beginPath();
    ctx.moveTo(0, photoH);
    ctx.lineTo(w, photoH);
    ctx.stroke();
    const displayName =
      caseMode === "upper"
        ? name.toUpperCase()
        : name.replace(/\b\w/g, (letter) => letter.toUpperCase());
    const family =
      font === "Monospace"
        ? "monospace"
        : font === "Serif"
          ? "serif"
          : "Arial, sans-serif";
    ctx.fillStyle = textColor;
    ctx.textAlign = align === "Left" ? "left" : align === "Right" ? "right" : "center";
    ctx.textBaseline = "middle";
    ctx.font = `${italic ? "italic " : ""}${bold ? "bold " : ""}${Math.max(12, (fontSize * w) / 413)}px ${family}`;
    const textX = (align === "Left" ? w*.04 : align === "Right" ? w*.96 : w/2) + textOffset.x*w/413;
    const nameY = photoH + stripH * 0.38 + textOffset.y*h/531,
      dateY = photoH + stripH * 0.73;
    ctx.fillText(displayName || "CANDIDATE NAME", textX, nameY, w * 0.92);
    ctx.font = `${italic ? "italic " : ""}${bold ? "bold " : ""}${Math.max(10, (fontSize * 0.88 * w) / 413)}px ${family}`;
    ctx.fillText(
      (prefix || "") + (date || "DD/MM/YYYY"),
      textX,
      dateY + textOffset.y*h/531,
      w * 0.92,
    );
    if (underline) {
      ctx.strokeStyle = textColor;
      ctx.lineWidth = Math.max(1, w / 413);
      ctx.beginPath();
      ctx.moveTo(w * 0.25, dateY + fontSize * 0.9);
      ctx.lineTo(w * 0.75, dateY + fontSize * 0.9);
      ctx.stroke();
    }
    if (signature) {
      const maxW=w*.42*signatureScale/100, maxH=photoH*.2;
      const ratio=Math.min(maxW/signature.width,maxH/signature.height);
      const sw=signature.width*ratio,sh=signature.height*ratio;
      ctx.drawImage(signature,w-sw-w*.04,photoH-sh-photoH*.03,sw,sh);
    }
  }, [
    image,
    name,
    date,
    prefix,
    size,
    font,
    fontSize,
    stripHeight,
    stripColor,
    textColor,
    bold,
    italic,
    underline,
    caseMode,
    offset,
    zoom,
    signature, signatureScale, textOffset, align,
  ]);
  const formatDate = (day) => {
    const d = new Date();
    d.setDate(d.getDate() - day);
    setDate(
      `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`,
    );
  };
  const download = () =>
    canvas.current?.toBlob(
      (blob) =>
        blob &&
        save(blob, `name-date-photo.${format === "jpeg" ? "jpg" : "png"}`),
      format === "jpeg" ? "image/jpeg" : "image/png",
      0.96,
    );
  const move = (x, y) =>
    setOffset((value) => ({ x: value.x + x, y: value.y + y }));
  return (
    <div className="name-date-editor">
      <header className="name-date-toolbar">
        <button
          className="ow-btn primary"
          onClick={() => input.current?.click()}
        >
          <Upload size={16} /> Upload Photo
        </button>
        <input
          ref={input}
          hidden
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={async (e) => {
            if (e.target.files?.[0])
              setImage(await loadImage(e.target.files[0]));
            e.target.value = "";
          }}
        />
        <div className="name-date-move">
          <button onClick={() => move(0, -8)}>↑</button>
          <button onClick={() => move(0, 8)}>↓</button>
          <button onClick={() => move(-8, 0)}>←</button>
          <button onClick={() => move(8, 0)}>→</button>
          <button
            onClick={() => {
              setOffset({ x: 0, y: 0 });
              setZoom(100);
            }}
          >
            Reset
          </button>
        </div>
        <label className="name-date-zoom">
          Zoom{" "}
          <input
            type="range"
            min="70"
            max="180"
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
          />{" "}
          {zoom}%
        </label>
        <span className="name-date-spacer" />
        <button className="ow-btn secondary" onClick={download}>
          <Download size={16} /> Download {format.toUpperCase()}
        </button>
        <select
          aria-label="Download format"
          value={format}
          onChange={(e) => setFormat(e.target.value)}
        >
          <option value="jpeg">JPG</option>
          <option value="png">PNG</option>
        </select>
      </header>
      <div className="name-date-hint">
        Photo upload karein → Candidate name aur date bharein → 1-click save
        karein <span>Standard exam size: {size}</span>
      </div>
      <div className="name-date-layout">
        <div className="name-date-stage">
          <div className="name-date-photo-frame">
            <canvas ref={canvas} style={{touchAction:"none",cursor:"move"}} onPointerDown={e=>{
              const rect=e.currentTarget.getBoundingClientRect();
              drag.current={x:e.clientX,y:e.clientY,photo:(e.clientY-rect.top)/rect.height<1-stripHeight/100,offset,textOffset};
              e.currentTarget.setPointerCapture(e.pointerId);
            }} onPointerMove={e=>{
              if(!drag.current)return;
              const rect=e.currentTarget.getBoundingClientRect(), d=drag.current;
              const dx=(e.clientX-d.x)*413/rect.width,dy=(e.clientY-d.y)*531/rect.height;
              if(d.photo) setOffset({x:d.offset.x+dx,y:d.offset.y+dy});
              else setTextOffset({x:d.textOffset.x+dx,y:d.textOffset.y+dy});
            }} onPointerUp={()=>{drag.current=null;}} onPointerCancel={()=>{drag.current=null;}} />
          </div>
          <small>
            {size} · {dimensions[0]}×{dimensions[1]} px
          </small>
        </div>
        <aside className="name-date-controls">
          <section>
            <h3>
              <i>1</i> NAME & DATE DETAILS
            </h3>
            <label>
              Candidate name
              <input
                placeholder="CANDIDATE NAME"
                value={name}
                maxLength="45"
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <div className="name-date-pills">
              <button
                className={caseMode === "upper" ? "selected" : ""}
                onClick={() => setCaseMode("upper")}
              >
                ABC UPPERCASE
              </button>
              <button
                className={caseMode === "title" ? "selected" : ""}
                onClick={() => setCaseMode("title")}
              >
                Abc Title Case
              </button>
            </div>
            <label>
              Date / any text
              <input
                placeholder="28/12/2026"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
            <div className="name-date-datebox">
              <label>Pick date<input type="date" onChange={e=>{if(e.target.value)setDate(e.target.value.split("-").reverse().join("/"));}}/></label>
              <label>
                Prefix
                <select
                  value={prefix}
                  onChange={(e) => setPrefix(e.target.value)}
                >
                  <option>D.O.P. : </option>
                  <option>D.O.B. : </option>
                  <option>Date : </option>
                  <option value="">No prefix</option>
                </select>
              </label>
              <div className="name-date-pills">
                <button onClick={() => formatDate(0)}>Today</button>
                <button onClick={() => formatDate(1)}>Yesterday</button>
                <button onClick={() => formatDate(3)}>3 days ago</button>
                <button onClick={() => formatDate(7)}>1 week ago</button>
              </div>
            </div>
            <label>
              Photo size
              <select value={size} onChange={(e) => setSize(e.target.value)}>
                <option>35 × 45 mm</option>
                <option>2 × 2 inch</option>
              </select>
            </label>
          </section>
          <section>
            <h3>
              <i>2</i> TYPOGRAPHY & STYLING
            </h3>
            <label>
              Font type
              <select value={font} onChange={(e) => setFont(e.target.value)}>
                <option>Arial</option>
                <option>Serif</option>
                <option>Monospace</option>
              </select>
            </label>
            <label>
              Font size · {fontSize}px
              <input
                type="range"
                min="10"
                max="34"
                value={fontSize}
                onChange={(e) => setFontSize(Number(e.target.value))}
              />
            </label>
            <div className="name-date-pills">
              {[13, 16, 22, 30].map((n) => (
                <button key={n} onClick={() => setFontSize(n)}>
                  {n}px
                </button>
              ))}
            </div>
            <label>
              Strip height · {stripHeight}%
              <input
                type="range"
                min="12"
                max="32"
                value={stripHeight}
                onChange={(e) => setStripHeight(Number(e.target.value))}
              />
            </label>
            <label>
              Strip color
              <input
                type="color"
                value={stripColor}
                onChange={(e) => setStripColor(e.target.value)}
              />
            </label>
            <div className="name-date-style-row">
              <label>Alignment<select value={align} onChange={e=>setAlign(e.target.value)}><option>Left</option><option>Center</option><option>Right</option></select></label>
              <button
                className={bold ? "selected" : ""}
                onClick={() => setBold((v) => !v)}
              >
                B
              </button>
              <button
                className={italic ? "selected" : ""}
                onClick={() => setItalic((v) => !v)}
              >
                <i>I</i>
              </button>
              <button
                className={underline ? "selected" : ""}
                onClick={() => setUnderline((v) => !v)}
              >
                <u>U</u>
              </button>
              <label>
                Text color{" "}
                <input
                  type="color"
                  value={textColor}
                  onChange={(e) => setTextColor(e.target.value)}
                />
              </label>
            </div>
            <button onClick={()=>setTextOffset({x:0,y:0})}>Reset text position</button>
          </section>
          <section><h3><i>3</i> SIGNATURE (OPTIONAL)</h3>
            <label>Signature input<select value={signatureMode} onChange={e=>setSignatureMode(e.target.value)}><option>Draw</option><option>Upload</option></select></label>
            {signatureMode==="Draw"?<SignaturePad onChange={setSignatureUrl}/>:<label>Signature image<input type="file" accept="image/png,image/jpeg" onChange={async e=>{
              const f=e.target.files?.[0];if(!f)return;
              const reader=new FileReader();reader.onload=()=>setSignatureUrl(String(reader.result));reader.readAsDataURL(f);
            }}/></label>}
            <label>Signature size · {signatureScale}%<input type="range" min="30" max="150" value={signatureScale} onChange={e=>setSignatureScale(Number(e.target.value))}/></label>
            <button onClick={()=>setSignatureUrl("")}>Remove signature</button>
            <p>Photo ya text ko preview par drag karke position set karein. Signature photo ke bottom right mein aata hai.</p>
          </section>
          <div className="name-date-export">
            <button className="ow-btn primary" onClick={download}>
              <Download size={16} /> Save photo
            </button>
            <button
              className="ow-btn secondary"
              onClick={() => {
                if (
                  canvas.current &&
                  !printCanvasOnPage(
                    canvas.current,
                    size === "35 × 45 mm" ? 35 : 50.8,
                    size === "35 × 45 mm" ? 45 : 50.8,
                  )
                )
                  window.print();
              }}
            >
              <Printer size={16} /> Print photo
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
