import React from "react";
import { save } from "./imageHelpers.js";
import "./studio-tools.css";
export function Studio({ title, description, children }) {
  return <section className="studio-tool"><header className="studio-heading"><h2>{title}</h2><p>{description}</p></header>{children}</section>;
}
export function Box({ title, children }) {
  return <section className="studio-box"><h3>{title}</h3>{children}</section>;
}
export function Control({ label, value, onChange, options, type = "text", ...props }) {
  return <label className="studio-control"><span>{label}</span>{options
    ? <select value={value} onChange={e => onChange(e.target.value)}>{options.map(o => <option key={o} value={o}>{o}</option>)}</select>
    : <input type={type} value={value} onChange={e => onChange(type === "range" || type === "number" ? Number(e.target.value) : e.target.value)} {...props}/>}</label>;
}
export function FileButton({ children, accept, multiple, onFiles }) {
  return <label className="studio-file">{children}<input type="file" accept={accept} multiple={multiple} onChange={e => { onFiles(Array.from(e.target.files || [])); e.target.value = ""; }}/></label>;
}
export const canvasBlob = (canvas, type = "image/png", quality = .92) => new Promise(resolve => canvas.toBlob(resolve, type, quality));
export const downloadBlob = (blob, name) => { if (blob) save(blob, name); };
export const fileDataUrl = file => new Promise((resolve,reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = reject;
  reader.readAsDataURL(file);
});
