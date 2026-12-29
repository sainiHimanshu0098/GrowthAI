import React, { useRef, useState } from "react";
import {
  Download,
  FileText,
  ImagePlus,
  Printer,
  Trash2,
  Upload,
} from "lucide-react";
import { PDFDocument } from "pdf-lib";
import { printCanvasOnPage } from "../printCanvas";
import { save, loadImage, pageDimensions } from "./imageHelpers.js";
export default function ImageLayoutTool({ kind }) {
  const [files, setFiles] = useState([]),
    [paper, setPaper] = useState("A4"),
    [columns, setColumns] = useState(kind === "four-photo" ? 2 : 3),
    [copies, setCopies] = useState(kind === "four-photo" ? 4 : 1),
    [border, setBorder] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const canvasRef = useRef(null),
    inputRef = useRef(null);
  const labels = {
    "photo-joiner": "Passport Photo Joiner",
    "four-photo": "4 Photo Paper Layout",
    "photo-sign-thumb": "Photo, Signature & Thumb Crop",
    "image-collection": "Custom Image Collection",
  };
  const multi = kind !== "four-photo";
  const render = async () => {
    if (!canvasRef.current || !files.length) return false;
    setBusy(true);
    setError("");
    try {
      const canvas = canvasRef.current,
        ctx = canvas.getContext("2d"),
        [pageW, pageH] = pageDimensions(paper);
      canvas.width = pageW;
      canvas.height = pageH;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, pageW, pageH);
      if (kind === "photo-sign-thumb") {
        const imgs = await Promise.all(files.slice(0, 3).map(loadImage)),
          rows = 3,
          margin = 65,
          rowHeight = (pageH - margin * 2) / rows;
        imgs.forEach((img, index) => {
          const y = margin + index * rowHeight,
            boxW = index === 0 ? pageW * 0.36 : pageW * 0.27,
            boxH = rowHeight * 0.72,
            x = pageW * 0.52,
            scale = Math.min(boxW / img.width, boxH / img.height);
          ctx.fillStyle = "#f5f7fa";
          ctx.strokeStyle = "#35465d";
          ctx.lineWidth = 3;
          ctx.strokeRect(x, y + 18, boxW, boxH);
          ctx.drawImage(
            img,
            x + (boxW - img.width * scale) / 2,
            y + 18 + (boxH - img.height * scale) / 2,
            img.width * scale,
            img.height * scale,
          );
          ctx.font = "bold 30px Arial";
          ctx.fillStyle = "#1e2d42";
          ctx.fillText(
            ["PHOTO", "SIGNATURE", "THUMB IMPRESSION"][index],
            pageW * 0.12,
            y + rowHeight * 0.55,
          );
        });
      } else {
        let imgs = await Promise.all(files.map(loadImage));
        if (kind === "four-photo")
          imgs = Array.from({ length: 4 }, () => imgs[0]);
        const count = kind === "four-photo" ? copies : imgs.length,
          cols =
            kind === "four-photo" ? 2 : Math.max(1, Math.min(columns, count)),
          rows = Math.ceil(count / cols),
          margin = paper === "A4" ? 70 : 42,
          gap = paper === "A4" ? 30 : 22;
        for (let index = 0; index < count; index++) {
          const img = imgs[index % imgs.length],
            cw = (pageW - 2 * margin - (cols - 1) * gap) / cols,
            ch = (pageH - 2 * margin - (rows - 1) * gap) / rows,
            scale = Math.min((cw - 12) / img.width, (ch - 12) / img.height),
            iw = img.width * scale,
            ih = img.height * scale,
            x = margin + (index % cols) * (cw + gap) + (cw - iw) / 2,
            y = margin + Math.floor(index / cols) * (ch + gap) + (ch - ih) / 2;
          ctx.drawImage(img, x, y, iw, ih);
          if (border) {
            ctx.strokeStyle = "#58677a";
            ctx.lineWidth = 2;
            ctx.strokeRect(x, y, iw, ih);
          }
        }
      }
      return true;
    } catch (cause) {
      setError(cause.message || "Layout create nahi hua.");
      return false;
    } finally {
      setBusy(false);
    }
  };
  const saveImage = async () => {
    if (await render())
      canvasRef.current.toBlob(
        (blob) =>
          blob &&
          save(blob, labels[kind].toLowerCase().replaceAll(" ", "-") + ".png"),
      );
  };
  const savePdf = async () => {
    if (!(await render())) return;
    const png = await new Promise((resolve) =>
      canvasRef.current.toBlob(resolve, "image/png"),
    );
    if (!png) return;
    const doc = await PDFDocument.create(),
      image = await doc.embedPng(new Uint8Array(await png.arrayBuffer())),
      [w, h] = paper === "A4" ? [595.28, 841.89] : [432, 288],
      page = doc.addPage([w, h]);
    page.drawImage(image, { x: 0, y: 0, width: w, height: h });
    save(
      new Blob([await doc.save()], { type: "application/pdf" }),
      "photo-layout.pdf",
    );
  };
  return (
    <section className="owner-panel module-card master-utility-page">
      <div className="master-tool-heading">
        <span>
          <ImagePlus size={22} />
        </span>
        <div>
          <h2>{labels[kind]}</h2>
          <p>Photos ko printable page par arrange karein.</p>
        </div>
      </div>
      <input
        ref={inputRef}
        hidden
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple={multi}
        onChange={(event) => {
          const chosen = Array.from(event.target.files || []);
          setFiles(kind === "four-photo" ? chosen.slice(0, 1) : chosen);
          setError("");
          event.target.value = "";
        }}
      />
      <button
        className="ow-btn primary"
        onClick={() => inputRef.current?.click()}
      >
        <Upload size={16} />{" "}
        {kind === "four-photo" ? "Choose one photo" : "Choose photos"}
      </button>
      {files.length > 0 && (
        <>
          <p>
            {kind === "photo-sign-thumb"
              ? "Select in order: photo, signature, thumb."
              : files.length + " image(s) selected."}
          </p>
          <div className="master-utility-fields">
            <label>
              Paper size
              <select
                value={paper}
                onChange={(event) => setPaper(event.target.value)}
              >
                <option>A4</option>
                <option value="4×6">4 × 6 inch</option>
              </select>
            </label>
            {kind !== "four-photo" && kind !== "photo-sign-thumb" && (
              <label>
                Photos per row
                <input
                  type="number"
                  min="1"
                  max="6"
                  value={columns}
                  onChange={(event) =>
                    setColumns(
                      Math.max(1, Math.min(6, Number(event.target.value) || 1)),
                    )
                  }
                />
              </label>
            )}
            {kind === "four-photo" && (
              <label>
                Photo copies
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={copies}
                  onChange={(event) =>
                    setCopies(
                      Math.max(
                        1,
                        Math.min(20, Number(event.target.value) || 1),
                      ),
                    )
                  }
                />
              </label>
            )}
            <label>
              <input
                type="checkbox"
                checked={border}
                onChange={(event) => setBorder(event.target.checked)}
              />{" "}
              Photo borders
            </label>
          </div>
          <canvas ref={canvasRef} className="master-utility-preview" />
          <div className="master-actions">
            <button
              className="ow-btn secondary"
              disabled={busy}
              onClick={saveImage}
            >
              <Download size={16} /> Save image
            </button>
            <button
              className="ow-btn secondary"
              disabled={busy}
              onClick={savePdf}
            >
              <FileText size={16} /> Save PDF
            </button>
            <button
              className="ow-btn primary"
              disabled={busy}
              onClick={async () => {
                if (
                  (await render()) &&
                  !printCanvasOnPage(
                    canvasRef.current,
                    ...(paper === "A4" ? [210, 297] : [152.4, 101.6]),
                  )
                )
                  setError(
                    "Print popup block hai. Browser pop-ups allow karein.",
                  );
              }}
            >
              <Printer size={16} /> Print sheet
            </button>
            <button
              className="ow-btn secondary"
              onClick={() => {
                setFiles([]);
                setError("");
              }}
            >
              <Trash2 size={16} /> Clear
            </button>
          </div>
        </>
      )}
      {error && (
        <p role="alert" className="master-tool-error">
          {error}
        </p>
      )}
    </section>
  );
}
