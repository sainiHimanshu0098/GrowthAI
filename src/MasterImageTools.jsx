import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  Crop,
  Download,
  FileImage,
  FileOutput,
  FilePlus2,
  FileText,
  Images,
  RotateCcw,
  ScanLine,
  Scissors,
  SlidersHorizontal,
  Star,
  Upload,
  UserRound,
  Scaling,
  QrCode,
} from "lucide-react";
import {
  cutoutPhoto,
  detectCardCorners,
  fullCorners,
  rectifyCard,
} from "./masterImageProcessing";
import PassportPhotoMaker from "./PassportPhotoMaker";
import DocumentUtilityTool from "./DocumentUtilityTool";
import MasterExtraTools from "./MasterExtraTools";
import ImageResizeStudio from "./tools/ImageResizeStudio.jsx";
import { printCanvasOnPage } from "./printCanvas";
import "./master-image-tools.css";

const presets = ["Aadhaar card", "PAN card", "Other document", "Photo"];
const removedMasterTools = new Set([
  "pdf-merge", "image-pdf", "pdf-image", "id-print", "photo-joiner",
  "four-photo", "pdf-photo-extract", "document-scanner",
  "whatsapp-cropper", "ai-document-scanner", "pdf-cut-paste", "pdf-to-word",
  "pdf-password", "custom-pdf", "typing-master", "youtube-helper",
  "interest-calculator", "exam-ready", "smart-photo-studio",
]);
const backgrounds = [
  "Original",
  "White",
  "Black",
  "Light blue",
  "Custom",
  "Transparent",
];
const colors = { White: "#ffffff", Black: "#000000", "Light blue": "#c8e5ff" };
const defaultSubject = { x: 5, y: 5, width: 90, height: 90 };
const cornerNames = ["Top left", "Top right", "Bottom right", "Bottom left"];

function DocumentTool({ initialPreset = presets[0] }) {
  const [image, setImage] = useState(null),
    [base, setBase] = useState(null),
    [name, setName] = useState("");
  const [preset, setPreset] = useState(initialPreset),
    [background, setBackground] = useState(
      initialPreset === "Photo" ? "White" : "Original",
    );
  const [customColor, setCustomColor] = useState("#ffffff"),
    [cutout, setCutout] = useState(null);
  const [corners, setCorners] = useState(fullCorners),
    [editing, setEditing] = useState(false);
  const [subject, setSubject] = useState(defaultSubject),
    [busy, setBusy] = useState(false);
  const [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [format, setFormat] = useState("png");
  const [printSize, setPrintSize] = useState("A4"),
    [printCopies, setPrintCopies] = useState(1);
  const inputRef = useRef(null),
    canvasRef = useRef(null),
    frameRef = useRef(null),
    dragRef = useRef(null);
  const urlRef = useRef(null),
    operation = useRef(0),
    pendingBackground = useRef(null);
  useEffect(
    () => () => {
      operation.current++;
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    [],
  );

  useEffect(() => {
    if (!base || !canvasRef.current || editing) return;
    const canvas = canvasRef.current,
      ctx = canvas.getContext("2d");
    const photo = preset === "Photo",
      source = photo && background !== "Original" ? cutout : base;
    const display = source || base;
    const border =
      !photo && !["Original", "Transparent"].includes(background)
        ? Math.round(Math.min(base.width, base.height) * 0.035)
        : 0;
    canvas.width = base.width + border * 2;
    canvas.height = base.height + border * 2;
    if (
      background !== "Original" &&
      background !== "Transparent" &&
      (!photo || cutout)
    ) {
      ctx.fillStyle =
        background === "Custom" ? customColor : colors[background];
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(display, border, border);
  }, [base, cutout, preset, background, customColor, editing]);

  const load = (file) => {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Choose a JPG, PNG or WebP image.");
      return;
    }
    const sequence = ++operation.current,
      url = URL.createObjectURL(file),
      next = new Image();
    next.onload = () => {
      if (sequence !== operation.current) {
        URL.revokeObjectURL(url);
        return;
      }
      if (next.width * next.height > 16000000) {
        URL.revokeObjectURL(url);
        setError("Choose an image up to 16 megapixels.");
        setBusy(false);
        return;
      }
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = url;
      setImage(next);
      setBase(next);
      setName(file.name);
      setCutout(null);
      setCorners(fullCorners());
      setEditing(false);
      setBackground("Original");
      setBusy(false);
      setError("");
      setMessage("Image ready.");
    };
    next.onerror = () => {
      URL.revokeObjectURL(url);
      setBusy(false);
      setError("This image could not be opened.");
    };
    next.src = url;
  };
  const run = async (task) => {
    const sequence = ++operation.current;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await new Promise((resolve) => setTimeout(resolve, 30));
      await task(() => sequence === operation.current);
    } catch (err) {
      if (sequence === operation.current)
        setError(err.message || "Image processing failed.");
    } finally {
      if (sequence === operation.current) setBusy(false);
    }
  };
  const autoCrop = () =>
    run(async (current) => {
      const found = await detectCardCorners(image);
      if (!current()) return;
      if (!found) {
        setCorners(fullCorners());
        setEditing(true);
        setMessage(
          "Card edges were unclear. Drag the four corners onto the card.",
        );
        return;
      }
      const cropped = await rectifyCard(image, found);
      if (!current()) return;
      setCorners(found);
      setBase(cropped);
      setCutout(null);
      setEditing(false);
      setMessage("Card straightened. Check the edges or adjust the corners.");
    });
  const applyCorners = () =>
    run(async (current) => {
      const cropped = await rectifyCard(image, corners);
      if (!current()) return;
      setBase(cropped);
      setCutout(null);
      setEditing(false);
      if (pendingBackground.current) {
        setBackground(pendingBackground.current);
        pendingBackground.current = null;
      }
      setMessage("Crop applied.");
    });
  const removePhoto = (nextBackground) =>
    run(async (current) => {
      const result = await cutoutPhoto(base, subject);
      if (!current()) return;
      setCutout(result);
      setBackground(nextBackground);
      setMessage("Photo background removed. Review the edges.");
    });
  const chooseBackground = (value) => {
    if (preset === "Photo" && value !== "Original" && !cutout) {
      removePhoto(value);
      return;
    }
    if (preset !== "Photo" && value !== "Original" && base === image) {
      run(async (current) => {
        const found = await detectCardCorners(image);
        if (!current()) return;
        if (!found) {
          pendingBackground.current = value;
          setCorners(fullCorners());
          setEditing(true);
          setMessage("Place the corners on the card to apply the background.");
          return;
        }
        const cropped = await rectifyCard(image, found);
        if (!current()) return;
        setCorners(found);
        setBase(cropped);
        setCutout(null);
        setBackground(value);
        setMessage("Card cropped and background applied.");
      });
      return;
    }
    setBackground(value);
  };
  const changePreset = (value) => {
    operation.current++;
    pendingBackground.current = null;
    setBusy(false);
    setPreset(value);
    setBackground("Original");
    setCutout(null);
    setEditing(false);
    setError("");
    setMessage("");
  };
  const reset = () => {
    operation.current++;
    pendingBackground.current = null;
    setBusy(false);
    setBase(image);
    setCutout(null);
    setCorners(fullCorners());
    setEditing(false);
    setBackground("Original");
    setSubject(defaultSubject);
    setError("");
    setMessage("Original image restored.");
  };
  const moveCorner = (index, x, y) =>
    setCorners((current) =>
      current.map((p, i) =>
        i === index
          ? {
              x: Math.max(0, Math.min(100, x)),
              y: Math.max(0, Math.min(100, y)),
            }
          : p,
      ),
    );
  const pointerMove = (event) => {
    if (dragRef.current === null || !frameRef.current) return;
    const rect = frameRef.current.getBoundingClientRect();
    moveCorner(
      dragRef.current,
      ((event.clientX - rect.left) / rect.width) * 100,
      ((event.clientY - rect.top) / rect.height) * 100,
    );
  };
  const download = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let output = canvas;
    if (format === "jpg") {
      output = document.createElement("canvas");
      output.width = canvas.width;
      output.height = canvas.height;
      const ctx = output.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, output.width, output.height);
      ctx.drawImage(canvas, 0, 0);
    }
    output.toBlob(
      (blob) => {
        if (!blob) {
          setError("Could not create the image.");
          return;
        }
        const url = URL.createObjectURL(blob),
          link = document.createElement("a");
        link.href = url;
        link.download = name.replace(/\.[^.]+$/, "") + "-edited." + format;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        setMessage("Download prepared.");
      },
      format === "jpg" ? "image/jpeg" : "image/png",
      0.95,
    );
  };
  const changeSubject = (key, value) => {
    setSubject((current) => {
      const next = { ...current, [key]: Number(value) };
      next.width = Math.max(5, Math.min(next.width, 99 - next.x));
      next.height = Math.max(5, Math.min(next.height, 99 - next.y));
      return next;
    });
    setCutout(null);
    setBackground("Original");
  };

  return (
    <div className="master-tools">
      <section className="owner-panel module-card master-tool-intro">
        <div className="master-tool-heading">
          <span>
            <ScanLine size={22} />
          </span>
          <div>
            <h2>Document & photo tools</h2>
            <p>Crop card scans and prepare photo backgrounds.</p>
          </div>
        </div>
        <div className="master-presets" aria-label="Image type">
          {presets.map((item) => (
            <button
              type="button"
              key={item}
              aria-pressed={preset === item}
              onClick={() => changePreset(item)}
            >
              {preset === item && <Check size={15} />}
              {item}
            </button>
          ))}
        </div>
        <p className="owner-hint">
          Choose a type and open an image. Processing stays in this browser.
        </p>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          hidden
          onChange={(event) => {
            load(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        <button
          className="ow-btn primary"
          type="button"
          onClick={() => inputRef.current?.click()}
        >
          <Upload size={16} /> Choose image
        </button>
      </section>
      {image && (
        <section className="owner-panel module-card master-editor">
          <div className="master-preview">
            <div className="master-preview-head">
              <FileImage size={17} />
              <b>{name}</b>
              <small>{preset}</small>
            </div>
            {editing ? (
              <div
                className="master-corner-frame"
                ref={frameRef}
                onPointerMove={pointerMove}
                onPointerUp={() => {
                  dragRef.current = null;
                }}
                onPointerCancel={() => {
                  dragRef.current = null;
                }}
              >
                <img
                  src={image.src}
                  alt="Original image for corner adjustment"
                  draggable={false}
                />
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <polygon
                    points={corners.map((p) => p.x + "," + p.y).join(" ")}
                  />
                </svg>
                {corners.map((p, i) => (
                  <button
                    key={i}
                    type="button"
                    className="master-corner-handle"
                    style={{ left: p.x + "%", top: p.y + "%" }}
                    aria-label={cornerNames[i] + " corner"}
                    onPointerDown={(event) => {
                      dragRef.current = i;
                      event.currentTarget.setPointerCapture(event.pointerId);
                    }}
                    onKeyDown={(event) => {
                      const delta = {
                        ArrowLeft: [-0.5, 0],
                        ArrowRight: [0.5, 0],
                        ArrowUp: [0, -0.5],
                        ArrowDown: [0, 0.5],
                      }[event.key];
                      if (delta) {
                        event.preventDefault();
                        moveCorner(i, p.x + delta[0], p.y + delta[1]);
                      }
                    }}
                  />
                ))}
              </div>
            ) : (
              <div className="master-canvas-wrap">
                <canvas ref={canvasRef} aria-label="Edited image preview" />
              </div>
            )}
          </div>
          <div className="master-controls">
            <h2>Image controls</h2>
            {editing ? (
              <>
                <p className="owner-hint">
                  Drag each corner to the edge of the card. Use arrow keys for
                  small adjustments.
                </p>
                <button
                  className="ow-btn primary"
                  disabled={busy}
                  onClick={applyCorners}
                >
                  Apply crop
                </button>
                <button
                  className="ow-btn secondary"
                  onClick={() => {
                    pendingBackground.current = null;
                    setEditing(false);
                  }}
                >
                  Cancel adjustment
                </button>
              </>
            ) : (
              <>
                <button
                  className="ow-btn secondary"
                  disabled={busy}
                  onClick={autoCrop}
                >
                  <Crop size={16} /> {busy ? "Processing…" : "Auto crop card"}
                </button>
                <button
                  className="ow-btn secondary"
                  disabled={busy}
                  onClick={() => setEditing(true)}
                >
                  Adjust four corners
                </button>
              </>
            )}
            <h3>Background color</h3>
            <div className="master-presets master-colors">
              {backgrounds.map((item) => (
                <button
                  key={item}
                  type="button"
                  disabled={busy}
                  aria-pressed={background === item}
                  onClick={() => chooseBackground(item)}
                >
                  {colors[item] && <i style={{ background: colors[item] }} />}
                  {item}
                </button>
              ))}
            </div>
            {background === "Custom" && (
              <label className="master-color-input">
                Choose color{" "}
                <input
                  type="color"
                  value={customColor}
                  onChange={(event) => setCustomColor(event.target.value)}
                />
              </label>
            )}
            {preset === "Photo" ? (
              <>
                <details>
                  <summary>Adjust subject area</summary>
                  <div className="master-sliders">
                    {[
                      ["x", "Left"],
                      ["y", "Top"],
                      ["width", "Width"],
                      ["height", "Height"],
                    ].map(([key, label]) => (
                      <label key={key}>
                        {label} <span>{subject[key]}%</span>
                        <input
                          type="range"
                          min={key === "width" || key === "height" ? 5 : 1}
                          max={
                            key === "width"
                              ? 99 - subject.x
                              : key === "height"
                                ? 99 - subject.y
                                : 90
                          }
                          value={subject[key]}
                          onChange={(event) =>
                            changeSubject(key, event.target.value)
                          }
                        />
                      </label>
                    ))}
                  </div>
                </details>
                <p className="owner-hint">
                  Photo mode separates the subject within the selected area.
                  Adjust the area if edges need refinement.
                </p>
              </>
            ) : (
              <p className="owner-hint">
                Card mode preserves the card contents. A selected color adds a
                small border around the cropped card.
              </p>
            )}
            <label className="master-color-input">
              Download format{" "}
              <select
                value={format}
                onChange={(event) => setFormat(event.target.value)}
              >
                <option value="png">PNG</option>
                <option value="jpg">JPG</option>
              </select>
            </label>
            <div className="passport-custom-size">
              <label>
                Print page
                <select
                  value={printSize}
                  onChange={(event) => setPrintSize(event.target.value)}
                >
                  <option>A4</option>
                  <option>A5</option>
                  <option>Letter</option>
                  <option>4 × 6 inch</option>
                </select>
              </label>
              <label>
                Copies
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={printCopies}
                  onChange={(event) =>
                    setPrintCopies(
                      Math.max(
                        1,
                        Math.min(20, Number(event.target.value) || 1),
                      ),
                    )
                  }
                />
              </label>
            </div>
            <div className="master-actions">
              <button
                className="ow-btn secondary"
                disabled={busy}
                onClick={reset}
              >
                <RotateCcw size={16} /> Reset
              </button>
              <button
                className="ow-btn secondary"
                disabled={busy || editing}
                onClick={() => {
                  if (
                    !printCanvasOnPage(
                      canvasRef.current,
                      ...{
                        A4: [210, 297],
                        A5: [148, 210],
                        Letter: [215.9, 279.4],
                        "4 × 6 inch": [101.6, 152.4],
                      }[printSize],
                      printCopies,
                    )
                  )
                    setError(
                      "Print popup block ho gaya. Browser mein pop-ups allow karke dobara try karein.",
                    );
                }}
              >
                <ScanLine size={16} /> Print
              </button>
              <button
                className="ow-btn primary"
                disabled={busy || editing}
                onClick={download}
              >
                <Download size={16} /> Save {format.toUpperCase()}
              </button>
            </div>
          </div>
        </section>
      )}
      {error && (
        <p role="alert" className="master-tool-error">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="owner-hint">
          {message}
        </p>
      )}
    </div>
  );
}

export default function MasterImageTools({ path, go }) {
  const [toolSearch, setToolSearch] = useState("");
  const [bookmarks, setBookmarks] = useState(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem("growthai-master-bookmarks") || "[]",
      );
      return Array.isArray(saved) ? saved.filter(id => !removedMasterTools.has(id)) : [];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem("growthai-master-bookmarks", JSON.stringify(bookmarks));
    } catch {
      // Bookmarks can still be used for this session when storage is unavailable.
    }
  }, [bookmarks]);
  const isDocument = path.startsWith("/owner/master/document"),
    isPassport = path.startsWith("/owner/master/passport");
  const utilityMatch = path.match(/^\/owner\/master\/tools\/([^/?]+)/),
    utilityKind = utilityMatch?.[1];
  const utilityKinds = [
    "pdf-merge",
    "pdf-split",
    "image-pdf",
    "pdf-image",
    "image-resize",
    "photo-edit",
    "pdf-brightness",
    "pdf-compress",
    "id-print",
  ];
  const extraKinds = [
    "exam-document",
    "candidate-photo",
    "qr-maker",
    "smart-photo-studio",
    "exam-ready",
    "photo-joiner",
    "four-photo",
    "background-remover",
    "photo-sign-thumb",
    "name-date-photo",
    "id-card-cutter",
    "smart-id-maker",
    "pdf-photo-extract",
    "document-scanner",
    "whatsapp-cropper",
    "ai-document-scanner",
    "blur-redact",
    "pdf-cut-paste",
    "pdf-to-word",
    "pdf-watermark",
    "pdf-password",
    "zip-create",
    "zip-extract",
    "custom-pdf",
    "image-collection",
    "typing-master",
    "omr-generator",
    "paper-cover",
    "resume-maker",
    "youtube-helper",
    "age-calculator",
    "basic-calculator",
    "interest-calculator",
  ];
  const documentKind = [
    "background-remover",
    "id-card-cutter",
    "document-scanner",
    "whatsapp-cropper",
  ].includes(utilityKind);
  if (isDocument || isPassport || utilityKind)
    return (
      <div className="master-tool-screen">
        <button
          className="ow-btn secondary master-tool-back"
          type="button"
          onClick={() => go("/owner/master")}
        >
          <ArrowLeft size={16} /> Back to master tools
        </button>
        {removedMasterTools.has(utilityKind) ? (
          <p>This tool has been removed from Master Module.</p>
        ) : utilityKind === "candidate-photo" ? (
          <PassportPhotoMaker />
        ) : isDocument ? (
          <DocumentTool />
        ) : isPassport ? (
          <PassportPhotoMaker />
        ) : documentKind ? (
          <DocumentTool
            initialPreset={
              utilityKind === "background-remover"
                ? "Photo"
                : utilityKind === "id-card-cutter"
                  ? "Aadhaar card"
                  : "Other document"
            }
          />
        ) : utilityKind === "image-resize" ? (
          <ImageResizeStudio />
        ) : utilityKinds.includes(utilityKind) ? (
          <DocumentUtilityTool kind={utilityKind} />
        ) : extraKinds.includes(utilityKind) ? (
          <MasterExtraTools kind={utilityKind} go={go} />
        ) : (
          <p>Tool route not found.</p>
        )}
      </div>
    );
  const tools = [
    ["qr-maker", "QR Code Maker", QrCode, "Create styled QR codes and download PNG or SVG."],
    ["smart-photo-studio", "Smart Photo Studio", UserRound, "Passport, signature, thumb and ID tools."],
    ["exam-ready", "Exam Ready Mode", FileText, "Prepare OMR sheets, notebooks and candidate photos."],
    ["exam-document", "Printable Document", FileText, "Edit and print a document."],
    ["candidate-photo", "Candidate Photo", UserRound, "Prepare candidate photos and print sheets."],
    ["document", "Document Tool", ScanLine, ""],
    [
      "passport",
      "Passport Photo",
      UserRound,
      "Frame a portrait, choose a photo size and make a multi-photo print sheet.",
    ],
    [
      "pdf-merge",
      "PDF Combine",
      FilePlus2,
      "Combine PDFs and scanned photos in a chosen order.",
    ],
    [
      "pdf-split",
      "PDF Split",
      Scissors,
      "Extract selected pages or ranges from a PDF.",
    ],
    [
      "image-pdf",
      "Image to PDF",
      Images,
      "Place multiple photos into one A4 or A5 PDF.",
    ],
    [
      "pdf-image",
      "PDF to Image",
      FileOutput,
      "Preview and save PDF pages as JPG images.",
    ],
    [
      "image-resize",
      "Image KB Resizer",
      Scaling,
      "Resize a photo to chosen pixel and KB limits.",
    ],
    [
      "photo-edit",
      "Rotate & Crop",
      Crop,
      "Rotate, crop, brighten or adjust photo contrast.",
    ],
    [
      "pdf-brightness",
      "Scan Brightness",
      SlidersHorizontal,
      "Brighten a scanned page and save as JPG.",
    ],
    [
      "pdf-compress",
      "PDF Compressor",
      FileText,
      "Reduce scanned PDF size with a quality control.",
    ],
    [
      "id-print",
      "ID Card Cutter",
      FileImage,
      "Place the front and back of an ID card at actual size on A4.",
    ],
    [
      "photo-joiner",
      "Passport Photo Joiner",
      Images,
      "Arrange several passport photos on one printable page.",
    ],
    [
      "four-photo",
      "4 Photo Print Layout",
      Images,
      "Use remaining photo paper with a four-photo layout.",
    ],
    [
      "background-remover",
      "Background Remover",
      Crop,
      "Replace or remove a plain photo background locally.",
    ],
    [
      "photo-sign-thumb",
      "Photo, Sign & Thumb",
      Images,
      "Arrange a photo, signature and thumb impression in separate boxes.",
    ],
    [
      "name-date-photo",
      "Name, Date & Sign Photo",
      FileImage,
      "Add a name, date and optional signature to a photo.",
    ],
    [
      "smart-id-maker",
      "Smart ID Maker",
      FileImage,
      "Create a clearly marked sample card from your own fields.",
    ],
    [
      "pdf-photo-extract",
      "PDF Photo Extractor",
      FileOutput,
      "Save PDF pages as images; embedded-object extraction depends on PDF structure.",
    ],
    [
      "document-scanner",
      "Document Scanner",
      ScanLine,
      "Crop, straighten and adjust a document photo.",
    ],
    [
      "whatsapp-cropper",
      "WhatsApp Photo Cropper",
      Crop,
      "Crop and straighten an image shared through WhatsApp.",
    ],
    [
      "ai-document-scanner",
      "AI Document Scanner",
      ScanLine,
      "Local edge detection is available; AI enhancement needs a configured service.",
    ],
    [
      "blur-redact",
      "Blur & Redact",
      Crop,
      "Permanently cover selected areas before exporting.",
    ],
    [
      "pdf-cut-paste",
      "PDF Cut & Paste",
      Scissors,
      "Select and reorder PDF pages into a new file.",
    ],
    [
      "pdf-to-word",
      "PDF to Word",
      FileText,
      "Editable text conversion depends on PDF text and layout.",
    ],
    [
      "pdf-watermark",
      "PDF Watermark",
      FileText,
      "Add positioned text with opacity control.",
    ],
    [
      "pdf-password",
      "PDF Password",
      FileText,
      "Password encryption requires a supported secure backend.",
    ],
    [
      "zip-create",
      "ZIP Creator",
      FilePlus2,
      "Pack multiple selected files into one ZIP archive.",
    ],
    [
      "zip-extract",
      "Extract ZIP",
      FileOutput,
      "Choose files from an archive and download them.",
    ],
    [
      "custom-pdf",
      "Custom PDF Generator",
      FileText,
      "Create a simple PDF from a filled template.",
    ],
    [
      "image-collection",
      "Image Collection",
      Images,
      "Arrange selected images into a printable collection.",
    ],
    [
      "typing-master",
      "Typing Master",
      FileText,
      "Practice Hindi and English with timing and accuracy feedback.",
    ],
    [
      "omr-generator",
      "OMR Sheet Generator",
      FileText,
      "Generate a configurable printable answer sheet.",
    ],
    [
      "paper-cover",
      "Notebook Paper Maker",
      FileText,
      "Create a printable cover with editable details.",
    ],
    [
      "resume-maker",
      "Resume Maker",
      FileText,
      "Create a simple resume PDF from your details.",
    ],
    [
      "youtube-helper",
      "YouTube Tag & Title",
      FileText,
      "Suggestions need a configured AI service.",
    ],
    [
      "age-calculator",
      "Age Calculator",
      FileText,
      "Calculate age for a selected reference date.",
    ],
    [
      "basic-calculator",
      "Basic Calculator",
      FileText,
      "Calculate arithmetic and percentage expressions.",
    ],
    [
      "interest-calculator",
      "Interest Calculator",
      FileText,
      "Calculate simple interest and show the formula.",
    ],
  ].filter(([id]) => !removedMasterTools.has(id));
  const saveBookmarks = (next) => {
    setBookmarks(next);
    localStorage.setItem("growthai-master-bookmarks", JSON.stringify(next));
  };
  const toggleBookmark = (id) =>
    saveBookmarks(
      bookmarks.includes(id)
        ? bookmarks.filter((item) => item !== id)
        : [...bookmarks, id],
    );
  const filteredTools = tools.filter(([, label]) =>
    label.toLowerCase().includes(toolSearch.trim().toLowerCase()),
  );
  const bookmarkedTools = filteredTools.filter(([id]) =>
    bookmarks.includes(id),
  );
  const renderTool = ([id, label, Icon]) => (
    <article className="master-app-card" key={id}>
      <button
        className="master-app-open"
        type="button"
        aria-label={"Open " + label}
        onClick={() =>
          go(
            id === "document" || id === "passport"
              ? "/owner/master/" + id
              : "/owner/master/tools/" + id,
          )
        }
      >
        <span className="master-app-icon">
          <Icon size={25} strokeWidth={1.8} />
        </span>
        <span>{label}</span>
      </button>
      <button
        className={
          "master-app-bookmark" + (bookmarks.includes(id) ? " selected" : "")
        }
        type="button"
        aria-label={(bookmarks.includes(id) ? "Remove " : "Bookmark ") + label}
        aria-pressed={bookmarks.includes(id)}
        onClick={() => toggleBookmark(id)}
      >
        <Star
          size={16}
          fill={bookmarks.includes(id) ? "currentColor" : "none"}
        />
      </button>
    </article>
  );
  return (
    <div className="master-app-launcher">
      <header className="master-app-header">
        <h2>All Apps</h2>
        <span>⠿ &nbsp;Tools</span>
      </header>
      <label className="master-app-search">
        <span aria-hidden="true">⌕</span>
        <input
          type="search"
          placeholder="Search apps…"
          value={toolSearch}
          onChange={(event) => setToolSearch(event.target.value)}
          aria-label="Search master tools"
        />
      </label>
      {bookmarkedTools.length > 0 && (
        <section className="master-app-section">
          <h3>
            <Star size={13} fill="currentColor" /> BOOKMARKED
          </h3>
          <div className="master-app-grid">
            {bookmarkedTools.map(renderTool)}
          </div>
        </section>
      )}
      <section className="master-app-section">
        <h3>ALL APPS</h3>
        <div className="master-app-grid">{filteredTools.map(renderTool)}</div>
        {!filteredTools.length && (
          <p className="master-app-empty">No matching tools.</p>
        )}
      </section>
    </div>
  );
}
