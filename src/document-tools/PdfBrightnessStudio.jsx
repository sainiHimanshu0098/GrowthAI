import React, { useEffect, useRef, useState } from "react";
import { Download } from "lucide-react";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { PDFDocument } from "pdf-lib";
import { printCanvasOnPage } from "../printCanvas";
import { pdfjs, safeName, saveBlob } from "./helpers.js";
export default function PdfBrightnessStudio({ config }) {
  const input = useRef(null),
    canvasRef = useRef(null);
  const [file, setFile] = useState(null),
    [page, setPage] = useState(1),
    [pageCount, setPageCount] = useState(1),
    [brightness, setBrightness] = useState(120),
    [contrast, setContrast] = useState(135),
    [mode, setMode] = useState("color"),
    [whiteBackground, setWhiteBackground] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [zoom, setZoom] = useState(100);
  const load = async (selected) => {
    if (!selected) return;
    setError("");
    setFile(selected);
    setPage(1);
    setBusy(true);
    try {
      if (
        selected.type === "application/pdf" ||
        selected.name.toLowerCase().endsWith(".pdf")
      ) {
        const lib = await pdfjs();
        lib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
        const doc = await lib.getDocument({
          data: new Uint8Array(await selected.arrayBuffer()),
        }).promise;
        setPageCount(doc.numPages);
        await doc.destroy();
      } else setPageCount(1);
    } catch (cause) {
      setFile(null);
      setError(cause.message || "Document load nahi hua.");
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    if (!file || !canvasRef.current) return;
    let cancelled = false;
    (async () => {
      try {
        const canvas = canvasRef.current,
          ctx = canvas.getContext("2d");
        if (
          file.type === "application/pdf" ||
          file.name.toLowerCase().endsWith(".pdf")
        ) {
          const lib = await pdfjs();
          lib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
          const doc = await lib.getDocument({
              data: new Uint8Array(await file.arrayBuffer()),
            }).promise,
            pageDoc = await doc.getPage(page),
            viewport = pageDoc.getViewport({ scale: 1.55 });
          if (cancelled) {
            await doc.destroy();
            return;
          }
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          await pageDoc.render({ canvas, canvasContext: ctx, viewport })
            .promise;
          await doc.destroy();
        } else {
          const url = URL.createObjectURL(file),
            image = new Image();
          await new Promise((resolve, reject) => {
            image.onload = resolve;
            image.onerror = reject;
            image.src = url;
          });
          if (cancelled) {
            URL.revokeObjectURL(url);
            return;
          }
          canvas.width = image.naturalWidth;
          canvas.height = image.naturalHeight;
          ctx.drawImage(image, 0, 0);
          URL.revokeObjectURL(url);
        }
      } catch (cause) {
        if (!cancelled) setError(cause.message || "Preview render nahi hua.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [file, page]);
  const preset = (id) => {
    setMode(id);
    const values = {
      color: [120, 135],
      clean: [132, 160],
      xerox: [88, 155],
      shadow: [140, 125],
      gray: [120, 135],
      original: [100, 100],
    }[id];
    setBrightness(values[0]);
    setContrast(values[1]);
  };
  const filter = `${mode === "gray" ? "grayscale(1) " : ""}brightness(${brightness}%) contrast(${contrast}%)`;
  const renderExportCanvas = async (source, grayscale = mode === "gray") => {
    const output = document.createElement("canvas");
    output.width = source.width;
    output.height = source.height;
    const ctx = output.getContext("2d");
    if (whiteBackground) {
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, output.width, output.height);
    }
    ctx.filter = `${grayscale ? "grayscale(1) " : ""}brightness(${brightness}%) contrast(${contrast}%)`;
    ctx.drawImage(source, 0, 0);
    ctx.filter = "none";
    return output;
  };
  const saveJpg = async () => {
    if (!canvasRef.current) return;
    const output = await renderExportCanvas(canvasRef.current);
    output.toBlob(
      (blob) =>
        blob &&
        saveBlob(blob, safeName(file) + "-brightened-page-" + page + ".jpg"),
      "image/jpeg",
      0.94,
    );
  };
  const savePdf = async () => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const output = await PDFDocument.create();
      if (
        file.type !== "application/pdf" &&
        !file.name.toLowerCase().endsWith(".pdf")
      ) {
        const rendered = await renderExportCanvas(canvasRef.current),
          blob = await new Promise((resolve) =>
            rendered.toBlob(resolve, "image/jpeg", 0.94),
          ),
          image = await output.embedJpg(
            new Uint8Array(await blob.arrayBuffer()),
          );
        const p = output.addPage([image.width * 0.75, image.height * 0.75]);
        p.drawImage(image, {
          x: 0,
          y: 0,
          width: p.getWidth(),
          height: p.getHeight(),
        });
      } else {
        const lib = await pdfjs();
        lib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
        const doc = await lib.getDocument({
          data: new Uint8Array(await file.arrayBuffer()),
        }).promise;
        for (let number = 1; number <= doc.numPages; number++) {
          const pageDoc = await doc.getPage(number),
            viewport = pageDoc.getViewport({ scale: 1.65 }),
            source = document.createElement("canvas");
          source.width = Math.ceil(viewport.width);
          source.height = Math.ceil(viewport.height);
          await pageDoc.render({
            canvas: source,
            canvasContext: source.getContext("2d"),
            viewport,
          }).promise;
          const rendered = await renderExportCanvas(source),
            blob = await new Promise((resolve) =>
              rendered.toBlob(resolve, "image/jpeg", 0.94),
            );
          if (!blob) throw new Error("Page export nahi hui.");
          const image = await output.embedJpg(
              new Uint8Array(await blob.arrayBuffer()),
            ),
            original = pageDoc.getViewport({ scale: 1 }),
            p = output.addPage([original.width * 0.75, original.height * 0.75]);
          p.drawImage(image, {
            x: 0,
            y: 0,
            width: p.getWidth(),
            height: p.getHeight(),
          });
        }
        await doc.destroy();
      }
      saveBlob(
        new Blob([await output.save()], { type: "application/pdf" }),
        safeName(file) + "-brightened.pdf",
      );
    } catch (cause) {
      setError(cause.message || "Brightened PDF export nahi hui.");
    } finally {
      setBusy(false);
    }
  };
  const modes = [
    ["color", "Magic Color", "✦"],
    ["clean", "B&W Clean", "▤"],
    ["xerox", "Xerox Dark", "▣"],
    ["shadow", "Shadow Fix", "☼"],
    ["gray", "Grayscale", "◐"],
    ["original", "Original", "▧"],
  ];
  return (
    <div className="pdf-brightness-studio">
      <aside className="pdf-brightness-sidebar">
        <section className="pbs-card">
          <h3>☁ SELECT DOCUMENT</h3>
          <input
            ref={input}
            hidden
            type="file"
            accept={config.accept}
            onChange={(e) => {
              load(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <button className="pbs-drop" onClick={() => input.current?.click()}>
            <b>＋</b>
            <strong>Click or Drag & Drop PDF / Image</strong>
            <span>Marksheet, Aadhaar, multi-page PDF · Ctrl+V</span>
            {file && <small>{file.name}</small>}
          </button>
        </section>
        <section className="pbs-card">
          <header>
            <h3>✦ SCANNER PRESETS</h3>
            <span>{modes.find((item) => item[0] === mode)?.[1]}</span>
          </header>
          <div className="pbs-presets">
            {modes.map(([id, label, icon]) => (
              <button
                key={id}
                className={mode === id ? "active" : ""}
                onClick={() => preset(id)}
              >
                <b>{icon}</b>
                {label}
              </button>
            ))}
          </div>
        </section>
        <section className="pbs-card">
          <header>
            <h3>☷ MANUAL FINE-TUNING</h3>
            <button onClick={() => preset("original")}>↶ Reset</button>
          </header>
          <label>
            Brightness <b>+{brightness - 100}%</b>
            <input
              type="range"
              min="50"
              max="180"
              value={brightness}
              onChange={(e) => {
                setMode("custom");
                setBrightness(Number(e.target.value));
              }}
            />
          </label>
          <label>
            Contrast <b>+{contrast - 100}%</b>
            <input
              type="range"
              min="50"
              max="180"
              value={contrast}
              onChange={(e) => {
                setMode("custom");
                setContrast(Number(e.target.value));
              }}
            />
          </label>
          <label className="pbs-check">
            <input
              type="checkbox"
              checked={mode === "clean" || mode === "gray"}
              onChange={(e) => setMode(e.target.checked ? "gray" : "color")}
            />{" "}
            Auto Equalize (paper and ink contrast)
          </label>
          <label className="pbs-check">
            <input
              type="checkbox"
              checked={whiteBackground}
              onChange={(e) => setWhiteBackground(e.target.checked)}
            />{" "}
            Pure White Background
          </label>
        </section>
        <section className="pbs-card pbs-exports">
          <button
            className="ow-btn primary"
            disabled={!file || busy}
            onClick={savePdf}
          >
            <Download size={16} /> Download Brightened PDF
          </button>
          <div>
            <button
              className="ow-btn secondary"
              disabled={!file || busy}
              onClick={saveJpg}
            >
              <Download size={16} /> Save HD JPG
            </button>
            <button
              className="ow-btn secondary"
              disabled={!file || busy}
              onClick={() =>
                canvasRef.current &&
                printCanvasOnPage(canvasRef.current, 210, 297)
              }
            >
              ▣ Direct Print
            </button>
          </div>
          {busy && <small>Processing locally…</small>}
          {error && <p role="alert">{error}</p>}
        </section>
      </aside>
      <main className="pbs-preview">
        <header>
          <button
            disabled={zoom <= 50}
            onClick={() => setZoom((value) => value - 10)}
          >
            −
          </button>
          <span>{zoom}%</span>
          <button onClick={() => setZoom((value) => Math.min(180, value + 10))}>
            ＋
          </button>
          <button onClick={() => setZoom(100)}>Fit</button>
          <span className="pbs-preview-spacer" />
          {file?.type === "application/pdf" && (
            <>
              <button
                className={pageCount === 1 ? "active" : ""}
                onClick={() => setPage(1)}
              >
                ▣ Single Page
              </button>
              <button
                onClick={() =>
                  setPage((value) => (value >= pageCount ? 1 : value + 1))
                }
              >
                ▦ Page {page} / {pageCount} · Next
              </button>
            </>
          )}
        </header>
        <div className="pbs-canvas-area">
          {file ? (
            <canvas
              ref={canvasRef}
              style={{ filter, transform: `scale(${zoom / 100})` }}
            />
          ) : (
            <div className="pbs-empty">
              <b>☼</b>
              <strong>No Document Loaded</strong>
              <span>
                Select a PDF or image on the left panel or press Ctrl+V to paste
                from clipboard.
              </span>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
