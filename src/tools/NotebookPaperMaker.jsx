import React, { useEffect, useRef, useState } from "react";
import { Download, FileText, ImagePlus, Printer } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import { printCanvasOnPage } from "../printCanvas";
import { save } from "./imageHelpers.js";
export default function NotebookPaperMaker() {
  const canvasRef = useRef(null);
  const [mode, setMode] = useState("inner"),
    [pattern, setPattern] = useState("4line"),
    [paper, setPaper] = useState("A4"),
    [orientation, setOrientation] = useState("portrait"),
    [previewScale, setPreviewScale] = useState("m"),
    [pages, setPages] = useState(20),
    [lineGap, setLineGap] = useState(10),
    [setGap, setSetGap] = useState(8),
    [leftMargin, setLeftMargin] = useState(32),
    [rightMargin, setRightMargin] = useState(0),
    [topColor, setTopColor] = useState("#ef4444"),
    [innerColor, setInnerColor] = useState("#0d9488"),
    [showDateBox, setShowDateBox] = useState(true),
    [showMargin, setShowMargin] = useState(true),
    [binding, setBinding] = useState(false),
    [includeFront, setIncludeFront] = useState(true),
    [includeBack, setIncludeBack] = useState(true),
    [coverTitle, setCoverTitle] = useState("MY NOTEBOOK"),
    [studentName, setStudentName] = useState(""),
    [className, setClassName] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const patterns = [
    ["4line", "4-Line English", "🔴"],
    ["2line", "2-Line Hindi", "🖊️"],
    ["3line", "3-Line Kinder", "🟢"],
    ["pahada", "Kids Pahada", "🔢"],
    ["math", "Big Math Box", "▣"],
    ["ruled", "Single Ruled", "◢"],
    ["cornell", "Cornell Notes", "▤"],
    ["mathgrid", "Math Grid", "▦"],
    ["dot", "Dot Grid", "▪"],
    ["isometric", "Isometric 3D", "◢"],
    ["music", "Music Staff", "♫"],
    ["calligraphy", "Calligraphy", "✎"],
    ["table", "Custom Table", "▦"],
    ["blank", "Blank White", "◐"],
  ];
  const dimensions = () => {
    const map = { A4: [210, 297], A5: [148, 210], Letter: [216, 279] };
    const [w, h] = map[paper];
    return orientation === "portrait" ? [w, h] : [h, w];
  };
  const draw = (canvas, targetW = 900, sheetMode = mode) => {
    const [mmW, mmH] = dimensions(),
      ratio = targetW / mmW;
    canvas.width = Math.round(targetW);
    canvas.height = Math.round(mmH * ratio);
    const ctx = canvas.getContext("2d"),
      w = canvas.width,
      h = canvas.height,
      scale = ratio;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    if (sheetMode !== "inner") {
      ctx.fillStyle = "#173c64";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#e7c66b";
      ctx.lineWidth = Math.max(3, w * 0.008);
      ctx.strokeRect(w * 0.055, h * 0.04, w * 0.89, h * 0.92);
      ctx.fillStyle = "#fff";
      ctx.textAlign = "center";
      ctx.font = `bold ${w * 0.065}px Georgia`;
      ctx.fillText(
        sheetMode === "front"
          ? (coverTitle || "MY NOTEBOOK").toUpperCase()
          : "BACK COVER",
        w / 2,
        h * 0.37,
        w * 0.8,
      );
      ctx.font = `${w * 0.029}px Arial`;
      ctx.fillText(
        studentName ? "Name: " + studentName : "Name: ______________________",
        w / 2,
        h * 0.56,
      );
      ctx.fillText(
        className ? "Class: " + className : "Class: ______________________",
        w / 2,
        h * 0.62,
      );
      ctx.fillStyle = "#e7c66b";
      ctx.font = `bold ${w * 0.024}px Arial`;
      ctx.fillText("GROWTHAI NOTEBOOK", w / 2, h * 0.88);
      return;
    }
    const margin = 16 * scale,
      gap = lineGap * scale,
      startX = margin,
      startY = 24 * scale,
      endX = w - Math.max(margin, rightMargin * scale),
      endY = h - margin;
    if (showDateBox) {
      const boxW = Math.min(240 * scale, w * 0.34),
        boxH = 46 * scale,
        x = endX - boxW,
        y = startY;
      ctx.strokeStyle = topColor;
      ctx.lineWidth = Math.max(1.2, scale * 0.25);
      ctx.strokeRect(x, y, boxW, boxH);
      ctx.beginPath();
      ctx.moveTo(x, y + boxH / 2);
      ctx.lineTo(x + boxW, y + boxH / 2);
      ctx.stroke();
      ctx.fillStyle = topColor;
      ctx.font = `bold ${10 * scale}px Arial`;
      ctx.fillText("PAGE NO.", x + 8 * scale, y + 15 * scale);
      ctx.fillText("DATE:", x + 8 * scale, y + 38 * scale);
    }
    const leftX = showMargin ? leftMargin * scale : startX;
    if (pattern === "blank") return;
    ctx.lineWidth = Math.max(1, scale * 0.18);
    if (
      pattern === "mathgrid" ||
      pattern === "dot" ||
      pattern === "isometric"
    ) {
      const step = gap * 0.62;
      ctx.fillStyle = innerColor;
      for (let y = startY; y < endY; y += step)
        for (let x = startX; x < endX; x += step) {
          if (pattern === "dot") {
            ctx.beginPath();
            ctx.arc(x, y, Math.max(1, scale * 0.28), 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.strokeStyle = innerColor;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + step, y);
            ctx.moveTo(x, y);
            ctx.lineTo(x, y + step);
            if (pattern === "isometric") {
              ctx.moveTo(x, y);
              ctx.lineTo(x + step / 2, y + step / 2);
            }
            ctx.stroke();
          }
        }
    } else if (pattern === "table") {
      const row = gap * 2.4,
        col = (endX - startX) / 4;
      ctx.strokeStyle = innerColor;
      for (let y = startY; y <= endY; y += row) {
        ctx.beginPath();
        ctx.moveTo(startX, y);
        ctx.lineTo(endX, y);
        ctx.stroke();
      }
      for (let x = startX; x <= endX; x += col) {
        ctx.beginPath();
        ctx.moveTo(x, startY);
        ctx.lineTo(x, endY);
        ctx.stroke();
      }
    } else {
      let index = 0;
      for (
        let y = startY + (showDateBox ? 52 * scale : 0);
        y < endY;
        y += ["4line", "2line", "3line", "pahada", "music"].includes(pattern)
          ? gap + setGap * scale
          : gap
      ) {
        const isGroupLead =
          pattern === "4line" ||
          pattern === "2line" ||
          pattern === "3line" ||
          pattern === "pahada" ||
          pattern === "music";
        if (pattern === "4line") {
          ctx.strokeStyle = topColor;
          ctx.beginPath();
          ctx.moveTo(startX, y);
          ctx.lineTo(endX, y);
          ctx.stroke();
          ctx.strokeStyle = innerColor;
          for (let i = 1; i <= 2; i++) {
            ctx.beginPath();
            ctx.moveTo(startX, y + (gap * i) / 3);
            ctx.lineTo(endX, y + (gap * i) / 3);
            ctx.stroke();
          }
          ctx.strokeStyle = topColor;
          ctx.beginPath();
          ctx.moveTo(startX, y + gap);
          ctx.lineTo(endX, y + gap);
          ctx.stroke();
          y += gap * 0.01;
        } else if (pattern === "2line" || pattern === "3line") {
          ctx.strokeStyle = topColor;
          ctx.beginPath();
          ctx.moveTo(startX, y);
          ctx.lineTo(endX, y);
          ctx.stroke();
          ctx.strokeStyle = innerColor;
          ctx.beginPath();
          ctx.moveTo(startX, y + gap * 0.45);
          ctx.lineTo(endX, y + gap * 0.45);
          ctx.stroke();
          ctx.strokeStyle = topColor;
          ctx.beginPath();
          ctx.moveTo(startX, y + gap);
          ctx.lineTo(endX, y + gap);
          ctx.stroke();
        } else if (pattern === "pahada") {
          ctx.strokeStyle = topColor;
          ctx.beginPath();
          ctx.moveTo(startX, y);
          ctx.lineTo(endX, y);
          ctx.stroke();
          ctx.fillStyle = innerColor;
          ctx.font = `${8 * scale}px Arial`;
          ctx.fillText(
            String(index + 1) + " × ____ = ____",
            startX + 8 * scale,
            y + gap * 0.72,
          );
        } else if (pattern === "cornell") {
          ctx.strokeStyle = innerColor;
          ctx.beginPath();
          ctx.moveTo(startX, y);
          ctx.lineTo(endX, y);
          ctx.stroke();
          if (index === 0) {
            ctx.beginPath();
            ctx.moveTo(startX + (endX - startX) * 0.32, y);
            ctx.lineTo(startX + (endX - startX) * 0.32, endY);
            ctx.stroke();
          }
        } else if (pattern === "music") {
          ctx.strokeStyle = index % 5 === 0 ? topColor : innerColor;
          ctx.beginPath();
          ctx.moveTo(startX, y);
          ctx.lineTo(endX, y);
          ctx.stroke();
        } else {
          ctx.strokeStyle = pattern === "calligraphy" ? "#7587a0" : innerColor;
          ctx.beginPath();
          ctx.moveTo(startX, y);
          ctx.lineTo(endX, y);
          ctx.stroke();
        }
        if (isGroupLead) index++;
      }
    }
    if (showMargin) {
      ctx.strokeStyle = topColor;
      ctx.lineWidth = Math.max(1.5, scale * 0.3);
      ctx.beginPath();
      ctx.moveTo(leftX, 0);
      ctx.lineTo(leftX, h);
      ctx.stroke();
    }
    if (binding) {
      ctx.fillStyle = "#fff";
      for (let y = h * 0.12; y < h * 0.9; y += 34 * scale) {
        ctx.beginPath();
        ctx.arc(10 * scale, y, 4 * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#bac4cf";
        ctx.stroke();
      }
    }
  };
  useEffect(() => {
    if (canvasRef.current) draw(canvasRef.current);
  }, [
    mode,
    pattern,
    paper,
    orientation,
    lineGap,
    setGap,
    leftMargin,
    rightMargin,
    topColor,
    innerColor,
    showDateBox,
    showMargin,
    binding,
    coverTitle,
    studentName,
    className,
  ]);
  const downloadPdf = async (multi) => {
    setBusy(true);
    setError("");
    try {
      const [mmW, mmH] = dimensions(),
        pdf = await PDFDocument.create(),
        total = multi ? pages + Number(includeFront) + Number(includeBack) : 1;
      for (let i = 0; i < total; i++) {
        const pageMode = multi
          ? includeFront && i === 0
            ? "front"
            : includeBack && i === total - 1
              ? "back"
              : "inner"
          : mode;
        const temp = document.createElement("canvas");
        draw(temp, 1240, pageMode);
        const blob = await new Promise((resolve) =>
          temp.toBlob(resolve, "image/jpeg", 0.94),
        );
        if (!blob) throw new Error("Page render nahi hua.");
        const img = await pdf.embedJpg(
            new Uint8Array(await blob.arrayBuffer()),
          ),
          p = pdf.addPage([(mmW * 72) / 25.4, (mmH * 72) / 25.4]);
        p.drawImage(img, {
          x: 0,
          y: 0,
          width: p.getWidth(),
          height: p.getHeight(),
        });
      }
      save(
        new Blob([await pdf.save()], { type: "application/pdf" }),
        `notebook-${multi ? "bundle" : "page"}.pdf`,
      );
    } catch (cause) {
      setError(cause.message || "Notebook PDF generate nahi hua.");
    } finally {
      setBusy(false);
    }
  };
  const print = () => {
    if (
      canvasRef.current &&
      !printCanvasOnPage(canvasRef.current, ...dimensions())
    )
      setError("Print popup blocked hai. Browser pop-ups allow karein.");
  };
  return (
    <div className="notebook-maker">
      <div className="notebook-controls">
        <section className="notebook-card">
          <header>
            <h3>
              <i>1</i> SELECT PREVIEW MODE
            </h3>
            <button
              onClick={() => {
                setMode("inner");
                setPattern("4line");
                setLineGap(10);
                setShowDateBox(true);
                setShowMargin(true);
              }}
            >
              ↶ Reset
            </button>
          </header>
          <div className="notebook-mode-tabs">
            {[
              ["front", "▣", "Front Cover"],
              ["inner", "▤", "Inner Sheet"],
              ["back", "▣", "Back Cover"],
            ].map(([id, icon, label]) => (
              <button
                className={mode === id ? "active" : ""}
                key={id}
                onClick={() => setMode(id)}
              >
                <b>{icon}</b>
                {label}
              </button>
            ))}
          </div>
          {mode !== "inner" && (
            <div className="notebook-fields">
              <label>
                Cover title
                <input
                  value={coverTitle}
                  onChange={(e) => setCoverTitle(e.target.value)}
                />
              </label>
              <label>
                Name
                <input
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                />
              </label>
              <label>
                Class
                <input
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                />
              </label>
            </div>
          )}
        </section>
        <section className="notebook-card">
          <header>
            <h3>
              <i>2</i> INNER PAPER PATTERN
            </h3>
            <span>{patterns.find((p) => p[0] === pattern)?.[1]}</span>
          </header>
          <div className="notebook-patterns">
            {patterns.map(([id, label, icon]) => (
              <button
                key={id}
                className={pattern === id ? "active" : ""}
                onClick={() => {
                  setPattern(id);
                  setMode("inner");
                }}
              >
                <b>{icon}</b>
                {label}
              </button>
            ))}
          </div>
        </section>
        <section className="notebook-card">
          <h3>
            <i>3</i> PAPER SIZE & PAGE COUNT
          </h3>
          <div className="notebook-fields two">
            <label>
              Paper size
              <select value={paper} onChange={(e) => setPaper(e.target.value)}>
                <option>A4</option>
                <option>A5</option>
                <option>Letter</option>
              </select>
            </label>
            <label>
              Orientation
              <select
                value={orientation}
                onChange={(e) => setOrientation(e.target.value)}
              >
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
              </select>
            </label>
          </div>
          <div className="notebook-pages">
            <label>
              Multi-page PDF pages
              <input
                type="number"
                min="1"
                max="200"
                value={pages}
                onChange={(e) =>
                  setPages(
                    Math.max(1, Math.min(200, Number(e.target.value) || 1)),
                  )
                }
              />{" "}
              Pages
            </label>
            <div>
              {[10, 20, 50, 100, 200].map((n) => (
                <button key={n} onClick={() => setPages(n)}>
                  {n}
                </button>
              ))}
            </div>
          </div>
          <div className="notebook-checks">
            <label>
              <input
                type="checkbox"
                checked={includeFront}
                onChange={(e) => setIncludeFront(e.target.checked)}
              />{" "}
              Front cover
            </label>
            <label>
              <input
                type="checkbox"
                checked={includeBack}
                onChange={(e) => setIncludeBack(e.target.checked)}
              />{" "}
              Back cover
            </label>
          </div>
        </section>
        <section className="notebook-card">
          <h3>
            <i>4</i> LINE SPACING, COLORS & BOX DESIGN
          </h3>
          <label>
            Line spacing / grid size · {lineGap} mm
            <input
              type="range"
              min="5"
              max="24"
              value={lineGap}
              onChange={(e) => setLineGap(Number(e.target.value))}
            />
          </label>
          <label>
            Gap between sets · {setGap} mm
            <input
              type="range"
              min="2"
              max="24"
              value={setGap}
              onChange={(e) => setSetGap(Number(e.target.value))}
            />
          </label>
          <div className="notebook-fields two">
            <label>
              Left margin distance · {leftMargin} mm
              <input
                type="range"
                min="0"
                max="60"
                value={leftMargin}
                onChange={(e) => setLeftMargin(Number(e.target.value))}
              />
            </label>
            <label>
              Right margin · {rightMargin} mm
              <input
                type="range"
                min="0"
                max="40"
                value={rightMargin}
                onChange={(e) => setRightMargin(Number(e.target.value))}
              />
            </label>
            <label>
              Top / outer line
              <input
                type="color"
                value={topColor}
                onChange={(e) => setTopColor(e.target.value)}
              />
            </label>
            <label>
              Middle / inner line
              <input
                type="color"
                value={innerColor}
                onChange={(e) => setInnerColor(e.target.value)}
              />
            </label>
          </div>
          <label className="notebook-check">
            <input
              type="checkbox"
              checked={showDateBox}
              onChange={(e) => setShowDateBox(e.target.checked)}
            />{" "}
            Enable date & page number box
          </label>
          <label className="notebook-check">
            <input
              type="checkbox"
              checked={showMargin}
              onChange={(e) => setShowMargin(e.target.checked)}
            />{" "}
            Show left red margin line
          </label>
          <label className="notebook-check">
            <input
              type="checkbox"
              checked={binding}
              onChange={(e) => setBinding(e.target.checked)}
            />{" "}
            Add copy binding & punch holes
          </label>
        </section>
        <section className="notebook-card">
          <h3>
            <i>5</i> DOWNLOAD & PRINT
          </h3>
          <div className="notebook-export">
            <button
              className="ow-btn primary"
              disabled={busy}
              onClick={() => downloadPdf(false)}
            >
              <Download size={16} /> Single Page PDF
            </button>
            <button
              className="ow-btn secondary"
              disabled={busy}
              onClick={() => downloadPdf(true)}
            >
              <FileText size={16} /> Multi-Page Bundle PDF
            </button>
            <button className="ow-btn secondary" onClick={print}>
              <Printer size={16} /> Direct Print
            </button>
            <button
              className="ow-btn secondary"
              onClick={() =>
                canvasRef.current?.toBlob(
                  (blob) => blob && save(blob, "notebook-page.png"),
                )
              }
            >
              <ImagePlus size={16} /> Download PNG
            </button>
          </div>
          {busy && <p>Creating your pages…</p>}
          {error && (
            <p role="alert" className="master-tool-error">
              {error}
            </p>
          )}
        </section>
      </div>
      <div className="notebook-preview">
        <header>
          <b>
            ●{" "}
            {mode === "inner"
              ? "INNER SHEET"
              : mode === "front"
                ? "FRONT COVER"
                : "BACK COVER"}
          </b>
          <div>
            <button
              aria-label="Small preview"
              className={previewScale === "s" ? "active" : ""}
              onClick={() => setPreviewScale("s")}
            >
              S
            </button>
            <button
              aria-label="Medium preview"
              className={previewScale === "m" ? "active" : ""}
              onClick={() => setPreviewScale("m")}
            >
              M
            </button>
            <button
              aria-label="Large preview"
              className={previewScale === "l" ? "active" : ""}
              onClick={() => setPreviewScale("l")}
            >
              L
            </button>
            <button
              aria-label="Refresh preview"
              onClick={() => {
                if (canvasRef.current) draw(canvasRef.current);
              }}
            >
              ⟳
            </button>
            <span>
              {paper} (
              {dimensions()
                .map((value) => value + " mm")
                .join(" × ")}
              )
            </span>
          </div>
        </header>
        <div className={"notebook-sheet-wrap scale-" + previewScale}>
          <canvas ref={canvasRef} />
        </div>
      </div>
    </div>
  );
}
