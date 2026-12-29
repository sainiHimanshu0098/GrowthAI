import React, { useEffect, useRef, useState } from "react";
import { Download, FileImage, Printer, RotateCcw, Upload } from "lucide-react";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { PDFDocument, rgb } from "pdf-lib";

const modes = {
  photo: { label: "Photo", w: 35, h: 45, target: 50 },
  sign: { label: "Signature", w: 45, h: 20, target: 20 },
  thumb: { label: "Thumb impression", w: 30, h: 30, target: 20 },
};
const fit = (v, min, max) => Math.min(max, Math.max(min, Number(v) || min));
const getImage = (file) =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file),
      image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Image open nahi hui."));
    };
    image.src = url;
  });
const saveBlob = (blob, name) => {
  const url = URL.createObjectURL(blob),
    link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export default function PhotoSignThumbTool() {
  const input = useRef(null),
    preview = useRef(null),
    sourcePreview = useRef(null),
    scan = useRef(null),
    dragStart = useRef(null),
    [fileName, setFileName] = useState(""),
    [mode, setMode] = useState("photo"),
    [unit, setUnit] = useState("mm"),
    [dragRect, setDragRect] = useState(null);
  const [settings, setSettings] = useState(() =>
    Object.fromEntries(
      Object.entries(modes).map(([key, value]) => [
        key,
        {
          ...value,
          x: 50,
          y: 50,
          zoom: 72,
          brightness: 100,
          contrast: 100,
          lasso: [],
        },
      ]),
    ),
  );
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [outputKB, setOutputKB] = useState(null),
    [rotate, setRotate] = useState(0),
    [format, setFormat] = useState("jpg"),
    [withBorder, setWithBorder] = useState(true),
    [cropTool, setCropTool] = useState("box"),
    [lassoPoints, setLassoPoints] = useState([]);
  const cfg = settings[mode],
    selected = modes[mode];
  const change = (key, value) =>
    setSettings((current) => ({
      ...current,
      [mode]: { ...current[mode], [key]: value },
    }));
  const load = async (file) => {
    if (!file) return;
    if (file.size > 100 * 1024 * 1024) {
      setError("File 100 MB se chhoti honi chahiye.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("File browser mein process ho rahi hai…");
    try {
      if (
        file.type === "application/pdf" ||
        file.name.toLowerCase().endsWith(".pdf")
      ) {
        const pdfjs = await import("pdfjs-dist/build/pdf.mjs");
        pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
        const pdf = await pdfjs.getDocument({
            data: new Uint8Array(await file.arrayBuffer()),
          }).promise,
          page = await pdf.getPage(1),
          viewport = page.getViewport({ scale: 2 }),
          canvas = document.createElement("canvas");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await page.render({
          canvas,
          canvasContext: canvas.getContext("2d"),
          viewport,
        }).promise;
        await pdf.destroy();
        const image = new Image();
        image.src = canvas.toDataURL("image/png");
        await image.decode();
        scan.current = image;
      } else {
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
          throw new Error("JPG, PNG, WebP ya PDF file choose karein.");
        scan.current = await getImage(file);
      }
      setFileName(file.name.replace(/\.[^.]+$/, ""));
      setOutputKB(null);
      setMessage(
        "Scan ready. Photo, signature ya thumb mode select karke crop set karein.",
      );
    } catch (cause) {
      setError(cause.message || "File load nahi hui.");
    } finally {
      setBusy(false);
    }
  };
  const drawMode = (key, targetCanvas = preview.current) => {
    const image = scan.current,
      setting = settings[key];
    if (!image || !targetCanvas) return false;
    let source = image,
      sourceWidth = image.width,
      sourceHeight = image.height;
    if (Math.abs(rotate) % 180 === 90) {
      const rotated = document.createElement("canvas");
      rotated.width = image.height;
      rotated.height = image.width;
      const rotateCtx = rotated.getContext("2d");
      rotateCtx.translate(rotated.width / 2, rotated.height / 2);
      rotateCtx.rotate((rotate * Math.PI) / 180);
      rotateCtx.drawImage(image, -image.width / 2, -image.height / 2);
      source = rotated;
      sourceWidth = rotated.width;
      sourceHeight = rotated.height;
    }
    const ratio = setting.w / setting.h,
      dpi = 300,
      w = Math.max(1, Math.round((setting.w / 25.4) * dpi)),
      h = Math.max(1, Math.round((setting.h / 25.4) * dpi));
    targetCanvas.width = w;
    targetCanvas.height = h;
    const ctx = targetCanvas.getContext("2d");
    const cropW =
        (Math.min(sourceWidth, sourceHeight * ratio) * setting.zoom) / 72,
      cropH = cropW / ratio;
    const x = fit(
        (sourceWidth * setting.x) / 100 - cropW / 2,
        0,
        sourceWidth - cropW,
      ),
      y = fit(
        (sourceHeight * setting.y) / 100 - cropH / 2,
        0,
        sourceHeight - cropH,
      );
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    if (setting.lasso?.length > 2) {
      ctx.beginPath();
      setting.lasso.forEach((point, index) => {
        const px = ((point.x - x) / cropW) * w,
          py = ((point.y - y) / cropH) * h;
        if (!index) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.clip();
    }
    ctx.filter = `brightness(${setting.brightness}%) contrast(${setting.contrast}%)`;
    ctx.drawImage(source, x, y, cropW, cropH, 0, 0, w, h);
    ctx.filter = "none";
    return true;
  };
  const drawSource = () => {
    const image = scan.current,
      canvas = sourcePreview.current;
    if (!image || !canvas) return;
    let source = image,
      sw = image.width,
      sh = image.height;
    if (Math.abs(rotate) % 180 === 90) {
      source = document.createElement("canvas");
      source.width = image.height;
      source.height = image.width;
      const ctx = source.getContext("2d");
      ctx.translate(source.width / 2, source.height / 2);
      ctx.rotate((rotate * Math.PI) / 180);
      ctx.drawImage(image, -image.width / 2, -image.height / 2);
      sw = source.width;
      sh = source.height;
    }
    canvas.width = sw;
    canvas.height = sh;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(source, 0, 0);
    const ratio = cfg.w / cfg.h,
      cropW = (Math.min(sw, sh * ratio) * cfg.zoom) / 72,
      cropH = cropW / ratio,
      x = fit((sw * cfg.x) / 100 - cropW / 2, 0, sw - cropW),
      y = fit((sh * cfg.y) / 100 - cropH / 2, 0, sh - cropH);
    ctx.fillStyle = "#0b887c22";
    ctx.strokeStyle = "#058f84";
    ctx.lineWidth = Math.max(sw / 600, 2);
    ctx.fillRect(x, y, cropW, cropH);
    ctx.strokeRect(x, y, cropW, cropH);
    if (cfg.lasso?.length > 2) {
      ctx.beginPath();
      cfg.lasso.forEach((point, index) =>
        index ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y),
      );
      ctx.closePath();
      ctx.strokeStyle = "#e66d36";
      ctx.lineWidth = Math.max(sw / 500, 3);
      ctx.stroke();
    }
  };
  useEffect(() => {
    drawSource();
  }, [mode, settings, rotate, fileName]);
  const scanPoint = (event) => {
    const rect = sourcePreview.current.getBoundingClientRect();
    return {
      x:
        ((event.clientX - rect.left) / rect.width) *
        sourcePreview.current.width,
      y:
        ((event.clientY - rect.top) / rect.height) *
        sourcePreview.current.height,
    };
  };
  const beginCrop = (event) => {
    const p = scanPoint(event);
    if (cropTool === "lasso") {
      setLassoPoints([p]);
      dragStart.current = p;
    } else {
      dragStart.current = p;
      setDragRect({ x: p.x, y: p.y, w: 0, h: 0 });
    }
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const moveCrop = (event) => {
    if (!dragStart.current) return;
    const p = scanPoint(event),
      a = dragStart.current;
    if (cropTool === "lasso")
      setLassoPoints((current) =>
        current.length > 500 ? current : [...current, p],
      );
    else
      setDragRect({
        x: Math.min(a.x, p.x),
        y: Math.min(a.y, p.y),
        w: Math.abs(p.x - a.x),
        h: Math.abs(p.y - a.y),
      });
  };
  const finishCrop = () => {
    if (!dragStart.current) return;
    const image = scan.current,
      sourceW = Math.abs(rotate) % 180 === 90 ? image.height : image.width,
      sourceH = Math.abs(rotate) % 180 === 90 ? image.width : image.height;
    if (cropTool === "lasso" && lassoPoints.length > 2) {
      const xs = lassoPoints.map((p) => p.x),
        ys = lassoPoints.map((p) => p.y),
        x0 = Math.min(...xs),
        x1 = Math.max(...xs),
        y0 = Math.min(...ys),
        y1 = Math.max(...ys),
        ratio = cfg.w / cfg.h,
        boxW = Math.max(x1 - x0, (y1 - y0) * ratio),
        zoom = fit((boxW / Math.min(sourceW, sourceH * ratio)) * 72, 40, 130);
      setSettings((current) => ({
        ...current,
        [mode]: {
          ...current[mode],
          x: fit(((x0 + x1) / 2 / sourceW) * 100, 5, 95),
          y: fit(((y0 + y1) / 2 / sourceH) * 100, 5, 95),
          zoom,
          lasso: lassoPoints,
        },
      }));
    } else if (dragRect && dragRect.w >= 5 && dragRect.h >= 5) {
      const ratio = cfg.w / cfg.h,
        boxW = Math.max(dragRect.w, dragRect.h * ratio),
        zoom = fit((boxW / Math.min(sourceW, sourceH * ratio)) * 72, 40, 130),
        centerX = ((dragRect.x + dragRect.w / 2) / sourceW) * 100,
        centerY = ((dragRect.y + dragRect.h / 2) / sourceH) * 100;
      setSettings((current) => ({
        ...current,
        [mode]: {
          ...current[mode],
          x: fit(centerX, 5, 95),
          y: fit(centerY, 5, 95),
          zoom,
          lasso: [],
        },
      }));
    }
    dragStart.current = null;
    setDragRect(null);
    setLassoPoints([]);
  };
  useEffect(() => {
    if (scan.current && preview.current) {
      drawMode(mode);
      if (preview.current)
        preview.current.toBlob(
          (blob) => setOutputKB(blob ? +(blob.size / 1024).toFixed(1) : null),
          "image/jpeg",
          0.9,
        );
    }
  }, [mode, settings, rotate]);
  const exportOne = () => {
    if (!drawMode(mode)) return;
    preview.current.toBlob(
      (blob) =>
        blob &&
        saveBlob(
          blob,
          `${fileName || mode}-${mode}.${format === "png" ? "png" : "jpg"}`,
        ),
      format === "png" ? "image/png" : "image/jpeg",
      0.95,
    );
  };
  const exportTarget = async () => {
    if (!drawMode(mode)) return;
    setBusy(true);
    setError("");
    try {
      const canvas = preview.current,
        target = selected.target * 1024;
      let lo = 0.05,
        hi = 0.98,
        best = null;
      for (let i = 0; i < 12; i++) {
        const q = (lo + hi) / 2,
          blob = await new Promise((resolve) =>
            canvas.toBlob(resolve, "image/jpeg", q),
          );
        if (!blob) throw new Error("Image export nahi ho paayi.");
        if (blob.size <= target) {
          best = blob;
          lo = q;
        } else hi = q;
      }
      if (!best)
        best = await new Promise((resolve) =>
          canvas.toBlob(resolve, "image/jpeg", 0.05),
        );
      saveBlob(best, `${fileName || mode}-${mode}-${selected.target}kb.jpg`);
      setMessage(
        `Saved ${Math.round(best.size / 1024)} KB. Target ${selected.target} KB; exact size image par depend karta hai.`,
      );
    } catch (cause) {
      setError(cause.message || "Compress nahi hua.");
    } finally {
      setBusy(false);
    }
  };
  const exportSheet = async (printAfter = false) => {
    if (!scan.current) return;
    setBusy(true);
    setError("");
    try {
      const pdf = await PDFDocument.create(),
        page = pdf.addPage([595.28, 841.89]);
      let y = 805;
      for (const key of ["photo", "sign", "thumb"]) {
        const canvas = document.createElement("canvas");
        drawMode(key, canvas);
        const png = new Uint8Array(
            await (
              await new Promise((resolve) =>
                canvas.toBlob(resolve, "image/png"),
              )
            ).arrayBuffer(),
          ),
          embedded = await pdf.embedPng(png),
          w = Math.min(210, embedded.width * 0.75),
          h = (w * embedded.height) / embedded.width;
        y -= h + 44;
        if (y < 20)
          throw new Error("Teenon crop A4 par fit nahi hue. Size kam karein.");
        page.drawImage(embedded, { x: 54, y, width: w, height: h });
        page.drawText(modes[key].label.toUpperCase(), {
          x: 54,
          y: y + h + 8,
          size: 9,
        });
        if (withBorder) {
          page.drawRectangle({
            x: 50,
            y: y - 3,
            width: w + 8,
            height: h + 6,
            borderWidth: 0.6,
            borderColor: rgb(0.3, 0.55, 0.6),
            dashArray: [3, 2],
          });
        }
      }
      const blob = new Blob([await pdf.save()], { type: "application/pdf" });
      if (printAfter) {
        const url = URL.createObjectURL(blob),
          popup = window.open(url, "_blank");
        if (!popup)
          setError(
            "Print preview block ho gaya. Browser pop-ups allow karein.",
          );
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      } else saveBlob(blob, `${fileName || "photo-sign-thumb"}-sheet.pdf`);
      setMessage(
        printAfter ? "Print preview opened." : "A4 print sheet ready.",
      );
    } catch (cause) {
      setError(cause.message || "Print sheet nahi bani.");
    } finally {
      setBusy(false);
    }
  };
  const asUnit = (value) =>
    unit === "cm"
      ? Number((value / 10).toFixed(1))
      : unit === "px"
        ? Math.round((value / 25.4) * 300)
        : value;
  const asMm = (value) =>
    unit === "cm"
      ? Number(value) * 10
      : unit === "px"
        ? (Number(value) / 300) * 25.4
        : Number(value);
  return (
    <section className="owner-panel module-card master-utility-page pst-tool">
      <header className="pst-head">
        <span>
          <FileImage size={22} />
        </span>
        <div>
          <h2>Photo, Signature & Thumb Crop</h2>
          <p>
            Ek scan se alag photo, signature aur thumb crops banayein.
            Processing isi browser mein hoti hai.
          </p>
        </div>
      </header>
      <div className="pst-toolbar">
        <button
          className="ow-btn primary"
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          <Upload size={16} /> Upload image / PDF
        </button>
        <input
          ref={input}
          hidden
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          onChange={(e) => {
            load(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        {scan.current && (
          <>
            <button
              className="ow-btn secondary"
              onClick={() => setRotate((value) => value + 90)}
            >
              <RotateCcw size={15} /> Rotate 90°
            </button>
            <button
              className="ow-btn secondary"
              onClick={() => {
                scan.current = null;
                setFileName("");
                setOutputKB(null);
              }}
            >
              Clear scan
            </button>
          </>
        )}
      </div>
      {scan.current ? (
        <div className="pst-layout">
          <div className="pst-workspace">
            <nav className="pst-modes">
              {Object.entries(modes).map(([key, item]) => (
                <button
                  key={key}
                  className={mode === key ? "active" : ""}
                  onClick={() => {
                    setMode(key);
                    setLassoPoints([]);
                    setDragRect(null);
                  }}
                >
                  {item.label}
                </button>
              ))}
            </nav>
            <div className="pst-toolbar">
              <button
                className={
                  cropTool === "box" ? "ow-btn primary" : "ow-btn secondary"
                }
                onClick={() => setCropTool("box")}
              >
                Free box
              </button>
              <button
                className={
                  cropTool === "lasso" ? "ow-btn primary" : "ow-btn secondary"
                }
                onClick={() => setCropTool("lasso")}
              >
                Lasso cut
              </button>
              <button
                className="ow-btn secondary"
                onClick={() => {
                  change("lasso", []);
                  setLassoPoints([]);
                }}
              >
                Clear lasso
              </button>
            </div>
            <p className="pst-hint">
              Scan par free box drag karein. Lasso mode mein subject ke around
              draw karein; sliders se crop fine-tune karein.
            </p>
            <div className="pst-source">
              <canvas
                ref={sourcePreview}
                onPointerDown={beginCrop}
                onPointerMove={moveCrop}
                onPointerUp={finishCrop}
                onPointerCancel={finishCrop}
              />
              <span>
                {cropTool === "box" ? "Drag a crop box" : "Draw a lasso path"}
              </span>
              {dragRect && sourcePreview.current && (
                <i
                  style={{
                    left: `${(dragRect.x / sourcePreview.current.width) * 100}%`,
                    top: `${(dragRect.y / sourcePreview.current.height) * 100}%`,
                    width: `${(dragRect.w / sourcePreview.current.width) * 100}%`,
                    height: `${(dragRect.h / sourcePreview.current.height) * 100}%`,
                  }}
                />
              )}
            </div>
            <div className="pst-preview">
              <canvas ref={preview} />
              <div>
                <b>Live preview & file size</b>
                <span>
                  {asUnit(cfg.w)} × {asUnit(cfg.h)} {unit} · 300 DPI
                </span>
                <strong>{outputKB == null ? "—" : `${outputKB} KB`}</strong>
                <small>
                  Target {cfg.target} KB · actual size photo ke details se badal
                  sakta hai.
                </small>
              </div>
            </div>
            <div className="pst-controls">
              <div className="pst-field-row">
                <label>
                  Size unit
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                  >
                    <option value="mm">mm</option>
                    <option value="cm">cm</option>
                    <option value="px">px at 300 DPI</option>
                  </select>
                </label>
                <label>
                  Width ({unit})
                  <input
                    type="number"
                    min={unit === "mm" ? 5 : 1}
                    max={unit === "mm" ? 100 : unit === "cm" ? 10 : 1181}
                    value={asUnit(cfg.w)}
                    onChange={(e) =>
                      change("w", fit(asMm(e.target.value), 5, 100))
                    }
                  />
                </label>
                <label>
                  Height ({unit})
                  <input
                    type="number"
                    min={unit === "mm" ? 5 : 1}
                    max={unit === "mm" ? 120 : unit === "cm" ? 12 : 1417}
                    value={asUnit(cfg.h)}
                    onChange={(e) =>
                      change("h", fit(asMm(e.target.value), 5, 120))
                    }
                  />
                </label>
              </div>
              <div className="pst-presets">
                {Object.entries(modes).map(([key, item]) => (
                  <button
                    key={key}
                    className="ow-btn secondary"
                    onClick={() => {
                      setMode(key);
                      setSettings((curr) => ({
                        ...curr,
                        [key]: {
                          ...curr[key],
                          w: item.w,
                          h: item.h,
                          target: item.target,
                        },
                      }));
                    }}
                  >
                    {item.label}: {item.w}×{item.h} mm
                  </button>
                ))}
              </div>
              <div className="pst-sliders">
                <label>
                  Crop left/right <span>{cfg.x}%</span>
                  <input
                    type="range"
                    min="5"
                    max="95"
                    value={cfg.x}
                    onChange={(e) => change("x", Number(e.target.value))}
                  />
                </label>
                <label>
                  Crop up/down <span>{cfg.y}%</span>
                  <input
                    type="range"
                    min="5"
                    max="95"
                    value={cfg.y}
                    onChange={(e) => change("y", Number(e.target.value))}
                  />
                </label>
                <label>
                  Crop zoom <span>{cfg.zoom}%</span>
                  <input
                    type="range"
                    min="40"
                    max="130"
                    value={cfg.zoom}
                    onChange={(e) => change("zoom", Number(e.target.value))}
                  />
                </label>
                <label>
                  Brightness <span>{cfg.brightness}%</span>
                  <input
                    type="range"
                    min="50"
                    max="170"
                    value={cfg.brightness}
                    onChange={(e) =>
                      change("brightness", Number(e.target.value))
                    }
                  />
                </label>
                <label>
                  Contrast <span>{cfg.contrast}%</span>
                  <input
                    type="range"
                    min="50"
                    max="180"
                    value={cfg.contrast}
                    onChange={(e) => change("contrast", Number(e.target.value))}
                  />
                </label>
              </div>
              <div className="pst-field-row">
                <label>
                  Target file size
                  <select
                    value={cfg.target}
                    onChange={(e) => change("target", Number(e.target.value))}
                  >
                    {[10, 20, 30, 50, 100].map((kb) => (
                      <option value={kb} key={kb}>
                        {kb} KB
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Download format
                  <select
                    value={format}
                    onChange={(e) => setFormat(e.target.value)}
                  >
                    <option value="jpg">JPG</option>
                    <option value="png">PNG</option>
                  </select>
                </label>
              </div>
              <div className="master-actions">
                <button
                  className="ow-btn secondary"
                  disabled={busy}
                  onClick={exportOne}
                >
                  <Download size={16} /> Save {mode} {format.toUpperCase()}
                </button>
                <button
                  className="ow-btn primary"
                  disabled={busy}
                  onClick={exportTarget}
                >
                  Compress to target KB
                </button>
                <button
                  className="ow-btn secondary"
                  disabled={busy}
                  onClick={exportSheet}
                >
                  <Download size={16} /> Save A4 PDF
                </button>
                <button
                  className="ow-btn secondary"
                  disabled={busy}
                  onClick={() => exportSheet(true)}
                >
                  <Printer size={16} /> Print sheet
                </button>
              </div>
              <label className="pst-check">
                <input
                  type="checkbox"
                  checked={withBorder}
                  onChange={(e) => setWithBorder(e.target.checked)}
                />{" "}
                Add dashed cutting borders to sheet
              </label>
            </div>
          </div>
        </div>
      ) : (
        <div className="pst-drop" onClick={() => input.current?.click()}>
          <Upload size={32} />
          <b>Scan ya image yahan choose karein</b>
          <span>Image or PDF · max 100 MB · browser-local processing</span>
        </div>
      )}
      {busy && <p role="status">Processing locally…</p>}
      {error && (
        <p className="master-tool-error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="owner-hint">
          {message}
        </p>
      )}
    </section>
  );
}
