import React, { useEffect, useRef, useState } from "react";
import { Download, Printer, Trash2 } from "lucide-react";

import { printCanvasOnPage } from "../printCanvas";
import { save, loadImage } from "./imageHelpers.js";
export default function BlurRedact() {
  const [image, setImage] = useState(null),
    [rects, setRects] = useState([]),
    [history, setHistory] = useState([]),
    [redo, setRedo] = useState([]),
    [start, setStart] = useState(null),
    [mode, setMode] = useState("blackout"),
    [drawing, setDrawing] = useState("rectangle"),
    [blur, setBlur] = useState(25),
    [zoom, setZoom] = useState(100),
    canvas = useRef(null),
    input = useRef(null);
  const modes = [
    ["blackout", "Blackout", "■"],
    ["blur", "Smooth Blur", "●"],
    ["pixel", "Pixelate", "▦"],
    ["qr", "QR Matrix", "▦"],
    ["white", "Whiteout", "□"],
    ["aadhaar", "Aadhaar XXXX", "XXXX"],
    ["redacted", "REDACTED", "♟"],
    ["stripe", "Stripes /////", "▧"],
    ["red", "Red Censor", "■"],
    ["blue", "Blue Mask", "■"],
  ];
  const point = (e) => {
    const r = canvas.current.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * canvas.current.width,
      y: ((e.clientY - r.top) / r.height) * canvas.current.height,
    };
  };
  const applyMask = (ctx, r, base) => {
    const { x, y, w, h } = r;
    if (w < 1 && h < 1) return;
    ctx.save();
    if (r.points?.length > 2) {
      ctx.beginPath();
      ctx.moveTo(r.points[0].x, r.points[0].y);
      r.points.slice(1).forEach((p) => ctx.lineTo(p.x, p.y));
      ctx.closePath();
      ctx.clip();
    } else {
      ctx.beginPath();
      ctx.rect(x, y, Math.max(w, 2), Math.max(h, 2));
      ctx.clip();
    }
    if (r.mode === "blur") {
      const temp = document.createElement("canvas");
      temp.width = Math.max(1, Math.ceil(w));
      temp.height = Math.max(1, Math.ceil(h));
      const t = temp.getContext("2d");
      t.filter = `blur(${Math.max(2, blur)}px)`;
      t.drawImage(base, x, y, w, h, -blur, -blur, w + blur * 2, h + blur * 2);
      ctx.drawImage(temp, x, y, w, h);
      ctx.restore();
      return;
    }
    if (r.mode === "pixel" || r.mode === "qr") {
      const sw = Math.max(2, Math.ceil(w / 12)),
        sh = Math.max(2, Math.ceil(h / 12)),
        tiny = document.createElement("canvas");
      tiny.width = sw;
      tiny.height = sh;
      tiny.getContext("2d").drawImage(base, x, y, w, h, 0, 0, sw, sh);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(tiny, x, y, w, h);
      ctx.imageSmoothingEnabled = true;
      ctx.restore();
      return;
    }
    ctx.fillStyle =
      r.mode === "white"
        ? "#ffffff"
        : r.mode === "red"
          ? "#e11d48"
          : r.mode === "blue"
            ? "#1e3a8a"
            : "#090f22";
    ctx.fillRect(x, y, w, h);
    if (r.mode === "aadhaar" || r.mode === "redacted") {
      ctx.fillStyle = r.mode === "aadhaar" ? "#fff" : "#f43f5e";
      ctx.font = `bold ${Math.max(12, h * 0.42)}px Arial`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        r.mode === "aadhaar" ? "XXXX XXXX" : "REDACTED",
        x + w / 2,
        y + h / 2,
        w * 0.9,
      );
    }
    if (r.mode === "stripe") {
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = Math.max(2, w / 50);
      for (let sx = x - h; sx < x + w; sx += Math.max(10, w / 9)) {
        ctx.beginPath();
        ctx.moveTo(sx, y + h);
        ctx.lineTo(sx + h, y);
        ctx.stroke();
      }
    }
    ctx.restore();
  };
  useEffect(() => {
    if (!image || !canvas.current) return;
    const c = canvas.current,
      ctx = c.getContext("2d");
    c.width = image.width;
    c.height = image.height;
    ctx.drawImage(image, 0, 0);
    rects.forEach((r) => applyMask(ctx, r, image));
    if (start) {
      ctx.strokeStyle = "#08a493";
      ctx.lineWidth = Math.max(2, c.width / 300);
      ctx.setLineDash([8, 6]);
      if (start.points?.length > 1) {
        ctx.beginPath();
        ctx.moveTo(start.points[0].x, start.points[0].y);
        start.points.slice(1).forEach((p) => ctx.lineTo(p.x, p.y));
        ctx.stroke();
      } else ctx.strokeRect(start.x, start.y, start.w, start.h);
      ctx.setLineDash([]);
    }
  }, [image, rects, start, blur]);
  const commit = (next) => {
    setHistory((old) => [...old, rects]);
    setRedo([]);
    setRects(next);
  };
  return (
    <div className="redact-studio">
      <aside className="redact-sidebar">
        <section className="redact-card">
          <h3>☁ DOCUMENT SOURCE</h3>
          <input
            ref={input}
            hidden
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={async (e) => {
              if (e.target.files?.[0]) {
                setImage(await loadImage(e.target.files[0]));
                setRects([]);
                setHistory([]);
                setRedo([]);
              }
              e.target.value = "";
            }}
          />
          <button
            className="redact-drop"
            onClick={() => input.current?.click()}
          >
            <b>↑</b>
            <strong>Click or Drag & Drop Image</strong>
            <span>JPG, PNG, WebP · processing stays on this device</span>
          </button>
        </section>
        <section className="redact-card">
          <header>
            <h3>Censor & Redact Styles</h3>
            <span>{modes.find((m) => m[0] === mode)?.[1]}</span>
          </header>
          <div className="redact-modes">
            {modes.map(([id, label, icon]) => (
              <button
                key={id}
                className={mode === id ? "active" : ""}
                onClick={() => setMode(id)}
              >
                <b>{icon}</b>
                {label}
              </button>
            ))}
          </div>
          <h4>Drawing tool</h4>
          <div className="redact-draw-modes">
            <button
              className={drawing === "rectangle" ? "active" : ""}
              onClick={() => setDrawing("rectangle")}
            >
              □ Rectangle Box
            </button>
            <button
              className={drawing === "freehand" ? "active" : ""}
              onClick={() => setDrawing("freehand")}
            >
              ✎ Freehand Brush
            </button>
          </div>
          <label>
            Blur intensity <b>{blur}px</b>
            <input
              type="range"
              min="5"
              max="60"
              value={blur}
              onChange={(e) => setBlur(Number(e.target.value))}
            />
          </label>
          <div className="redact-history">
            <button
              disabled={!history.length}
              onClick={() => {
                setRedo((old) => [...old, rects]);
                setRects(history.at(-1));
                setHistory((old) => old.slice(0, -1));
              }}
            >
              ↶ Undo
            </button>
            <button
              disabled={!redo.length}
              onClick={() => {
                setHistory((old) => [...old, rects]);
                setRects(redo.at(-1));
                setRedo((old) => old.slice(0, -1));
              }}
            >
              ↻ Redo
            </button>
            <button disabled={!rects.length} onClick={() => commit([])}>
              <Trash2 size={14} /> Clear
            </button>
          </div>
        </section>
        <section className="redact-card redact-export">
          <button
            className="ow-btn primary"
            disabled={!image}
            onClick={() =>
              canvas.current?.toBlob(
                (blob) => blob && save(blob, "edited-redaction.png"),
              )
            }
          >
            <Download size={16} /> Download Edited File
          </button>
          <div>
            <button
              className="ow-btn secondary"
              disabled={!image}
              onClick={() =>
                canvas.current?.toBlob(
                  (blob) => blob && save(blob, "edited-redaction.jpg"),
                  "image/jpeg",
                  0.94,
                )
              }
            >
              Save JPG
            </button>
            <button
              className="ow-btn secondary"
              disabled={!image}
              onClick={() =>
                canvas.current?.toBlob(
                  (blob) => blob && save(blob, "edited-redaction.png"),
                )
              }
            >
              Save PNG
            </button>
          </div>
          <button
            className="ow-btn secondary"
            disabled={!image}
            onClick={() => image && printCanvasOnPage(canvas.current, 210, 297)}
          >
            <Printer size={16} /> Direct Print
          </button>
        </section>
      </aside>
      <main className="redact-preview">
        <header>
          <button
            disabled={zoom <= 50}
            onClick={() => setZoom((value) => value - 10)}
          >
            −
          </button>
          <b>{zoom}%</b>
          <button onClick={() => setZoom((value) => Math.min(180, value + 10))}>
            ＋
          </button>
          <button onClick={() => setZoom(100)}>Fit</button>
          <span>◉ Drag on document to draw mask</span>
        </header>
        <div className="redact-canvas-area">
          {image ? (
            <canvas
              ref={canvas}
              style={{ transform: `scale(${zoom / 100})` }}
              onPointerDown={(e) => {
                const p = point(e);
                e.currentTarget.setPointerCapture(e.pointerId);
                setStart({ ...p, w: 0, h: 0, points: [p] });
              }}
              onPointerMove={(e) => {
                if (!start) return;
                const p = point(e);
                setStart((current) => ({
                  ...current,
                  x: Math.min(current.x, p.x),
                  y: Math.min(current.y, p.y),
                  w: Math.abs(p.x - current.x),
                  h: Math.abs(p.y - current.y),
                  points:
                    drawing === "freehand"
                      ? [...current.points, p]
                      : current.points,
                }));
              }}
              onPointerUp={() => {
                if (start && (start.w > 1 || start.h > 1))
                  commit([
                    ...rects,
                    {
                      ...start,
                      points: drawing === "freehand" ? start.points : undefined,
                      mode,
                    },
                  ]);
                setStart(null);
              }}
            />
          ) : (
            <div className="redact-empty">
              <b>⬡</b>
              <strong>No Document Loaded</strong>
              <span>Select an image on the left panel to begin redacting.</span>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
