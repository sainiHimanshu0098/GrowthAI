import React, { useState } from "react";
import { Download } from "lucide-react";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

import { save } from "./imageHelpers.js";
export default function PdfFormMaker({ kind }) {
  const [title, setTitle] = useState(""),
    [name, setName] = useState(""),
    [className, setClassName] = useState(""),
    [questionCount, setQuestionCount] = useState(20),
    [choices, setChoices] = useState(4),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const titles = {
    "custom-pdf": "Custom PDF Document Generator",
    "omr-generator": "OMR Sheet Generator",
    "paper-cover": "Notebook & Paper Cover Maker",
    "resume-maker": "Resume Maker",
  };
  const make = async () => {
    setBusy(true);
    setError("");
    try {
      const pdf = await PDFDocument.create(),
        page = pdf.addPage([595.28, 841.89]),
        font = await pdf.embedFont(StandardFonts.Helvetica),
        bold = await pdf.embedFont(StandardFonts.HelveticaBold),
        ink = rgb(0.08, 0.2, 0.37);
      if (kind === "omr-generator") {
        page.drawText(title || "OMR ANSWER SHEET", {
          x: 55,
          y: 790,
          size: 24,
          font: bold,
          color: ink,
        });
        page.drawText(
          "Candidate: " +
            (name || "________________") +
            "     Class / ID: " +
            (className || "____________"),
          { x: 55, y: 752, size: 12, font },
        );
        const columns = 2,
          perCol = Math.ceil(questionCount / columns),
          top = 715;
        for (let q = 0; q < questionCount; q++) {
          const col = Math.floor(q / perCol),
            row = q % perCol,
            x = 58 + col * 265,
            y = top - row * 25;
          page.drawText(String(q + 1) + ".", {
            x,
            y: y - 4,
            size: 12,
            font: bold,
          });
          for (let c = 0; c < choices; c++) {
            const bx = x + 32 + c * 43;
            page.drawCircle({
              x: bx + 7,
              y,
              size: 7,
              borderColor: ink,
              borderWidth: 1,
            });
            page.drawText(String.fromCharCode(65 + c), {
              x: bx + 20,
              y: y - 4,
              size: 10,
              font,
            });
          }
        }
        page.drawText("Printable OMR-style sheet · manual checking required", {
          x: 55,
          y: 28,
          size: 9,
          font,
          color: rgb(0.4, 0.4, 0.4),
        });
      } else if (kind === "paper-cover") {
        page.drawRectangle({
          x: 34,
          y: 34,
          width: 527,
          height: 773,
          borderColor: ink,
          borderWidth: 4,
          color: rgb(0.91, 0.95, 1),
        });
        page.drawText(title || "NOTEBOOK", {
          x: 75,
          y: 600,
          size: 36,
          font: bold,
          color: ink,
        });
        page.drawText("Name: " + (name || "______________________"), {
          x: 75,
          y: 500,
          size: 20,
          font,
        });
        page.drawText("Class: " + (className || "______________________"), {
          x: 75,
          y: 460,
          size: 20,
          font,
        });
      } else if (kind === "resume-maker") {
        page.drawText(name || "Your Name", {
          x: 52,
          y: 770,
          size: 28,
          font: bold,
          color: ink,
        });
        page.drawText(className || "Email · Phone · City", {
          x: 52,
          y: 742,
          size: 11,
          font,
        });
        page.drawText("PROFILE", {
          x: 52,
          y: 690,
          size: 14,
          font: bold,
          color: ink,
        });
        page.drawText(title || "Write a short professional summary here.", {
          x: 52,
          y: 665,
          size: 11,
          font,
          maxWidth: 490,
          lineHeight: 17,
        });
        page.drawText("EXPERIENCE", {
          x: 52,
          y: 590,
          size: 14,
          font: bold,
          color: ink,
        });
        page.drawText("Add role, organization, dates and achievements.", {
          x: 52,
          y: 565,
          size: 11,
          font,
        });
        page.drawText("EDUCATION & SKILLS", {
          x: 52,
          y: 510,
          size: 14,
          font: bold,
          color: ink,
        });
        page.drawText("Add education, skills, certifications and languages.", {
          x: 52,
          y: 485,
          size: 11,
          font,
        });
      } else {
        page.drawText(title || "My Document", {
          x: 55,
          y: 775,
          size: 26,
          font: bold,
          color: ink,
        });
        page.drawText("Name: " + (name || "________________"), {
          x: 55,
          y: 730,
          size: 14,
          font,
        });
        page.drawText("Details: " + (className || "________________"), {
          x: 55,
          y: 700,
          size: 14,
          font,
        });
        page.drawText("Generated from the information entered above.", {
          x: 55,
          y: 650,
          size: 12,
          font,
        });
      }
      save(
        new Blob([await pdf.save()], { type: "application/pdf" }),
        (titles[kind] || "document").toLowerCase().replaceAll(" ", "-") +
          ".pdf",
      );
    } catch (cause) {
      setError(cause.message || "PDF generate nahi hua.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="owner-panel module-card master-utility-page">
      <h2>{titles[kind]}</h2>
      {kind === "resume-maker" && (
        <p>
          Simple resume starter template. PDF export ke baad PDF editor mein
          details adjust kar sakte hain.
        </p>
      )}
      <div className="master-utility-fields">
        <label>
          {kind === "omr-generator"
            ? "Sheet title"
            : kind === "resume-maker"
              ? "Professional summary"
              : "Title"}
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength="140"
          />
        </label>
        <label>
          {kind === "omr-generator" ? "Candidate name" : "Name"}
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength="70"
          />
        </label>
        <label>
          {kind === "omr-generator"
            ? "Candidate / class ID"
            : "Class / details"}
          <input
            value={className}
            onChange={(e) => setClassName(e.target.value)}
            maxLength="80"
          />
        </label>
        {kind === "omr-generator" && (
          <>
            <label>
              Question count
              <input
                type="number"
                min="1"
                max="100"
                value={questionCount}
                onChange={(e) =>
                  setQuestionCount(
                    Math.max(1, Math.min(100, Number(e.target.value))),
                  )
                }
              />
            </label>
            <label>
              Choices per question
              <input
                type="number"
                min="2"
                max="6"
                value={choices}
                onChange={(e) =>
                  setChoices(Math.max(2, Math.min(6, Number(e.target.value))))
                }
              />
            </label>
          </>
        )}
      </div>
      <button className="ow-btn primary" disabled={busy} onClick={make}>
        <Download size={16} /> {busy ? "Creating…" : "Create & save PDF"}
      </button>
      {error && (
        <p role="alert" className="master-tool-error">
          {error}
        </p>
      )}
    </section>
  );
}
