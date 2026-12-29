import React, { useEffect, useMemo, useRef, useState } from "react";
import { Download, ImagePlus, Printer, ScanFace } from "lucide-react";
import { PDFDocument } from "pdf-lib";

const sizes = {
  "35 × 45 mm": [35, 45],
  "2 × 2 inch": [50.8, 50.8],
  "50 × 70 mm": [50, 70],
  Custom: [35, 45],
};
const papers = {
  "4 × 6 inch": [152.4, 101.6],
  "3 / A4 strip": [210, 99],
  A4: [210, 297],
  "5 × 7 inch": [177.8, 127],
  Custom: [152.4, 101.6],
};
const backgrounds = {
  White: "#ffffff",
  Light: "#e9eef2",
  "Sky blue": "#b9dcf5",
  "Royal blue": "#2e5b9a",
  Gray: "#d1d5db",
  Custom: "#ffffff",
};
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export default function PassportPhotoMaker() {
  const inputRef = useRef(null),
    sourceUrl = useRef(""),
    sequence = useRef(0),
    photoCanvas = useRef(null),
    sheetCanvas = useRef(null),
    cutoutRef = useRef(null);
  const [image, setImage] = useState(null),
    [fileName, setFileName] = useState(""),
    [sizeName, setSizeName] = useState("35 × 45 mm");
  const [customWidth, setCustomWidth] = useState(35),
    [customHeight, setCustomHeight] = useState(45);
  const [copies, setCopies] = useState(8),
    [paper, setPaper] = useState("4 × 6 inch"),
    [customPaperW, setCustomPaperW] = useState(152.4),
    [customPaperH, setCustomPaperH] = useState(101.6),
    [cutLines, setCutLines] = useState(true),
    [cutStyle, setCutStyle] = useState("dashed");
  const [dpi, setDpi] = useState(300),
    [brightness, setBrightness] = useState(100),
    [contrast, setContrast] = useState(100),
    [photoFormat, setPhotoFormat] = useState("png"),
    [stampName, setStampName] = useState(""),
    [stampDate, setStampDate] = useState("");
  const [background, setBackground] = useState("White"),
    [customColor, setCustomColor] = useState("#ffffff");
  const [frame, setFrame] = useState({
    centerX: 50,
    centerY: 43,
    faceHeight: 24,
  });
  const [face, setFace] = useState(null),
    [busy, setBusy] = useState(false);
  const [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const dimensions = useMemo(
    () =>
      sizeName === "Custom"
        ? [Number(customWidth), Number(customHeight)]
        : sizes[sizeName],
    [sizeName, customWidth, customHeight],
  );
  const ratio = dimensions[0] / dimensions[1];

  useEffect(
    () => () => {
      sequence.current++;
      if (sourceUrl.current) URL.revokeObjectURL(sourceUrl.current);
    },
    [],
  );

  const loadFile = async (file) => {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("JPG, PNG ya WebP photo choose karein.");
      return;
    }
    const current = ++sequence.current;
    setBusy(true);
    setError("");
    setMessage("Photo load ho rahi hai…");
    const url = URL.createObjectURL(file),
      next = new Image();
    next.onload = async () => {
      if (current !== sequence.current) {
        URL.revokeObjectURL(url);
        return;
      }
      if (next.width * next.height > 16000000) {
        URL.revokeObjectURL(url);
        setBusy(false);
        setError("16 megapixel tak ki photo choose karein.");
        return;
      }
      if (sourceUrl.current) URL.revokeObjectURL(sourceUrl.current);
      sourceUrl.current = url;
      setFileName(file.name);
      cutoutRef.current = null;
      setFace(null);
      let newFrame = { centerX: 50, centerY: 43, faceHeight: 24 },
        faceFound = false;
      try {
        const vision = await import("@mediapipe/tasks-vision");
        const fileset =
          await vision.FilesetResolver.forVisionTasks("/mediapipe/wasm");
        const detector = await vision.FaceDetector.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath: "/models/blaze_face_short_range.tflite",
            delegate: "CPU",
          },
          runningMode: "IMAGE",
          minDetectionConfidence: 0.45,
        });
        try {
          const found = detector.detect(next).detections?.[0]?.boundingBox;
          if (found && found.width > 0 && found.height > 0) {
            faceFound = true;
            const cx = found.originX + found.width / 2,
              cy = found.originY + found.height / 2;
            newFrame = {
              centerX: (cx / next.width) * 100,
              centerY: ((cy + found.height * 0.2) / next.height) * 100,
              faceHeight: (found.height / next.height) * 100,
            };
            setFace({
              x: found.originX,
              y: found.originY,
              width: found.width,
              height: found.height,
            });
          }
        } finally {
          detector.close();
        }
      } catch (cause) {
        console.warn("Face auto framing unavailable", cause);
      }
      if (current !== sequence.current) return;
      setImage(next);
      setFrame(newFrame);
      setBusy(false);
      setMessage(
        faceFound
          ? "Face detect ho gaya. Frame ko check karke download karein."
          : "Photo ready. Face auto framing try ki gayi. Zarurat ho to sliders adjust karein.",
      );
    };
    next.onerror = () => {
      if (current === sequence.current) {
        setBusy(false);
        setError("Photo open nahi ho paayi.");
      }
      URL.revokeObjectURL(url);
    };
    next.src = url;
  };

  useEffect(() => {
    if (!image || !photoCanvas.current) return;
    let active = true;
    const render = async () => {
      const canvas = photoCanvas.current,
        ctx = canvas.getContext("2d", { willReadFrequently: true });
      const outW = Math.max(1, Math.round((dimensions[0] / 25.4) * dpi)),
        outH = Math.max(1, Math.round((dimensions[1] / 25.4) * dpi));
      canvas.width = outW;
      canvas.height = outH;
      let subjectSource = background === "Original" ? image : cutoutRef.current;
      if (background !== "Original") {
        if (!subjectSource) {
          setBusy(true);
          try {
            const vision = await import("@mediapipe/tasks-vision");
            const fileset =
              await vision.FilesetResolver.forVisionTasks("/mediapipe/wasm");
            const segmenter = await vision.ImageSegmenter.createFromOptions(
              fileset,
              {
                baseOptions: {
                  modelAssetPath: "/models/selfie_segmenter.tflite",
                  delegate: "CPU",
                },
                runningMode: "IMAGE",
                outputConfidenceMasks: true,
                outputCategoryMask: false,
              },
            );
            try {
              const result = segmenter.segment(image),
                mask = result.confidenceMasks?.[0];
              if (mask) {
                const values = mask.getAsFloat32Array(),
                  maskCanvas = document.createElement("canvas");
                maskCanvas.width = mask.width;
                maskCanvas.height = mask.height;
                const maskContext = maskCanvas.getContext("2d"),
                  pixels = maskContext.createImageData(mask.width, mask.height);
                for (let i = 0; i < values.length; i++) {
                  const alpha = clamp((values[i] - 0.1) / 0.8, 0, 1);
                  const j = i * 4;
                  pixels.data[j] =
                    pixels.data[j + 1] =
                    pixels.data[j + 2] =
                      255;
                  pixels.data[j + 3] = Math.round(alpha * 255);
                }
                maskContext.putImageData(pixels, 0, 0);
                const personCanvas = document.createElement("canvas");
                personCanvas.width = image.width;
                personCanvas.height = image.height;
                const personContext = personCanvas.getContext("2d");
                personContext.drawImage(image, 0, 0);
                personContext.globalCompositeOperation = "destination-in";
                personContext.drawImage(
                  maskCanvas,
                  0,
                  0,
                  image.width,
                  image.height,
                );
                personContext.globalCompositeOperation = "source-over";
                subjectSource = personCanvas;
                cutoutRef.current = personCanvas;
              }
              result.close();
            } finally {
              segmenter.close();
            }
          } catch (cause) {
            console.warn("Background removal unavailable", cause);
            setError(
              "Background remove nahi ho paaya. Original background select karke dobara try karein.",
            );
            setBusy(false);
            return;
          }
        }
      }
      if (!active) return;
      ctx.fillStyle =
        background === "Original"
          ? "#ffffff"
          : background === "Custom"
            ? customColor
            : backgrounds[background];
      ctx.fillRect(0, 0, outW, outH);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      const cropH = Math.min(
        image.height,
        image.width / ratio,
        (image.height * frame.faceHeight) / 100 / 0.52,
      );
      const cropW = cropH * ratio;
      const cropX = clamp(
        (image.width * frame.centerX) / 100 - cropW / 2,
        0,
        image.width - cropW,
      );
      const cropY = clamp(
        (image.height * frame.centerY) / 100 - cropH / 2,
        0,
        image.height - cropH,
      );
      ctx.filter = `brightness(${brightness}%) contrast(${contrast}%)`;
      ctx.drawImage(
        subjectSource,
        cropX,
        cropY,
        cropW,
        cropH,
        0,
        0,
        outW,
        outH,
      );
      ctx.filter = "none";
      if (stampName.trim() || stampDate) {
        ctx.fillStyle = "#111";
        ctx.textAlign = "center";
        ctx.font = `bold ${Math.max(12, Math.round(outW * 0.045))}px Arial`;
        ctx.fillText(
          [stampName.trim(), stampDate].filter(Boolean).join(" · "),
          outW / 2,
          outH - Math.max(8, outH * 0.035),
        );
      }
      setBusy(false);
    };
    render();
    return () => {
      active = false;
    };
  }, [
    image,
    background,
    customColor,
    dimensions,
    ratio,
    frame,
    dpi,
    brightness,
    contrast,
    stampName,
    stampDate,
  ]);

  const drawSheet = () => {
    if (!photoCanvas.current || !sheetCanvas.current) return;
    const canvas = sheetCanvas.current,
      ctx = canvas.getContext("2d");
    const pageMm =
      paper === "Custom"
        ? [Number(customPaperW), Number(customPaperH)]
        : papers[paper];
    canvas.width = Math.round((pageMm[0] / 25.4) * dpi);
    canvas.height = Math.round((pageMm[1] / 25.4) * dpi);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    const pad = paper === "3 / A4 strip" ? 16 : 45,
      gap = paper === "3 / A4 strip" ? 12 : 24,
      w = Math.round((dimensions[0] / 25.4) * dpi),
      h = Math.round((dimensions[1] / 25.4) * dpi);
    let best = null;
    for (let cols = 1; cols <= copies; cols++) {
      const rows = Math.ceil(copies / cols),
        cellW = (canvas.width - pad * 2 - gap * (cols - 1)) / cols,
        cellH = (canvas.height - pad * 2 - gap * (rows - 1)) / rows;
      const fits = w <= cellW && h <= cellH;
      const aspectPenalty = Math.abs(
        cols / rows - canvas.width / canvas.height,
      );
      if (fits && (!best || aspectPenalty < best.aspectPenalty))
        best = { cols, rows, cellW, cellH, aspectPenalty };
    }
    if (!best) {
      setError(
        "Itni photos is page size par fit nahi hongi. A4 choose karein ya photo size kam karein.",
      );
      return false;
    }
    for (let index = 0; index < copies; index++) {
      const col = index % best.cols,
        row = Math.floor(index / best.cols);
      const x = pad + col * (best.cellW + gap) + (best.cellW - w) / 2,
        y = pad + row * (best.cellH + gap) + (best.cellH - h) / 2;
      ctx.drawImage(photoCanvas.current, x, y, w, h);
      if (cutLines) {
        ctx.strokeStyle = "#202020";
        ctx.lineWidth = Math.max(1, dpi / 300);
        ctx.setLineDash(cutStyle === "dashed" ? [dpi / 40, dpi / 60] : []);
        ctx.strokeRect(x - 4, y - 4, w + 8, h + 8);
        ctx.setLineDash([]);
      }
    }
    return true;
  };
  useEffect(() => {
    if (image && !busy) drawSheet();
  }, [
    image,
    busy,
    copies,
    paper,
    dimensions,
    frame,
    background,
    customColor,
    customPaperW,
    customPaperH,
    cutLines,
    cutStyle,
    dpi,
    brightness,
    contrast,
    stampName,
    stampDate,
  ]);
  const saveSheet = () => {
    if (!drawSheet()) return;
    const canvas = sheetCanvas.current;
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setError("Print sheet create nahi ho paayi.");
          return;
        }
        const ext = photoFormat === "png" ? "png" : "jpg",
          url = URL.createObjectURL(blob),
          link = document.createElement("a");
        link.href = url;
        link.download =
          fileName.replace(/\.[^.]+$/, "") + "-passport-sheet." + ext;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1200);
      },
      photoFormat === "png" ? "image/png" : "image/jpeg",
      0.95,
    );
  };
  const saveSheetPdf = async (printAfter = false) => {
    if (!drawSheet()) return;
    const png = await new Promise((resolve) =>
      sheetCanvas.current.toBlob(resolve, "image/png"),
    );
    if (!png) return;
    const pdf = await PDFDocument.create(),
      image = await pdf.embedPng(new Uint8Array(await png.arrayBuffer())),
      paperMm =
        paper === "Custom"
          ? [Number(customPaperW), Number(customPaperH)]
          : papers[paper],
      page = pdf.addPage([(paperMm[0] * 72) / 25.4, (paperMm[1] * 72) / 25.4]);
    page.drawImage(image, {
      x: 0,
      y: 0,
      width: page.getWidth(),
      height: page.getHeight(),
    });
    const blob = new Blob([await pdf.save()], { type: "application/pdf" });
    if (printAfter) {
      const url = URL.createObjectURL(blob),
        popup = window.open(url, "_blank");
      if (!popup)
        setError("Print preview block ho gaya. Browser pop-ups allow karein.");
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } else {
      const url = URL.createObjectURL(blob),
        link = document.createElement("a");
      link.href = url;
      link.download = fileName.replace(/\.[^.]+$/, "") + "-passport-sheet.pdf";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1200);
    }
  };
  const downloadPhoto = () =>
    photoCanvas.current?.toBlob(
      (blob) => {
        if (!blob) {
          setError("Photo download nahi ho paayi.");
          return;
        }
        const url = URL.createObjectURL(blob),
          link = document.createElement("a");
        link.href = url;
        link.download =
          fileName.replace(/\.[^.]+$/, "") + "-passport-photo." + photoFormat;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1200);
      },
      photoFormat === "png" ? "image/png" : "image/jpeg",
      0.95,
    );

  return (
    <section className="owner-panel module-card passport-maker">
      <div className="master-tool-heading">
        <span>
          <ScanFace size={22} />
        </span>
        <div>
          <h2>Passport Size Photo Auto Maker</h2>
          <p>
            Face detect karke photo frame karein, background set karein aur
            print sheet banayein.
          </p>
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={(event) => {
          loadFile(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      <button
        className="ow-btn primary"
        onClick={() => inputRef.current?.click()}
      >
        <ImagePlus size={16} /> Choose portrait
      </button>
      {image && (
        <div className="passport-layout">
          <div className="passport-preview-area">
            <div className="passport-photo-frame">
              <canvas ref={photoCanvas} aria-label="Passport photo preview" />
            </div>
            <small>
              {Math.round((dimensions[0] / 25.4) * dpi)} ×{" "}
              {Math.round((dimensions[1] / 25.4) * dpi)} px at {dpi} DPI
            </small>
            {face && (
              <small>
                Face detected · {Math.round(face.width)} ×{" "}
                {Math.round(face.height)} px
              </small>
            )}
            <div className="passport-sheet-preview">
              <b>Print sheet preview</b>
              <canvas
                ref={sheetCanvas}
                aria-label="Multiple passport photos arranged on a print page"
              />
              <small>
                {copies} photo{copies === 1 ? "" : "s"} · {paper}
              </small>
            </div>
          </div>
          <div className="master-controls passport-controls">
            <label>
              Photo size
              <select
                value={sizeName}
                onChange={(event) => setSizeName(event.target.value)}
              >
                <option>35 × 45 mm</option>
                <option>2 × 2 inch</option>
                <option>50 × 70 mm</option>
                <option>Custom</option>
              </select>
            </label>
            {sizeName === "Custom" && (
              <div className="passport-custom-size">
                <label>
                  Width (mm)
                  <input
                    type="number"
                    min="15"
                    max="100"
                    value={customWidth}
                    onChange={(event) =>
                      setCustomWidth(clamp(Number(event.target.value), 15, 100))
                    }
                  />
                </label>
                <label>
                  Height (mm)
                  <input
                    type="number"
                    min="15"
                    max="120"
                    value={customHeight}
                    onChange={(event) =>
                      setCustomHeight(
                        clamp(Number(event.target.value), 15, 120),
                      )
                    }
                  />
                </label>
              </div>
            )}
            <label>
              Background
              <select
                value={background}
                onChange={(event) => setBackground(event.target.value)}
              >
                <option>White</option>
                <option>Light</option>
                <option>Sky blue</option>
                <option>Royal blue</option>
                <option>Gray</option>
                <option>Custom</option>
                <option>Original</option>
              </select>
            </label>
            <div className="passport-custom-size">
              <label>
                Photos per sheet
                <select
                  value={String(copies)}
                  onChange={(event) => setCopies(Number(event.target.value))}
                >
                  <option value="8">8 photos · 4×6</option>
                  <option value="10">10 photos · 3/A4 strip</option>
                  <option value="12">12 photos · 5×7</option>
                  <option value="30">30 photos · A4</option>
                  <option value="1">1 photo</option>
                  <option value="2">2 photos</option>
                  <option value="3">3 photos</option>
                  <option value="4">4 photos</option>
                  <option value="5">5 photos</option>
                  <option value="6">6 photos</option>
                  <option value="7">7 photos</option>
                  <option value="20">20 photos</option>
                  <option value="40">40 photos</option>
                </select>
              </label>
              <label>
                Print paper
                <select
                  value={paper}
                  onChange={(event) => {
                    const next = event.target.value;
                    setPaper(next);
                    const defaultCopies = {
                      "4 × 6 inch": 8,
                      "3 / A4 strip": 10,
                      A4: 30,
                      "5 × 7 inch": 12,
                    };
                    if (defaultCopies[next]) setCopies(defaultCopies[next]);
                  }}
                >
                  <option>4 × 6 inch</option>
                  <option>3 / A4 strip</option>
                  <option>A4</option>
                  <option>5 × 7 inch</option>
                  <option>Custom</option>
                </select>
              </label>
            </div>
            <label>
              Copies on sheet
              <input
                type="number"
                min="1"
                max="40"
                value={copies}
                onChange={(event) =>
                  setCopies(
                    Math.max(1, Math.min(40, Number(event.target.value) || 1)),
                  )
                }
              />
            </label>
            {paper === "Custom" && (
              <div className="passport-custom-size">
                <label>
                  Paper width (mm)
                  <input
                    type="number"
                    min="70"
                    max="500"
                    value={customPaperW}
                    onChange={(event) =>
                      setCustomPaperW(clamp(event.target.value, 70, 500))
                    }
                  />
                </label>
                <label>
                  Paper height (mm)
                  <input
                    type="number"
                    min="70"
                    max="500"
                    value={customPaperH}
                    onChange={(event) =>
                      setCustomPaperH(clamp(event.target.value, 70, 500))
                    }
                  />
                </label>
              </div>
            )}
            <div className="passport-custom-size">
              <label>
                Print resolution (DPI)
                <select
                  value={dpi}
                  onChange={(event) => setDpi(Number(event.target.value))}
                >
                  <option value="150">150 DPI</option>
                  <option value="300">300 DPI</option>
                  <option value="600">600 DPI</option>
                </select>
              </label>
              <label>
                Sheet format
                <select
                  value={photoFormat}
                  onChange={(event) => setPhotoFormat(event.target.value)}
                >
                  <option value="jpg">JPG</option>
                  <option value="png">PNG</option>
                </select>
              </label>
            </div>
            <div className="passport-custom-size">
              <label>
                Name on photo
                <input
                  value={stampName}
                  maxLength="40"
                  placeholder="Optional"
                  onChange={(event) => setStampName(event.target.value)}
                />
              </label>
              <label>
                Date on photo
                <input
                  type="date"
                  value={stampDate}
                  onChange={(event) => setStampDate(event.target.value)}
                />
              </label>
            </div>
            <label>
              <input
                type="checkbox"
                checked={cutLines}
                onChange={(event) => setCutLines(event.target.checked)}
              />{" "}
              Add cutting borders
            </label>
            <label>
              Cut-line style
              <select
                value={cutStyle}
                onChange={(event) => setCutStyle(event.target.value)}
              >
                <option value="dashed">Dashed</option>
                <option value="solid">Solid</option>
              </select>
            </label>
            {background === "Custom" && (
              <label>
                Custom color
                <input
                  type="color"
                  value={customColor}
                  onChange={(event) => setCustomColor(event.target.value)}
                />
              </label>
            )}
            <details>
              <summary>Adjust photo framing</summary>
              <div className="master-sliders">
                <label>
                  Face scale <span>{Math.round(frame.faceHeight)}%</span>
                  <input
                    type="range"
                    min="12"
                    max="55"
                    value={frame.faceHeight}
                    onChange={(event) =>
                      setFrame((current) => ({
                        ...current,
                        faceHeight: Number(event.target.value),
                      }))
                    }
                  />
                </label>
                <label>
                  Left / right <span>{Math.round(frame.centerX)}%</span>
                  <input
                    type="range"
                    min="10"
                    max="90"
                    value={frame.centerX}
                    onChange={(event) =>
                      setFrame((current) => ({
                        ...current,
                        centerX: Number(event.target.value),
                      }))
                    }
                  />
                </label>
                <label>
                  Up / down <span>{Math.round(frame.centerY)}%</span>
                  <input
                    type="range"
                    min="10"
                    max="90"
                    value={frame.centerY}
                    onChange={(event) =>
                      setFrame((current) => ({
                        ...current,
                        centerY: Number(event.target.value),
                      }))
                    }
                  />
                </label>
              </div>
            </details>
            <div className="passport-custom-size">
              <label>
                Brightness · {brightness}%
                <input
                  type="range"
                  min="60"
                  max="150"
                  value={brightness}
                  onChange={(event) =>
                    setBrightness(Number(event.target.value))
                  }
                />
              </label>
              <label>
                Contrast · {contrast}%
                <input
                  type="range"
                  min="60"
                  max="160"
                  value={contrast}
                  onChange={(event) => setContrast(Number(event.target.value))}
                />
              </label>
            </div>
            <p className="owner-hint">
              Face detection is automatic when the local model finds a face.
              Preview ko check karein. Background replacement image ki lighting
              ke hisaab se vary kar sakta hai.
            </p>
            <div className="master-actions">
              <button
                className="ow-btn secondary"
                disabled={busy}
                onClick={downloadPhoto}
              >
                <Download size={16} /> Save photo {photoFormat.toUpperCase()}
              </button>
              <button
                className="ow-btn secondary"
                disabled={busy}
                onClick={saveSheetPdf}
              >
                <Download size={16} /> Save print-sheet PDF
              </button>
              <button
                className="ow-btn secondary"
                disabled={busy}
                onClick={() => saveSheetPdf(true)}
              >
                <Printer size={16} /> Print sheet
              </button>
              <button
                className="ow-btn primary"
                disabled={busy}
                onClick={saveSheet}
              >
                <Download size={16} /> Save print sheet{" "}
                {photoFormat.toUpperCase()}
              </button>
            </div>
          </div>
        </div>
      )}
      {busy && (
        <p className="owner-hint" role="status">
          Photo process ho rahi hai…
        </p>
      )}
      {error && (
        <p className="master-tool-error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="owner-hint" role="status">
          {message}
        </p>
      )}
    </section>
  );
}
