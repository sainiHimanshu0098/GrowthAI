import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Download, Printer, Upload, Plus, Trash2, RotateCcw, FileText } from "lucide-react";
import { save, loadImage } from "./imageHelpers.js";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import "./resume-maker.css";

const templates = [
  ["Modern ATS", "ats"], ["Fresher / Govt CV", "classic"],
  ["Canva Modern", "sidebar"], ["Classic Executive", "executive"],
  ["Developer Sidebar", "developer"], ["Creative Bold", "creative"],
  ["Two Column Split", "split"], ["Classic Simple", "simple"],
  ["Elegant Line", "elegant"], ["Compact Resume", "compact"],
];
const groups = {
  experience: { title: "Work Experience", fields: [["role","Job title"],["company","Company"],["dates","Dates"],["details","Achievements / responsibilities",true]] },
  education: { title: "Education", fields: [["degree","Degree / qualification"],["school","School / college"],["dates","Dates"],["details","Details",true]] },
  projects: { title: "Key Projects", fields: [["name","Project name"],["link","Link"],["details","Description",true]] },
  skills: { title: "Core Skills", fields: [["details","Skills, separated by commas",true]] },
  certifications: { title: "Certifications & Languages", fields: [["details","Certifications and languages",true]] },
  declaration: { title: "Declaration & Signature", fields: [["details","Declaration",true],["place","Place"],["date","Date"],["signature","Signature name"]] },
};
const personal = [
  ["name","Full name"],["title","Job title"],["email","Email"],["phone","Phone"],
  ["location","City / country"],["website","Portfolio"],["linkedin","LinkedIn"],["github","GitHub"],
  ["father","Father's name"],["dob","Date of birth"],["gender","Gender"],["marital","Marital status"],
  ["nationality","Nationality"],["category","Category / caste"],
];
const blank = () => ({ version: 1, template: "ats", font: "Inter", fontSize: 11, paper: "A4", margin: 18, scale: 100, accent: "#2563eb", showPersonal: false, showPhoto: true, photo: "", photoShape: "circle", photoSize: 80, photoZoom: 100, photoX: 50, photoY: 50, summary: "", ...Object.fromEntries(personal.map(([key]) => [key, ""])), ...Object.fromEntries(Object.keys(groups).map(key => [key, []])) });
const demo = () => ({ ...blank(), name: "Alex Morgan", title: "Frontend Developer", email: "alex@example.com", phone: "+91 98765 43210", location: "Jaipur, India", summary: "Frontend developer experienced in building accessible, responsive web applications.", experience: [{ role: "Frontend Developer", company: "Example Studio", dates: "2023 – Present", details: "Built responsive React interfaces.\nCollaborated with design and product teams." }], education: [{ degree: "B.Tech Computer Science", school: "Example University", dates: "2019 – 2023" }], skills: [{ details: "React, JavaScript, CSS, HTML" }] });
const storageKey = "growthai.resume-maker.v1";
function normalize(data) {
  if (!data || typeof data !== "object" || data.version !== 1) throw new Error("Valid Resume Maker backup select karein.");
  const result = blank();
  for (const key of Object.keys(result)) {
    if (typeof result[key] === "string" && typeof data[key] === "string") result[key] = data[key].slice(0, key === "photo" ? 1500000 : 20000);
    else if (typeof result[key] === "boolean" && typeof data[key] === "boolean") result[key] = data[key];
    else if (typeof result[key] === "number" && Number.isFinite(data[key])) result[key] = data[key];
  }
  for (const [key, group] of Object.entries(groups)) {
    if (Array.isArray(data[key])) result[key] = data[key].slice(0, 50).filter(x => x && typeof x === "object").map(x => Object.fromEntries(group.fields.map(([field]) => [field, typeof x[field] === "string" ? x[field].slice(0, 20000) : ""])));
  }
  if (!templates.some(([,id]) => id === result.template)) result.template = "ats";
  if (!["A4","Letter","Legal"].includes(result.paper)) result.paper = "A4";
  if (!/^#[0-9a-f]{6}$/i.test(result.accent)) result.accent = "#2563eb";
  if (!/^data:image\/(png|jpeg|webp);base64,/.test(result.photo)) result.photo = "";
  result.fontSize = Math.min(16, Math.max(8, result.fontSize));
  result.margin = Math.min(30, Math.max(8, result.margin));
  result.scale = Math.min(120, Math.max(70, result.scale));
  result.photoSize = Math.min(140, Math.max(40, result.photoSize));
  return result;
}
function ResumeSheet({ data }) {
  const contacts = [data.email, data.phone, data.location, data.website, data.linkedin, data.github].filter(Boolean);
  const extra = personal.slice(8).filter(([key]) => data[key]);
  const section = (key) => data[key].some(row => Object.values(row).some(Boolean)) && (
    <section className="rm-section" key={key}>
      <h3>{groups[key].title}</h3>
      {data[key].map((row, i) => <div className="rm-entry" key={i}>
        {groups[key].fields.map(([field,,multiline], j) => row[field] && (multiline
          ? <p key={field}>{row[field]}</p>
          : <span key={field} className={j === 0 ? "rm-entry-title" : "rm-entry-meta"}>{row[field]}</span>))}
      </div>)}
    </section>
  );
  const style = { "--rm-accent": data.accent, "--rm-font": data.font === "Georgia" ? "Georgia, serif" : data.font === "Arial" ? "Arial, sans-serif" : "Inter, Arial, sans-serif", "--rm-size": data.fontSize + "pt", "--rm-margin": data.margin + "mm" };
  const columns = ["sidebar","developer","split"].includes(data.template);
  const summary = data.summary && <section className="rm-section"><h3>Professional Summary</h3><p>{data.summary}</p></section>;
  const personalSection = data.showPersonal && !!extra.length && <section className="rm-section"><h3>Personal Details</h3>{extra.map(([key,label]) => <p key={key}>{label}: {data[key]}</p>)}</section>;
  return <article className={"rm-sheet rm-tpl-" + data.template} style={style}>
    <header className="rm-sheet-header">
      {data.showPhoto && data.photo && <div className="rm-photo" style={{ width: data.photoSize, height: data.photoSize, borderRadius: data.photoShape === "circle" ? "50%" : "4px" }}><img src={data.photo} alt="" style={{ objectPosition: data.photoX + "% " + data.photoY + "%", transform: "scale(" + data.photoZoom / 100 + ")" }} /></div>}
      <div><h2>{data.name || "Your Name"}</h2>{data.title && <div className="rm-job">{data.title}</div>}
      {!!contacts.length && <div className="rm-contacts">{contacts.map((c,i) => <span key={i}>{c}</span>)}</div>}</div>
    </header>
    {columns ? <div className="rm-columns">
      <aside className="rm-column-side">{section("skills")}{section("certifications")}{personalSection}</aside>
      <div>{summary}{["experience","education","projects"].map(section)}{section("declaration")}</div>
    </div> : <div className="rm-sheet-body">
      {summary}
      {["experience","education","projects","skills","certifications"].map(section)}
      {personalSection}
      {section("declaration")}
    </div>}
  </article>;
}
function Field({ label, value, onChange, multiline = false, type = "text", ...props }) {
  return <label className="rm-field"><span>{label}</span>{multiline
    ? <textarea value={value || ""} onChange={e => onChange(e.target.value)} rows={3} {...props} />
    : <input type={type} value={value ?? ""} onChange={e => onChange(type === "number" || type === "range" ? Number(e.target.value) : e.target.value)} {...props} />}</label>;
}
export default function ResumeMaker() {
  const [data, setData] = useState(() => { try { return normalize(JSON.parse(localStorage.getItem(storageKey))); } catch { return blank(); } });
  const [notice, setNotice] = useState("");
  const [importText, setImportText] = useState("");
  const [fit, setFit] = useState(false);
  const sheetRef = useRef(null);
  const previewRef = useRef(null);
  const [previewSize, setPreviewSize] = useState({ scale: 1, height: 1123 });
  const [fitScale, setFitScale] = useState(1);
  const update = (key, value) => setData(d => ({ ...d, [key]: value }));
  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(data)); } catch { setNotice("Browser storage full hai. Backup download karein."); }
  }, [data]);
  const paperWidth = data.paper === "A4" ? 210 : 215.9;
  const paperHeight = data.paper === "A4" ? 297 : data.paper === "Letter" ? 279.4 : 355.6;
  useEffect(() => {
    const element = sheetRef.current;
    if (!element) return;
    const measure = () => setFitScale(Math.min(1, (paperHeight * 96 / 25.4 - 2) / Math.max(1, element.scrollHeight)));
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => observer.disconnect();
  }, [paperHeight, data]);
  useEffect(() => {
    const page = sheetRef.current, viewport = previewRef.current;
    if (!page || !viewport) return;
    const measure = () => {
      const scale = Math.min(1, Math.max(0.1, (viewport.clientWidth - 28) / (paperWidth * 96 / 25.4)));
      setPreviewSize({ scale, height: page.offsetHeight * scale });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    observer.observe(page);
    measure();
    return () => observer.disconnect();
  }, [paperWidth]);
  const changeRow = (group, index, field, value) => setData(d => ({ ...d, [group]: d[group].map((r,i) => i === index ? { ...r, [field]: value } : r) }));
  const addRow = group => setData(d => ({ ...d, [group]: [...d[group], {}] }));
  const removeRow = (group,index) => setData(d => ({ ...d, [group]: d[group].filter((_,i) => i !== index) }));
  const backup = () => save(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }), "resume-backup.json");
  const uploadPhoto = async file => {
    if (!file) return;
    try {
      const image = await loadImage(file);
      const canvas = document.createElement("canvas");
      const factor = Math.min(1, 600 / Math.max(image.width, image.height));
      canvas.width = Math.max(1, Math.round(image.width * factor));
      canvas.height = Math.max(1, Math.round(image.height * factor));
      canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
      update("photo", canvas.toDataURL("image/jpeg", .85));
      setNotice("Photo added.");
    } catch (error) { setNotice(error.message); }
  };
  const importFile = async file => {
    if (!file) return;
    try {
      if (file.name.toLowerCase().endsWith(".json")) {
        const restored = normalize(JSON.parse(await file.text()));
        if (window.confirm("Current resume ko backup se replace karein?")) { setData(restored); setNotice("Backup restored."); }
      } else if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
        const pdfjs = await import("pdfjs-dist/build/pdf.mjs");
        pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
        const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
        try {
          const pages = [];
          for (let i = 1; i <= doc.numPages; i++) {
            const content = await (await doc.getPage(i)).getTextContent();
            pages.push(content.items.map(x => "str" in x ? x.str + (x.hasEOL ? "\n" : " ") : "").join(""));
          }
          const extracted = pages.join("\n\n").trim();
          setImportText(extracted);
          setNotice(extracted ? "PDF text extracted. Neeche se relevant text copy karke fields mein daalein." : "Scanned PDF mein selectable text nahi mila.");
        } finally { await doc.destroy(); }
      } else throw new Error("JSON backup ya text-based PDF select karein.");
    } catch (error) { setNotice(error.message || "Import failed."); }
  };
  const fileInput = (label, accept, handler) => <label className="rm-file">{label}<input type="file" accept={accept} onChange={e => { handler(e.target.files?.[0]); e.target.value = ""; }} /></label>;
  const select = (label,key,values) => <label className="rm-field"><span>{label}</span><select value={data[key]} onChange={e => update(key, typeof data[key] === "number" ? Number(e.target.value) : e.target.value)}>{values.map(v => <option key={v} value={v}>{v}</option>)}</select></label>;
  const print = () => window.print();
  const normalizeText = () => {
    const clean = s => s.split("\n").map(line => line.trim().replace(/\s+/g, " ")).join("\n").replace(/\n{3,}/g, "\n\n").trim();
    setData(d => ({ ...d, summary: clean(d.summary), ...Object.fromEntries(Object.keys(groups).map(key => [key, d[key].map(row => Object.fromEntries(Object.entries(row).map(([k,v]) => [k, clean(v)])))])) }));
    setNotice("Summary aur section text ki spacing clean ho gayi.");
  };
  return <section className="owner-panel rm-app">
    <div className="rm-top"><div><h2>Resume Maker</h2><p>Resume edit karein, design choose karein aur PDF save karein.</p></div>
      <div className="rm-actions"><button onClick={() => { if (window.confirm("Current resume replace karke demo load karein?")) setData(demo()); }}>Demo</button>
        {fileInput("Import", ".json,.pdf", importFile)}
        <button onClick={backup}><Download size={16}/> Backup</button>
        <button onClick={() => { if (window.confirm("Resume reset karein?")) { setData(blank()); setImportText(""); } }}><RotateCcw size={16}/> Reset</button>
        <button className="rm-primary" onClick={print}><Printer size={16}/> Print / Save PDF</button>
      </div></div>
    {notice && <p className="rm-notice" role="status">{notice}</p>}
    {importText && <details open className="rm-box"><summary>Imported PDF text</summary><textarea className="rm-import-text" value={importText} onChange={e => setImportText(e.target.value)} /><button onClick={() => { update("summary", importText); setImportText(""); setNotice("Imported text summary mein add hua. Ab sections edit karein."); }}>Use as summary</button><button onClick={() => setImportText("")}>Dismiss</button></details>}
    <div className="rm-box"><h3>Choose resume template</h3><div className="rm-gallery">{templates.map(([name,id]) => <button key={id} aria-pressed={data.template === id} className={"rm-template " + (data.template === id ? "selected" : "")} onClick={() => update("template",id)}>
      <span className={"rm-mini rm-mini-" + id}><i/><b/><b/><b/><i/><b/><b/><i/><b/><b/></span><span>{name}</span></button>)}</div></div>
    <div className="rm-box"><h3>Page & typography</h3><div className="rm-grid">
      {select("Font","font",["Inter","Arial","Georgia"])}{select("Font size (pt)","fontSize",[8,9,10,11,12,13,14,15,16])}
      {select("Paper size","paper",["A4","Letter","Legal"])}{select("Margin (mm)","margin",[8,10,12,15,18,20,25,30])}
      {select("Print scale (%)","scale",[70,80,90,100,110,120])}
      <Field label="Accent color" type="color" value={data.accent} onChange={v => update("accent",v)}/>
    </div><label className="rm-check"><input type="checkbox" checked={fit} onChange={e => setFit(e.target.checked)}/> Auto-fit to one page (small text may be hard to read)</label></div>
    <div className="rm-workspace"><div className="rm-editor">
      <details open className="rm-box"><summary>Personal Details</summary>
        <div className="rm-grid">{personal.slice(0,8).map(([key,label]) => <Field key={key} label={label} value={data[key]} onChange={v => update(key,v)}/>)}</div>
        <div className="rm-actions">{fileInput("Upload photo","image/png,image/jpeg,image/webp",uploadPhoto)}{data.photo && <button onClick={() => update("photo","")}><Trash2 size={15}/> Remove</button>}</div>
        <label className="rm-check"><input type="checkbox" checked={data.showPhoto} onChange={e => update("showPhoto",e.target.checked)}/> Show photo</label>
        {data.photo && <div className="rm-grid">{select("Photo shape","photoShape",["circle","square"])}
          {[["photoSize","Size (px)",40,140],["photoZoom","Zoom (%)",100,200],["photoX","Position X (%)",0,100],["photoY","Position Y (%)",0,100]].map(([key,label,min,max]) => <Field key={key} label={label} type="range" min={min} max={max} value={data[key]} onChange={v => update(key,v)}/>)}</div>}
        <label className="rm-check"><input type="checkbox" checked={data.showPersonal} onChange={e => update("showPersonal",e.target.checked)}/> Include optional personal details in PDF</label>
        <div className="rm-grid">{personal.slice(8).map(([key,label]) => <Field key={key} label={label} value={data[key]} onChange={v => update(key,v)}/>)}</div>
      </details>
      <details open className="rm-box"><summary>Professional Summary</summary><Field label="Summary" multiline value={data.summary} onChange={v => update("summary",v)}/></details>
      {Object.entries(groups).map(([key,group]) => <details className="rm-box" key={key}><summary>{group.title}</summary>
        {data[key].map((row,i) => <div className="rm-row" key={i}><div className="rm-grid">{group.fields.map(([field,label,multiline]) => <Field key={field} label={label} multiline={multiline} value={row[field]} onChange={v => changeRow(key,i,field,v)}/>)}</div>
          <button onClick={() => removeRow(key,i)}><Trash2 size={15}/> Remove entry</button></div>)}
        <button onClick={() => addRow(key)}><Plus size={16}/> Add entry</button>
      </details>)}
      <div className="rm-box"><h3>Resume tools</h3><button onClick={normalizeText}><FileText size={16}/> Clean text spacing</button><button onClick={() => { update("template","ats"); setNotice("Modern ATS template selected."); }}>ATS-friendly template</button><p>Changes browser mein auto-save hote hain.</p></div>
    </div>
    <div className="rm-preview"><h3>Live preview</h3><div className="rm-preview-scroll" ref={previewRef}><div className="rm-preview-frame" style={{ height: previewSize.height }}><div ref={sheetRef} style={{ width: paperWidth + "mm", minHeight: paperHeight + "mm", transform: "scale(" + previewSize.scale + ")", transformOrigin: "top left" }} className="rm-preview-page"><ResumeSheet data={data}/></div></div></div></div></div>
    <style>{`@page { size: ${data.paper === "A4" ? "A4" : data.paper}; margin: 0; }`}</style>
    {createPortal(<div id="rm-print-root" style={{ width: paperWidth / ((fit ? Math.min(fitScale, 1) : 1) * data.scale / 100) + "mm", zoom: (fit ? Math.min(fitScale, 1) : 1) * data.scale / 100 }}><ResumeSheet data={data}/></div>, document.body)}
  </section>;
}
