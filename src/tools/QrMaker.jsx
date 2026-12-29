import React, { useMemo, useState } from "react";
import QRCode from "qrcode";
import { Studio, Box, Control, FileButton, fileDataUrl, downloadBlob } from "./StudioUI.jsx";
import { save } from "./imageHelpers.js";

const types = {
  "UPI Pay": [["upi","UPI ID / VPA"],["name","Payee name"],["amount","Amount (₹)"],["note","Transaction note"]],
  WhatsApp: [["phone","Phone with country code"],["message","Message"]],
  vCard: [["name","Full name"],["phone","Phone"],["email","Email"],["url","Website"],["address","Address"]],
  Maps: [["query","Place or address"]], "Web URL": [["url","Website URL"]],
  "Wi-Fi": [["ssid","Network name"],["password","Password"],["security","Security"]],
  Email: [["email","Email address"],["subject","Subject"],["message","Message"]],
  Telegram: [["url","Telegram URL"]], YouTube: [["url","YouTube URL"]],
  Facebook: [["url","Facebook URL"]], Call: [["phone","Phone number"]],
  SMS: [["phone","Phone number"],["message","Message"]], Instagram: [["url","Instagram URL"]],
  Event: [["name","Event name"],["start","Start date/time"],["end","End date/time"],["address","Location"]],
  Text: [["text","Text"]],
};
const enc = encodeURIComponent;
const wifiEscape = s => (s || "").replace(/([\\;,":])/g, "\\$1");
const cardEscape = s => (s || "").replace(/\\/g,"\\\\").replace(/\n/g,"\\n").replace(/;/g,"\\;").replace(/,/g,"\\,");
function payload(type, f) {
  switch(type) {
    case "UPI Pay": return f.upi?.trim() ? "upi://pay?pa="+enc(f.upi.trim())+(f.name?"&pn="+enc(f.name):"")+(f.amount?"&am="+enc(f.amount):"")+(f.note?"&tn="+enc(f.note):"")+"&cu=INR" : "";
    case "WhatsApp": return f.phone ? "https://wa.me/"+f.phone.replace(/\D/g,"")+(f.message?"?text="+enc(f.message):"") : "";
    case "vCard": return f.name ? ["BEGIN:VCARD","VERSION:3.0","FN:"+cardEscape(f.name),"N:"+cardEscape(f.name)+";;;;",f.phone?"TEL:"+cardEscape(f.phone):"",f.email?"EMAIL:"+cardEscape(f.email):"",f.url?"URL:"+cardEscape(f.url):"",f.address?"ADR:;;"+cardEscape(f.address)+";;;":"", "END:VCARD"].filter(Boolean).join("\n") : "";
    case "Maps": return f.query ? "https://www.google.com/maps/search/?api=1&query="+enc(f.query) : "";
    case "Wi-Fi": return f.ssid ? "WIFI:T:"+(f.security || "WPA") +";S:"+wifiEscape(f.ssid)+";P:"+wifiEscape(f.password)+";;" : "";
    case "Email": return f.email ? "mailto:"+f.email+"?subject="+enc(f.subject||"")+"&body="+enc(f.message||"") : "";
    case "Call": return f.phone ? "tel:"+f.phone : "";
    case "SMS": return f.phone ? "SMSTO:"+f.phone+":"+(f.message||"") : "";
    case "Event": {
      const date = s => s ? new Date(s).toISOString().replace(/[-:]/g,"").replace(/\.\d{3}/,"") : "";
      if (!f.name || !f.start || !f.end) return "";
      return ["BEGIN:VEVENT","SUMMARY:"+cardEscape(f.name),"DTSTART:"+date(f.start),"DTEND:"+date(f.end),"LOCATION:"+cardEscape(f.address),"END:VEVENT"].join("\n");
    }
    case "Text": return f.text || "";
    default: return f.url?.trim() || "";
  }
}
function svgQr(text, settings, logo) {
  const qr = QRCode.create(text, { errorCorrectionLevel: logo ? "H" : "M" });
  const n = qr.modules.size, size = n + 8, parts = [];
  for (let r=0;r<n;r++) for (let c=0;c<n;c++) {
    if (!qr.modules.get(r,c)) continue;
    const x=c+4,y=r+4;
    if (settings.pattern === "Dots") parts.push(`M${x+.5} ${y+.5}m-.48 0a.48 .48 0 1 0 .96 0a.48 .48 0 1 0 -.96 0`);
    else if (settings.pattern === "Rounded") parts.push(`M${x+.22} ${y}h.56q.22 0 .22 .22v.56q0 .22 -.22 .22h-.56q-.22 0 -.22 -.22v-.56q0 -.22 .22 -.22`);
    else parts.push(`M${x} ${y}h1v1h-1z`);
  }
  const fg = settings.foreground, bg = settings.background;
  const logoSize = size*.18, pos=(size-logoSize)/2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${settings.resolution}" height="${settings.resolution}"><defs><linearGradient id="qrgrad" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${fg}"/><stop offset="1" stop-color="${settings.endColor}"/></linearGradient></defs>${settings.transparent?"":`<rect width="${size}" height="${size}" fill="${bg}"/>`}<path d="${parts.join("")}" fill="${settings.gradient?"url(#qrgrad)":fg}"/>${logo?`<rect x="${pos-.7}" y="${pos-.7}" width="${logoSize+1.4}" height="${logoSize+1.4}" rx=".6" fill="${bg}"/><image href="${logo}" x="${pos}" y="${pos}" width="${logoSize}" height="${logoSize}" preserveAspectRatio="xMidYMid meet"/>`:""}</svg>`;
}
export default function QrMaker() {
  const [type,setType] = useState("UPI Pay"), [fields,setFields] = useState({}), [logo,setLogo] = useState(""), [error,setError] = useState("");
  const [settings,setSettings] = useState({ pattern:"Square", foreground:"#0d9488", background:"#ffffff", endColor:"#2563eb", gradient:false, transparent:false, resolution:"1024" });
  const change = (k,v) => setSettings(s => ({...s,[k]:v}));
  let value = "", svg = "", valid = false, issue = "";
  try {
    value = payload(type,fields); valid = !!value;
    svg = svgQr(value || "Growth AI QR preview", settings, logo);
  } catch { issue = "QR content bahut lamba hai ya date invalid hai."; }
  const exportSvg = () => save(new Blob([svg],{type:"image/svg+xml"}),"qr-code.svg");
  const raster = () => new Promise((resolve,reject) => {
    const url = URL.createObjectURL(new Blob([svg],{type:"image/svg+xml"})), img = new Image();
    img.onload = () => { try { const c=document.createElement("canvas"); c.width=c.height=Number(settings.resolution); c.getContext("2d").drawImage(img,0,0); resolve(c); } catch(e){reject(e);} finally {URL.revokeObjectURL(url);} };
    img.onerror = () => {URL.revokeObjectURL(url); reject(new Error("QR image export failed."));}; img.src=url;
  });
  const png = async copy => {
    try {
      const c = await raster(), blob = await new Promise(r => c.toBlob(r,"image/png"));
      if (!blob) throw new Error("Image export failed.");
      if (copy) { await navigator.clipboard.write([new ClipboardItem({"image/png":blob})]); setError("Image copied."); }
      else save(blob,"qr-code.png");
    } catch(e) { setError(e.message || "Copy unavailable."); }
  };
  const printQr = () => {
    const frame = document.createElement("iframe");
    frame.style.cssText = "position:fixed;width:0;height:0;border:0";
    document.body.appendChild(frame);
    const doc = frame.contentDocument;
    const img = doc.createElement("img");
    img.style.cssText = "width:70mm;height:70mm;display:block;margin:15mm auto";
    const url = URL.createObjectURL(new Blob([svg],{type:"image/svg+xml"}));
    img.onload = () => { frame.contentWindow.focus(); frame.contentWindow.print(); setTimeout(() => { URL.revokeObjectURL(url); frame.remove(); }, 60000); };
    img.onerror = () => { URL.revokeObjectURL(url); frame.remove(); setError("Print preview failed."); };
    doc.body.appendChild(img); img.src = url;
  };
  const uploadLogo = async files => {
    try {
      const file=files[0]; if (!file) return;
      if (!["image/png","image/jpeg","image/webp"].includes(file.type) || file.size>1000000) throw new Error("PNG/JPG/WebP logo 1 MB se chhota select karein.");
      setLogo(await fileDataUrl(file)); setError("");
    } catch(e) {setError(e.message);}
  };
  return <Studio title="Custom QR Code Studio" description="Content choose karein, design customize karein aur static QR download karein.">
    <div className="studio-layout"><div>
      <Box title="1 · Content type"><div className="studio-chips">{Object.keys(types).map(t => <button className={type===t?"active":""} key={t} onClick={() => {setType(t);setFields({});setError("");}}>{t}</button>)}</div>
        {types[type].map(([key,label]) => <Control key={key} label={label} value={fields[key]|| (key==="security"?"WPA":"")} type={key==="start"||key==="end"?"datetime-local":"text"} options={key==="security"?["WPA","WEP","nopass"]:undefined} onChange={v => setFields(f=>({...f,[key]:v}))}/>)}
      </Box>
      <Box title="2 · Design & branding"><div className="studio-chips">{["Square","Dots","Rounded"].map(p=><button key={p} className={settings.pattern===p?"active":""} onClick={()=>change("pattern",p)}>{p}</button>)}</div>
        <div className="studio-actions"><button onClick={()=>setSettings(s=>({...s,foreground:"#111827",background:"#ffffff",gradient:false}))}>Classic B&W</button><button onClick={()=>setSettings(s=>({...s,foreground:"#0d9488",background:"#ffffff",gradient:false}))}>Modern Teal</button></div>
        <label className="studio-check"><input type="checkbox" checked={settings.gradient} onChange={e=>change("gradient",e.target.checked)}/> Gradient</label>
        <div className="studio-grid"><Control label="Foreground" type="color" value={settings.foreground} onChange={v=>change("foreground",v)}/><Control label="Background" type="color" value={settings.background} onChange={v=>change("background",v)}/>{settings.gradient && <Control label="Gradient end" type="color" value={settings.endColor} onChange={v=>change("endColor",v)}/>}
        <Control label="Resolution (px)" options={["512","1024","2048"]} value={settings.resolution} onChange={v=>change("resolution",v)}/></div>
        <label className="studio-check"><input type="checkbox" checked={settings.transparent} onChange={e=>change("transparent",e.target.checked)}/> Transparent background</label>
        <div className="studio-actions"><FileButton accept="image/png,image/jpeg,image/webp" onFiles={uploadLogo}>Upload center logo</FileButton>{logo&&<button onClick={()=>setLogo("")}>Remove logo</button>}</div>
      </Box>
    </div><Box title="Live QR preview"><div className="studio-preview" dangerouslySetInnerHTML={{__html:svg}}/>
      {!valid && <p className="studio-note">Sample preview · Content fill karein.</p>}
      <div className="studio-actions"><button className="studio-primary" disabled={!valid||!svg} onClick={()=>png(false)}>Download PNG</button><button disabled={!valid||!svg} onClick={exportSvg}>Download SVG</button><button disabled={!valid||!svg} onClick={()=>png(true)}>Copy image</button><button disabled={!valid||!svg} onClick={printQr}>Print</button></div>
      <p className="studio-note">Print se pehle QR scan karke test karein. Static QR ka content baad mein edit nahi hota.</p>
      {(error||issue)&&<p role="status" className="studio-note">{error||issue}</p>}
    </Box></div>
  </Studio>;
}
