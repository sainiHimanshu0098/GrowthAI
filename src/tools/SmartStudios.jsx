import React, { useState } from "react";
import PassportPhotoMaker from "../PassportPhotoMaker.jsx";
import PhotoSignThumbTool from "../PhotoSignThumbTool.jsx";
import SmartIdMaker from "./SmartIdMaker.jsx";

export function SmartPhotoStudio() {
  const [tab, setTab] = useState("passport");
  return <div className="smart-studio">
    <h2>Smart Photo Studio</h2>
    <div className="smart-studio-tabs">
      {[["passport", "Passport & print sheet"], ["signature", "Photo, sign & thumb"], ["id", "Smart ID"]].map(([id, label]) =>
        <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>)}
    </div>
    {tab === "passport" ? <PassportPhotoMaker /> : tab === "signature" ? <PhotoSignThumbTool /> : <SmartIdMaker />}
  </div>;
}

export function ExamReadyStudio({ go }) {
  const tools = [
    ["omr-generator", "OMR sheet", "Create answer bubbles and candidate details."],
    ["paper-cover", "Notebook paper", "Create ruled or grid practice sheets."],
    ["custom-pdf", "Printable document", "Prepare a printable document."],
    ["passport", "Candidate photo", "Make passport photos and print sheets."],
  ];
  return <section className="smart-studio"><h2>Exam Ready Mode</h2>
    <p>Open a tool to prepare exam materials.</p>
    <div className="smart-studio-tabs">{tools.map(([id, title, description]) =>
      <button key={id} type="button" onClick={() => go(id === "passport" ? "/owner/master/passport" : "/owner/master/tools/" + id)}>
        <b>{title}</b><small>{description}</small>
      </button>)}</div>
  </section>;
}
