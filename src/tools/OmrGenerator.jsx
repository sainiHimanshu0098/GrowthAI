import React, { useEffect, useRef, useState } from "react";
import { Download, ImagePlus, Printer } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import { printCanvasOnPage } from "../printCanvas";
import { save } from "./imageHelpers.js";
export default function OmrGenerator() {
  const canvasRef = useRef(null);
  const [institute, setInstitute] = useState("GrowthAI Exam Center");
  const [exam, setExam] = useState("Practice Test");
  const [date, setDate] = useState("");
  const [marks, setMarks] = useState("100");
  const [duration, setDuration] = useState("2 Hours");
  const [questions, setQuestions] = useState(100);
  const [options, setOptions] = useState(5);
  const [columns, setColumns] = useState(3);
  const [digits, setDigits] = useState(7);
  const [bubble, setBubble] = useState("round");
  const [theme, setTheme] = useState("#172235");
  const [showCandidate, setShowCandidate] = useState(true);
  const [showRoll, setShowRoll] = useState(true);
  const [showSet, setShowSet] = useState(true);
  const [showInstructions, setShowInstructions] = useState(true);
  const [timingMarks, setTimingMarks] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const width = 1700,
      height = 2404,
      scale = width / 850;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, 850, height / scale);
    ctx.strokeStyle = theme;
    ctx.fillStyle = theme;
    ctx.lineWidth = 1;
    const pageH = height / scale;
    if (timingMarks) {
      ctx.fillStyle = theme;
      [
        [12, 12],
        [830, 12],
        [12, pageH - 12],
        [830, pageH - 12],
      ].forEach(([x, y]) => ctx.fillRect(x, y, 8, 8));
    }
    ctx.textAlign = "center";
    ctx.font = "bold 17px Arial";
    ctx.fillText(institute.toUpperCase().slice(0, 62), 425, 34);
    ctx.font = "bold 12px Arial";
    ctx.fillText(exam.slice(0, 84), 425, 51);
    ctx.font = "8px Arial";
    ctx.fillText(
      `DATE: ${date || "DD/MM/YYYY"}     MAX MARKS: ${marks || "—"}     TIME: ${duration || "—"}     QUESTIONS: ${questions}`,
      425,
      67,
    );
    ctx.beginPath();
    ctx.moveTo(26, 76);
    ctx.lineTo(824, 76);
    ctx.stroke();
    let y = 84;
    if (showInstructions) {
      ctx.fillStyle = "#f3f6fa";
      ctx.fillRect(26, y, 798, 39);
      ctx.strokeStyle = "#d2dae5";
      ctx.strokeRect(26, y, 798, 39);
      ctx.fillStyle = theme;
      ctx.textAlign = "left";
      ctx.font = "bold 8px Arial";
      ctx.fillText("IMPORTANT OMR INSTRUCTIONS", 34, y + 13);
      ctx.font = "7px Arial";
      ctx.fillText(
        "• Use a dark blue or black pen to fill bubbles completely.",
        34,
        y + 25,
      );
      ctx.fillText(
        "• Do not use ticks, crosses, or partial marks.",
        34,
        y + 35,
      );
      ctx.fillText("• Fill only one option per question.", 430, y + 25);
      ctx.fillText("• Keep the sheet clean and flat.", 430, y + 35);
      y += 47;
    }
    if (showCandidate || showRoll || showSet) {
      const top = y,
        boxH = showCandidate ? 100 : 76,
        infoW = showCandidate ? (showRoll || showSet ? 590 : 798) : 0;
      if (showCandidate) {
        ctx.strokeStyle = theme;
        ctx.strokeRect(26, top, infoW, boxH);
        ctx.textAlign = "left";
        ctx.font = "bold 9px Arial";
        ctx.fillStyle = theme;
        ctx.fillText("CANDIDATE INFORMATION", 34, top + 14);
        ctx.font = "7px Arial";
        ctx.fillText("CANDIDATE NAME (IN CAPITAL LETTERS):", 34, top + 29);
        ctx.beginPath();
        ctx.moveTo(34, top + 51);
        ctx.lineTo(26 + infoW - 8, top + 51);
        ctx.stroke();
        ctx.fillText("CENTER CODE:", 34, top + 68);
        ctx.beginPath();
        ctx.moveTo(34, top + 86);
        ctx.lineTo(310, top + 86);
        ctx.stroke();
        ctx.fillText("CATEGORY / BATCH:", 326, top + 68);
        ctx.beginPath();
        ctx.moveTo(326, top + 86);
        ctx.lineTo(26 + infoW - 8, top + 86);
        ctx.stroke();
        ctx.textAlign = "center";
        ctx.font = "6px Arial";
        ctx.strokeRect(34, top + 91, 260, 0);
        ctx.fillText("CANDIDATE SIGNATURE", 164, top + 96);
      }
      if (showRoll) {
        const rx = showCandidate ? 26 + infoW + 9 : 26,
          rw = 173;
        ctx.strokeStyle = theme;
        ctx.strokeRect(rx, top, rw, boxH);
        ctx.textAlign = "center";
        ctx.font = "bold 8px Arial";
        ctx.fillText("ROLL NUMBER", rx + rw / 2, top + 12);
        const cellW = (rw - 16) / digits;
        for (let d = 0; d < digits; d++) {
          ctx.strokeRect(rx + 8 + d * cellW, top + 18, cellW - 2, 11);
          for (let n = 0; n < 10; n++) {
            const cx = rx + 8 + d * cellW + cellW / 2 - 1,
              cy = top + 38 + n * 5.7;
            ctx.beginPath();
            ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
            ctx.stroke();
            ctx.font = "4px Arial";
            ctx.fillText(String(n), cx, cy + 1.3);
          }
        }
      }
      if (showSet) {
        const sx = showCandidate
            ? 26 + infoW + 9 + (showRoll ? 173 + 8 : 0)
            : showRoll
              ? 26 + 181
              : 26,
          sw = 34;
        ctx.strokeStyle = theme;
        ctx.strokeRect(sx, top, sw, boxH);
        ctx.textAlign = "center";
        ctx.font = "bold 7px Arial";
        ctx.fillText("SET", sx + sw / 2, top + 12);
        ["A", "B", "C", "D"].forEach((letter, index) => {
          const cy = top + 29 + index * 15;
          ctx.beginPath();
          ctx.arc(sx + sw / 2, cy, 5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.font = "6px Arial";
          ctx.fillText(letter, sx + sw / 2, cy + 2);
        });
      }
      y += boxH + 8;
    }
    const bottom = pageH - 27,
      gridTop = y,
      gridHeight = Math.max(100, bottom - gridTop),
      perColumn = Math.ceil(questions / columns),
      colGap = 8,
      margin = 26,
      colWidth = (850 - margin * 2 - colGap * (columns - 1)) / columns;
    const rowHeight = Math.max(9.4, Math.min(34, gridHeight / perColumn));
    const letters = ["A", "B", "C", "D", "E", "F"].slice(0, options);
    for (let col = 0; col < columns; col++) {
      const x = margin + col * (colWidth + colGap),
        count = Math.min(perColumn, Math.max(0, questions - col * perColumn));
      ctx.fillStyle = theme;
      ctx.fillRect(x, gridTop, colWidth, 18);
      ctx.fillStyle = "#fff";
      ctx.textAlign = "left";
      ctx.font = "bold 8px Arial";
      ctx.fillText("Q.NO", x + 5, gridTop + 13);
      const startX = x + 49,
        step = (colWidth - 56) / Math.max(1, options - 1);
      letters.forEach((letter, index) =>
        ctx.fillText(letter, startX + index * step - 3, gridTop + 12),
      );
      for (let row = 0; row < count; row++) {
        const q = col * perColumn + row + 1,
          cy = gridTop + 18 + row * rowHeight + rowHeight / 2;
        ctx.fillStyle = row % 2 ? "#f5f7fa" : "#fff";
        ctx.fillRect(x, gridTop + 18 + row * rowHeight, colWidth, rowHeight);
        ctx.fillStyle = theme;
        ctx.textAlign = "left";
        ctx.font = `bold ${Math.max(6, Math.min(9, rowHeight * 0.4))}px Arial`;
        ctx.fillText(String(q).padStart(3, "0"), x + 5, cy + 3);
        letters.forEach((letter, index) => {
          const cx = startX + index * step - 3,
            radius = Math.min(6.2, rowHeight * 0.3);
          ctx.beginPath();
          if (bubble === "square")
            ctx.rect(cx - radius, cy - radius, radius * 2, radius * 2);
          else ctx.arc(cx, cy, radius, 0, Math.PI * 2);
          ctx.strokeStyle = theme;
          ctx.lineWidth = 0.8;
          ctx.stroke();
          ctx.font = `bold ${Math.max(5, Math.min(7, rowHeight * 0.34))}px Arial`;
          ctx.textAlign = "center";
          ctx.fillStyle = theme;
          ctx.fillText(letter, cx, cy + 2.2);
        });
        ctx.strokeStyle = "#e3e7ed";
        ctx.beginPath();
        ctx.moveTo(x, gridTop + 18 + (row + 1) * rowHeight);
        ctx.lineTo(x + colWidth, gridTop + 18 + (row + 1) * rowHeight);
        ctx.stroke();
      }
      ctx.strokeStyle = theme;
      ctx.strokeRect(x, gridTop, colWidth, 18 + count * rowHeight);
    }
    ctx.fillStyle = "#566579";
    ctx.textAlign = "left";
    ctx.font = "6px Arial";
    ctx.fillText("GrowthAI · Printable OMR Sheet", 30, pageH - 14);
    ctx.textAlign = "right";
    ctx.fillText(
      `A4 · ${questions} questions · ${columns} columns`,
      820,
      pageH - 14,
    );
  }, [
    institute,
    exam,
    date,
    marks,
    duration,
    questions,
    options,
    columns,
    digits,
    bubble,
    theme,
    showCandidate,
    showRoll,
    showSet,
    showInstructions,
    timingMarks,
  ]);

  const exportPdf = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setError("");
    try {
      const png = await new Promise((resolve) =>
        canvas.toBlob(resolve, "image/png"),
      );
      if (!png) throw new Error("PDF export nahi ho paya.");
      const pdf = await PDFDocument.create();
      const page = pdf.addPage([595.28, 841.89]);
      const image = await pdf.embedPng(new Uint8Array(await png.arrayBuffer()));
      page.drawImage(image, { x: 0, y: 0, width: 595.28, height: 841.89 });
      save(
        new Blob([await pdf.save()], { type: "application/pdf" }),
        "growthai-omr-sheet.pdf",
      );
    } catch (cause) {
      setError(cause.message || "PDF export nahi ho paya.");
    }
  };
  const quickCount = (count) => setQuestions(count);
  return (
    <div className="omr-builder">
      <header className="omr-builder-heading">
        <div>
          <span className="owner-eyebrow">MASTER MODULE · EXAM TOOLS</span>
          <h2>Printable A4 OMR Sheet</h2>
          <p>Configure exam details and see the answer sheet update live.</p>
        </div>
        <button
          className="ow-btn primary"
          type="button"
          onClick={() => printCanvasOnPage(canvasRef.current, 210, 297, 1)}
        >
          <Printer size={15} /> Quick Print A4
        </button>
      </header>
      <div className="omr-builder-layout">
        <div className="omr-builder-controls">
          <section className="owner-panel module-card omr-control-card">
            <h3>
              <i>1</i> Exam Header Details
            </h3>
            <label>
              Institute / portal name
              <input
                value={institute}
                onChange={(e) => setInstitute(e.target.value)}
                maxLength={62}
              />
            </label>
            <label>
              Exam / test name
              <input
                value={exam}
                onChange={(e) => setExam(e.target.value)}
                maxLength={84}
              />
            </label>
            <div className="omr-fields-three">
              <label>
                Date
                <input
                  placeholder="DD/MM/YYYY"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </label>
              <label>
                Max marks
                <input
                  value={marks}
                  onChange={(e) => setMarks(e.target.value)}
                />
              </label>
              <label>
                Time
                <input
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                />
              </label>
            </div>
          </section>
          <section className="owner-panel module-card omr-control-card">
            <h3>
              <i>2</i> Candidate Info & Roll No.
            </h3>
            <label className="omr-check">
              <input
                type="checkbox"
                checked={showCandidate}
                onChange={(e) => setShowCandidate(e.target.checked)}
              />{" "}
              Show candidate details box
            </label>
            <label className="omr-check">
              <input
                type="checkbox"
                checked={showRoll}
                onChange={(e) => setShowRoll(e.target.checked)}
              />{" "}
              Show roll number bubble matrix
            </label>
            <label className="omr-select-row">
              Roll number digits
              <select
                value={digits}
                onChange={(e) => setDigits(Number(e.target.value))}
              >
                <option value="5">5 digits</option>
                <option value="6">6 digits</option>
                <option value="7">7 digits (standard)</option>
                <option value="8">8 digits</option>
                <option value="10">10 digits</option>
              </select>
            </label>
            <label className="omr-check">
              <input
                type="checkbox"
                checked={showSet}
                onChange={(e) => setShowSet(e.target.checked)}
              />{" "}
              Show question booklet set bubbles
            </label>
            <label className="omr-check">
              <input
                type="checkbox"
                checked={showInstructions}
                onChange={(e) => setShowInstructions(e.target.checked)}
              />{" "}
              Show OMR instructions box
            </label>
          </section>
          <section className="owner-panel module-card omr-control-card">
            <h3>
              <i>3</i> Questions & Options Grid
            </h3>
            <label>Total questions</label>
            <div className="omr-count-buttons">
              {[50, 100, 150, 200].map((count) => (
                <button
                  className={questions === count ? "selected" : ""}
                  key={count}
                  onClick={() => quickCount(count)}
                >
                  {count} Q
                </button>
              ))}
            </div>
            <input
              aria-label="Custom question count"
              type="number"
              min="1"
              max="200"
              value={questions}
              onChange={(e) =>
                setQuestions(
                  Math.max(1, Math.min(200, Number(e.target.value) || 1)),
                )
              }
            />
            <label>
              Options per question
              <select
                value={options}
                onChange={(e) => setOptions(Number(e.target.value))}
              >
                <option value="4">4 options (A–D)</option>
                <option value="5">5 options (A–E)</option>
                <option value="6">6 options (A–F)</option>
              </select>
            </label>
            <div className="omr-fields-two">
              <label>
                Column layout
                <select
                  value={columns}
                  onChange={(e) => setColumns(Number(e.target.value))}
                >
                  <option value="2">2 columns</option>
                  <option value="3">3 columns</option>
                </select>
              </label>
              <label>
                Bubble shape
                <select
                  value={bubble}
                  onChange={(e) => setBubble(e.target.value)}
                >
                  <option value="round">Round circles</option>
                  <option value="square">Square boxes</option>
                </select>
              </label>
              <label>
                OMR color theme
                <select
                  value={theme}
                  onChange={(e) => setTheme(e.target.value)}
                >
                  <option value="#172235">Classic black / slate</option>
                  <option value="#123b72">Exam blue</option>
                  <option value="#111111">Black</option>
                </select>
              </label>
              <label>
                Scanner timing marks
                <select
                  value={timingMarks ? "show" : "hide"}
                  onChange={(e) => setTimingMarks(e.target.value === "show")}
                >
                  <option value="show">Show 4-corner timing marks</option>
                  <option value="hide">Hide timing marks</option>
                </select>
              </label>
            </div>
          </section>
          <section className="owner-panel module-card omr-control-card">
            <h3>Download & Print</h3>
            <div className="omr-export-actions">
              <button className="ow-btn primary" onClick={exportPdf}>
                <Download size={15} /> Download PDF
              </button>
              <button
                className="ow-btn secondary"
                onClick={() =>
                  printCanvasOnPage(canvasRef.current, 210, 297, 1)
                }
              >
                <Printer size={15} /> Direct Print A4
              </button>
              <button
                className="ow-btn secondary"
                onClick={() =>
                  canvasRef.current?.toBlob(
                    (blob) => blob && save(blob, "growthai-omr-sheet.png"),
                    "image/png",
                  )
                }
              >
                <ImagePlus size={15} /> Download PNG
              </button>
            </div>
            {error && (
              <p role="alert" className="master-tool-error">
                {error}
              </p>
            )}
          </section>
        </div>
        <section className="omr-live-preview">
          <div className="omr-preview-heading">
            <span>
              <i /> A4 OMR LIVE PREVIEW
            </span>
            <small>210 × 297 mm</small>
          </div>
          <canvas
            ref={canvasRef}
            aria-label="Live preview of the OMR answer sheet"
          />
        </section>
      </div>
    </div>
  );
}
