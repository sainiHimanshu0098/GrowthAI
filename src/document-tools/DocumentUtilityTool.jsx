import React, { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Download,
  FileImage,
  FilePlus2,
  FileText,
  RotateCcw,
  RotateCw,
  Upload,
} from "lucide-react";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { degrees, PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { printCanvasOnPage } from "../printCanvas";
import { pdfjs, safeName, saveBlob, kinds } from "./helpers.js";
import PdfBrightnessStudio from "./PdfBrightnessStudio.jsx";
export default function DocumentUtilityTool({ kind }) {
  const config = kinds[kind],
    inputRef = useRef(null),
    canvasRef = useRef(null);
  const [files, setFiles] = useState([]),
    [file, setFile] = useState(null),
    [pageCount, setPageCount] = useState(0),
    [page, setPage] = useState(1);
  const [ranges, setRanges] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const [targetKB, setTargetKB] = useState(50),
    [width, setWidth] = useState(1200),
    [height, setHeight] = useState(1600),
    [quality, setQuality] = useState(75);
  const [rotation, setRotation] = useState(0),
    [brightness, setBrightness] = useState(100),
    [contrast, setContrast] = useState(100),
    [pageSize, setPageSize] = useState("A4");
  const [idCopies, setIdCopies] = useState(1),
    [flipX, setFlipX] = useState(false),
    [watermarkImage, setWatermarkImage] = useState(null);
  const [watermark, setWatermark] = useState("COPY"),
    [watermarkOpacity, setWatermarkOpacity] = useState(30),
    [watermarkSize, setWatermarkSize] = useState(48),
    [watermarkPosition, setWatermarkPosition] = useState("center");
  const readPdfCount = async (selected) => {
    const pdfjsLib = await pdfjs();
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
    const doc = await pdfjsLib.getDocument({
      data: new Uint8Array(await selected.arrayBuffer()),
    }).promise;
    const count = doc.numPages;
    await doc.destroy();
    return count;
  };
  const loadFiles = async (selectedFiles) => {
    const chosen = Array.from(selectedFiles || []);
    if (!chosen.length) return;
    const tooLarge = chosen.find((item) => item.size > 100 * 1024 * 1024);
    if (tooLarge) {
      setError("Har file 100 MB ya usse chhoti honi chahiye.");
      return;
    }
    setError("");
    setMessage("");
    setBusy(true);
    try {
      if (config.multiple) {
        setFiles(chosen);
        setFile(null);
        setMessage(
          chosen.length + " files ready. Order set karke convert karein.",
        );
      } else {
        const selected = chosen[0];
        setFiles([]);
        setFile(selected);
        setPage(1);
        if (selected.type !== "application/pdf") {
          const preview = new Image();
          preview.onload = () => {
            setWidth(preview.naturalWidth);
            setHeight(preview.naturalHeight);
            URL.revokeObjectURL(preview.src);
          };
          preview.src = URL.createObjectURL(selected);
        }
        const count =
          selected.type === "application/pdf"
            ? await readPdfCount(selected)
            : 1;
        setPageCount(count);
        setRanges(
          kind === "pdf-cut-paste"
            ? Array.from({ length: count }, (_, index) => index + 1).join(",")
            : "1-" + count,
        );
        setMessage(count + " page" + (count === 1 ? "" : "s") + " ready.");
      }
    } catch (cause) {
      setError(cause.message || "File load nahi ho paayi.");
    } finally {
      setBusy(false);
    }
  };
  const moveFile = (index, direction) =>
    setFiles((current) => {
      const next = [...current],
        target = index + direction;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  const handleCombine = async () => {
    setBusy(true);
    setError("");
    try {
      const output = await PDFDocument.create();
      for (const item of files) {
        if (
          item.type === "application/pdf" ||
          item.name.toLowerCase().endsWith(".pdf")
        ) {
          const source = await PDFDocument.load(await item.arrayBuffer());
          const pages = await output.copyPages(source, source.getPageIndices());
          pages.forEach((pageItem) => output.addPage(pageItem));
        } else {
          const data = new Uint8Array(await item.arrayBuffer()),
            image =
              item.type === "image/png"
                ? await output.embedPng(data)
                : await output.embedJpg(data);
          const pageW = 595.28,
            pageH = 841.89,
            fit = Math.min(
              (pageW - 48) / image.width,
              (pageH - 48) / image.height,
            ),
            w = image.width * fit,
            h = image.height * fit;
          const outputPage = output.addPage([pageW, pageH]);
          outputPage.drawImage(image, {
            x: (pageW - w) / 2,
            y: (pageH - h) / 2,
            width: w,
            height: h,
          });
        }
      }
      saveBlob(
        new Blob([await output.save()], { type: "application/pdf" }),
        "combined-documents.pdf",
      );
      setMessage("Combined PDF save ho gaya.");
    } catch (cause) {
      setError(cause.message || "Files combine nahi hui.");
    } finally {
      setBusy(false);
    }
  };

  const parsePages = () => {
    if (!ranges.trim())
      return Array.from({ length: pageCount }, (_, index) => index);
    const chosen = new Set();
    for (const chunk of ranges
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean)) {
      const match = chunk.match(/^(\d+)\s*(?:-\s*(\d+))?$/);
      if (!match) continue;
      const first = Number(match[1]),
        last = Number(match[2] || match[1]);
      for (
        let index = Math.max(1, Math.min(first, last));
        index <= Math.min(pageCount, Math.max(first, last));
        index++
      )
        chosen.add(index - 1);
    }
    return [...chosen].sort((a, b) => a - b);
  };
  const splitPdf = async () => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const source = await PDFDocument.load(await file.arrayBuffer()),
        indices = parsePages();
      if (!indices.length)
        throw new Error("Valid page range likhein, jaise 1-3,5.");
      const output = await PDFDocument.create(),
        copied = await output.copyPages(source, indices);
      copied.forEach((item) => output.addPage(item));
      saveBlob(
        new Blob([await output.save()], { type: "application/pdf" }),
        safeName(file) + "-pages.pdf",
      );
      setMessage(indices.length + " selected pages save ho gaye.");
    } catch (cause) {
      setError(cause.message || "PDF split nahi hui.");
    } finally {
      setBusy(false);
    }
  };
  const cutPastePdf = async () => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const pages = ranges
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean)
        .map(Number);
      if (
        !pages.length ||
        pages.some((n) => !Number.isInteger(n) || n < 1 || n > pageCount)
      )
        throw new Error("Page order likhein, jaise 3,1,2.");
      const source = await PDFDocument.load(await file.arrayBuffer()),
        output = await PDFDocument.create();
      const copied = await output.copyPages(
        source,
        pages.map((n) => n - 1),
      );
      copied.forEach((item) => output.addPage(item));
      saveBlob(
        new Blob([await output.save()], { type: "application/pdf" }),
        safeName(file) + "-reordered.pdf",
      );
      setMessage("Selected order mein PDF save ho gayi.");
    } catch (cause) {
      setError(cause.message || "PDF pages reorder nahi hue.");
    } finally {
      setBusy(false);
    }
  };
  const watermarkPdf = async () => {
    if (!file || (!watermark.trim() && !watermarkImage)) return;
    setBusy(true);
    setError("");
    try {
      const pdf = await PDFDocument.load(await file.arrayBuffer()),
        font = await pdf.embedFont(StandardFonts.Helvetica);
      let image;
      if (watermarkImage) {
        const data = new Uint8Array(await watermarkImage.arrayBuffer());
        image =
          watermarkImage.type === "image/png"
            ? await pdf.embedPng(data)
            : await pdf.embedJpg(data);
      }
      for (const pageItem of pdf.getPages()) {
        const { width: w, height: h } = pageItem.getSize();
        if (image) {
          const drawW = Math.min(w * 0.35, image.width),
            drawH = (drawW * image.height) / image.width,
            x =
              watermarkPosition === "left"
                ? 25
                : watermarkPosition === "right"
                  ? w - drawW - 25
                  : (w - drawW) / 2,
            y =
              watermarkPosition === "top"
                ? h - drawH - 25
                : watermarkPosition === "bottom"
                  ? 25
                  : (h - drawH) / 2;
          pageItem.drawImage(image, {
            x,
            y,
            width: drawW,
            height: drawH,
            opacity: watermarkOpacity / 100,
            rotate: watermarkPosition === "center" ? degrees(-35) : degrees(0),
          });
        } else {
          const textWidth = font.widthOfTextAtSize(watermark, watermarkSize),
            x =
              watermarkPosition === "left"
                ? 35
                : watermarkPosition === "right"
                  ? Math.max(20, w - textWidth - 35)
                  : Math.max(20, (w - textWidth) / 2),
            y =
              watermarkPosition === "top"
                ? h - watermarkSize - 40
                : watermarkPosition === "bottom"
                  ? 35
                  : h / 2;
          pageItem.drawText(watermark, {
            x,
            y,
            size: watermarkSize,
            font,
            color: rgb(0.35, 0.35, 0.35),
            opacity: watermarkOpacity / 100,
            rotate: watermarkPosition === "center" ? degrees(-35) : degrees(0),
          });
        }
      }
      saveBlob(
        new Blob([await pdf.save()], { type: "application/pdf" }),
        safeName(file) + "-watermarked.pdf",
      );
      setMessage("Watermark ke saath PDF save ho gayi.");
    } catch (cause) {
      setError(cause.message || "Watermark apply nahi hua.");
    } finally {
      setBusy(false);
    }
  };
  const convertImages = async () => {
    if (!files.length) return;
    setBusy(true);
    setError("");
    try {
      const output = await PDFDocument.create();
      for (const item of files) {
        const data = new Uint8Array(await item.arrayBuffer()),
          embedded =
            item.type === "image/png"
              ? await output.embedPng(data)
              : await output.embedJpg(data);
        const pageW = pageSize === "A5" ? 419.53 : 595.28,
          pageH = pageSize === "A5" ? 595.28 : 841.89,
          fit = Math.min(
            (pageW - 36) / embedded.width,
            (pageH - 36) / embedded.height,
          ),
          w = embedded.width * fit,
          h = embedded.height * fit;
        output.addPage([pageW, pageH]).drawImage(embedded, {
          x: (pageW - w) / 2,
          y: (pageH - h) / 2,
          width: w,
          height: h,
        });
      }
      saveBlob(
        new Blob([await output.save()], { type: "application/pdf" }),
        "photos-" + pageSize.toLowerCase() + ".pdf",
      );
      setMessage("Photo PDF save ho gaya.");
    } catch (cause) {
      setError(cause.message || "PDF create nahi ho paayi.");
    } finally {
      setBusy(false);
    }
  };

  const renderCurrentPdfPage = async () => {
    if (!file || !canvasRef.current || file.type !== "application/pdf") return;
    const pdfjsLib = await pdfjs();
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
    const doc = await pdfjsLib.getDocument({
        data: new Uint8Array(await file.arrayBuffer()),
      }).promise,
      pageDoc = await doc.getPage(page);
    const scale =
        kind === "pdf-image" || kind === "pdf-photo-extract" ? 2 : 1.5,
      viewport = pageDoc.getViewport({ scale }),
      canvas = canvasRef.current;
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    await pageDoc.render({
      canvas,
      canvasContext: canvas.getContext("2d"),
      viewport,
    }).promise;
    await doc.destroy();
  };
  useEffect(() => {
    if (
      file?.type === "application/pdf" &&
      (kind === "pdf-image" ||
        kind === "pdf-photo-extract" ||
        kind === "pdf-brightness")
    )
      renderCurrentPdfPage().catch((cause) => setError(cause.message));
  }, [file, page, kind]);

  useEffect(() => {
    if (!file || file.type === "application/pdf" || !canvasRef.current) return;
    const url = URL.createObjectURL(file),
      image = new Image();
    image.onload = () => {
      const canvas = canvasRef.current,
        ctx = canvas.getContext("2d"),
        swapped = Math.abs(rotation) % 180 === 90;
      const outW = swapped ? image.height : image.width,
        outH = swapped ? image.width : image.height;
      canvas.width = outW;
      canvas.height = outH;
      ctx.save();
      ctx.translate(outW / 2, outH / 2);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.scale(flipX ? -1 : 1, 1);
      ctx.filter =
        "brightness(" + brightness + "%) contrast(" + contrast + "%)";
      ctx.drawImage(image, -image.width / 2, -image.height / 2);
      ctx.restore();
      URL.revokeObjectURL(url);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      setError("Image open nahi ho paayi.");
    };
    image.src = url;
  }, [file, rotation, brightness, contrast, flipX]);

  const savePageImage = () => {
    if (!canvasRef.current) return;
    const source = canvasRef.current,
      output = document.createElement("canvas");
    output.width = source.width;
    output.height = source.height;
    const ctx = output.getContext("2d");
    ctx.filter =
      kind === "pdf-brightness"
        ? "brightness(" + brightness + "%) contrast(" + contrast + "%)"
        : "none";
    ctx.drawImage(source, 0, 0);
    output.toBlob(
      (blob) => {
        if (blob) saveBlob(blob, safeName(file) + "-page-" + page + ".jpg");
      },
      "image/jpeg",
      quality / 100,
    );
  };
  const exportEditedImage = () => {
    if (!canvasRef.current) return;
    if (kind === "image-resize") {
      const canvas = canvasRef.current,
        out = document.createElement("canvas");
      out.width = Math.max(1, Number(width));
      out.height = Math.max(1, Number(height));
      out.getContext("2d").drawImage(canvas, 0, 0, out.width, out.height);
      let lo = 0.05,
        hi = 0.98,
        best = null,
        tries = 0;
      const find = () =>
        out.toBlob(
          (blob) => {
            if (!blob) {
              setError("Image resize nahi ho paayi.");
              return;
            }
            if (blob.size <= Number(targetKB) * 1024 || tries >= 9) {
              saveBlob(blob, safeName(file) + "-" + targetKB + "kb.jpg");
              setMessage("Final size " + Math.round(blob.size / 1024) + " KB.");
              return;
            }
            best = blob;
            const q = (lo + hi) / 2;
            tries++;
            if (blob.size > Number(targetKB) * 1024) hi = q;
            else lo = q;
            out.toBlob(
              (next) => {
                if (next && next.size <= Number(targetKB) * 1024) best = next;
                find();
              },
              "image/jpeg",
              q,
            );
          },
          "image/jpeg",
          hi,
        );
      find();
      return;
    }
    if (kind === "photo-edit") {
      const source = canvasRef.current,
        cropW = Math.max(1, Math.min(source.width, Number(width))),
        cropH = Math.max(1, Math.min(source.height, Number(height))),
        left = Math.round((source.width - cropW) / 2),
        top = Math.round((source.height - cropH) / 2),
        output = document.createElement("canvas");
      output.width = cropW;
      output.height = cropH;
      output
        .getContext("2d")
        .drawImage(source, left, top, cropW, cropH, 0, 0, cropW, cropH);
      output.toBlob(
        (blob) => {
          if (blob) saveBlob(blob, safeName(file) + "-edited.jpg");
        },
        "image/jpeg",
        quality / 100,
      );
      return;
    }
    canvasRef.current.toBlob(
      (blob) => {
        if (blob) saveBlob(blob, safeName(file) + "-edited.jpg");
      },
      "image/jpeg",
      quality / 100,
    );
  };
  const compressPdf = async () => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const pdfjsLib = await pdfjs();
      pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
      const input = await pdfjsLib.getDocument({
          data: new Uint8Array(await file.arrayBuffer()),
        }).promise,
        output = await PDFDocument.create();
      for (let number = 1; number <= input.numPages; number++) {
        const pageDoc = await input.getPage(number),
          viewport = pageDoc.getViewport({ scale: 1.5 }),
          canvas = document.createElement("canvas");
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        await pageDoc.render({
          canvas,
          canvasContext: canvas.getContext("2d"),
          viewport,
        }).promise;
        const blob = await new Promise((resolve) =>
          canvas.toBlob(resolve, "image/jpeg", quality / 100),
        );
        if (!blob) throw new Error("Page image export failed.");
        const embedded = await output.embedJpg(
            new Uint8Array(await blob.arrayBuffer()),
          ),
          size = pageDoc.getViewport({ scale: 1 });
        const pdfPage = output.addPage([size.width * 0.75, size.height * 0.75]);
        pdfPage.drawImage(embedded, {
          x: 0,
          y: 0,
          width: pdfPage.getWidth(),
          height: pdfPage.getHeight(),
        });
      }
      await input.destroy();
      saveBlob(
        new Blob([await output.save()], { type: "application/pdf" }),
        safeName(file) + "-compressed.pdf",
      );
      setMessage("Compressed PDF save ho gayi.");
    } catch (cause) {
      setError(cause.message || "PDF compress nahi ho paayi.");
    } finally {
      setBusy(false);
    }
  };
  const exportBrightenedPdf = async () => {
    if (!file || file.type !== "application/pdf") return;
    setBusy(true);
    setError("");
    try {
      const pdfjsLib = await pdfjs();
      pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
      const input = await pdfjsLib.getDocument({
          data: new Uint8Array(await file.arrayBuffer()),
        }).promise,
        output = await PDFDocument.create();
      for (let number = 1; number <= input.numPages; number++) {
        const pageDoc = await input.getPage(number),
          viewport = pageDoc.getViewport({ scale: 1.5 }),
          canvas = document.createElement("canvas");
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        await pageDoc.render({
          canvas,
          canvasContext: canvas.getContext("2d"),
          viewport,
        }).promise;
        const enhanced = document.createElement("canvas");
        enhanced.width = canvas.width;
        enhanced.height = canvas.height;
        const context = enhanced.getContext("2d");
        context.filter =
          "brightness(" + brightness + "%) contrast(" + contrast + "%)";
        context.drawImage(canvas, 0, 0);
        const blob = await new Promise((resolve) =>
          enhanced.toBlob(resolve, "image/jpeg", quality / 100),
        );
        if (!blob) throw new Error("Page image export failed.");
        const embedded = await output.embedJpg(
            new Uint8Array(await blob.arrayBuffer()),
          ),
          size = pageDoc.getViewport({ scale: 1 });
        const pdfPage = output.addPage([size.width * 0.75, size.height * 0.75]);
        pdfPage.drawImage(embedded, {
          x: 0,
          y: 0,
          width: pdfPage.getWidth(),
          height: pdfPage.getHeight(),
        });
      }
      await input.destroy();
      saveBlob(
        new Blob([await output.save()], { type: "application/pdf" }),
        safeName(file) + "-brightened.pdf",
      );
      setMessage("Brightened PDF save ho gayi.");
    } catch (cause) {
      setError(cause.message || "PDF brightness apply nahi ho paayi.");
    } finally {
      setBusy(false);
    }
  };
  const drawIdSheet = async () => {
    if (kind !== "id-print" || !files.length || !canvasRef.current)
      return false;
    const canvas = canvasRef.current,
      ctx = canvas.getContext("2d");
    canvas.width = 2480;
    canvas.height = 3508;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const loaded = await Promise.all(
      files.slice(0, 2).map(
        (item) =>
          new Promise((resolve, reject) => {
            const url = URL.createObjectURL(item),
              image = new Image();
            image.onload = () => {
              URL.revokeObjectURL(url);
              resolve(image);
            };
            image.onerror = () => {
              URL.revokeObjectURL(url);
              reject(new Error("ID image open nahi hui."));
            };
            image.src = url;
          }),
      ),
    );
    const cardW = Math.round((85.6 / 25.4) * 300),
      cardH = Math.round((54 / 25.4) * 300),
      gapX = 50,
      gapY = 80,
      rows = idCopies;
    const rowW = loaded.length * cardW + (loaded.length - 1) * gapX,
      totalH = rows * cardH + (rows - 1) * gapY;
    if (totalH > canvas.height - 100 || rowW > canvas.width - 100) {
      setError("Copies A4 par fit nahi ho rahi. Copy count kam karein.");
      return false;
    }
    for (let row = 0; row < rows; row++)
      for (let side = 0; side < loaded.length; side++) {
        const x = (canvas.width - rowW) / 2 + side * (cardW + gapX),
          y = (canvas.height - totalH) / 2 + row * (cardH + gapY);
        ctx.drawImage(loaded[side], x, y, cardW, cardH);
        ctx.strokeStyle = "#777";
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, cardW, cardH);
      }
    setError("");
    return true;
  };
  const saveIdSheet = async () => {
    if (!(await drawIdSheet())) return;
    const canvas = canvasRef.current;
    canvas.toBlob((blob) => {
      if (blob) saveBlob(blob, "id-front-back-a4.png");
    }, "image/png");
  };
  const exportIdPdf = async () => {
    if (!(await drawIdSheet())) return;
    const blob = await new Promise((resolve) =>
      canvasRef.current.toBlob(resolve, "image/jpeg", 0.95),
    );
    if (!blob) return;
    const output = await PDFDocument.create(),
      image = await output.embedJpg(new Uint8Array(await blob.arrayBuffer())),
      pageItem = output.addPage([595.28, 841.89]);
    pageItem.drawImage(image, {
      x: 0,
      y: 0,
      width: pageItem.getWidth(),
      height: pageItem.getHeight(),
    });
    saveBlob(
      new Blob([await output.save()], { type: "application/pdf" }),
      "id-front-back-a4.pdf",
    );
  };

  if (kind === "pdf-brightness") return <PdfBrightnessStudio config={config} />;

  return (
    <section className="owner-panel module-card master-utility-page">
      <div className="master-tool-heading">
        <span>
          <FileText size={22} />
        </span>
        <div>
          <h2>{config.title}</h2>
          <p>{config.description}</p>
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        hidden
        accept={config.accept}
        multiple={Boolean(config.multiple)}
        onChange={(event) => {
          loadFiles(event.target.files);
          event.target.value = "";
        }}
      />
      <button
        type="button"
        className="ow-btn primary"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
      >
        <Upload size={16} /> Choose {config.multiple ? "files" : "file"}
      </button>
      {files.length > 0 && (
        <div className="master-utility-file-list">
          {files.map((item, index) => (
            <div key={item.name + item.size + index}>
              <FileImage size={16} />
              <span>{item.name}</span>
              {config.multiple && (
                <>
                  <button
                    type="button"
                    aria-label="Move up"
                    disabled={!index}
                    onClick={() => moveFile(index, -1)}
                  >
                    <ArrowUp size={15} />
                  </button>
                  <button
                    type="button"
                    aria-label="Move down"
                    disabled={index === files.length - 1}
                    onClick={() => moveFile(index, 1)}
                  >
                    <ArrowDown size={15} />
                  </button>
                </>
              )}
            </div>
          ))}
        </div>
      )}
      {(file || files.length > 0) && kind !== "id-print" && (
        <button
          type="button"
          className="ow-btn secondary"
          onClick={() => {
            setFile(null);
            setFiles([]);
            setPageCount(0);
            setPage(1);
            setRanges("");
            setError("");
            setMessage("");
          }}
        >
          Clear selected files
        </button>
      )}
      {kind === "id-print" && files.length > 0 && (
        <div className="master-utility-controls">
          <p>
            First image front, second image back. Card print dimensions: 85.6 ×
            54 mm.
          </p>
          <label>
            Copies of front/back pair
            <input
              type="number"
              min="1"
              max="4"
              value={idCopies}
              onChange={(event) =>
                setIdCopies(
                  Math.max(1, Math.min(4, Number(event.target.value) || 1)),
                )
              }
            />
          </label>
          <canvas
            className="master-utility-preview master-id-preview"
            ref={canvasRef}
          />
          <div className="master-actions">
            <button className="ow-btn secondary" onClick={saveIdSheet}>
              <Download size={16} /> Save A4 image
            </button>
            <button className="ow-btn secondary" onClick={exportIdPdf}>
              <FileText size={16} /> Save A4 PDF
            </button>
            <button
              className="ow-btn primary"
              onClick={async () => {
                if (
                  (await drawIdSheet()) &&
                  !printCanvasOnPage(canvasRef.current, 210, 297)
                )
                  setError(
                    "Print popup block ho gaya. Browser pop-ups allow karke dobara try karein.",
                  );
              }}
            >
              Print A4
            </button>
          </div>
        </div>
      )}
      {file && (
        <div className="master-utility-controls">
          <p>
            <b>{file.name}</b> ·{" "}
            {file.type === "application/pdf"
              ? pageCount + " pages"
              : Math.round(file.size / 1024) + " KB"}
          </p>
          {kind === "pdf-split" && (
            <>
              <label>
                Pages to extract{" "}
                <input
                  value={ranges}
                  onChange={(event) => setRanges(event.target.value)}
                  placeholder="1-3,5"
                />
              </label>
              <p className="owner-hint">
                Example: 1-3,5. Blank page ranges are set to all pages.
              </p>
              <div className="master-actions">
                <button
                  className="ow-btn secondary"
                  onClick={() => setRanges("1-" + pageCount)}
                >
                  Select all
                </button>
                <button
                  className="ow-btn secondary"
                  onClick={() =>
                    setRanges(
                      Array.from(
                        { length: Math.ceil(pageCount / 2) },
                        (_, i) => i * 2 + 1,
                      ).join(","),
                    )
                  }
                >
                  Odd pages
                </button>
                <button
                  className="ow-btn secondary"
                  onClick={() =>
                    setRanges(
                      Array.from(
                        { length: Math.floor(pageCount / 2) },
                        (_, i) => i * 2 + 2,
                      ).join(","),
                    )
                  }
                >
                  Even pages
                </button>
                <button
                  className="ow-btn primary"
                  disabled={busy}
                  onClick={splitPdf}
                >
                  Extract pages
                </button>
              </div>
            </>
          )}
          {kind === "pdf-cut-paste" && (
            <>
              <label>
                New page order{" "}
                <input
                  value={ranges}
                  onChange={(event) => setRanges(event.target.value)}
                  placeholder="3,1,2"
                />
              </label>
              <p>
                PDF has {pageCount} pages. Use comma-separated page numbers;
                repeats make copies.
              </p>
              <button
                className="ow-btn primary"
                disabled={busy}
                onClick={cutPastePdf}
              >
                Create reordered PDF
              </button>
            </>
          )}
          {kind === "pdf-watermark" && (
            <>
              <div className="master-utility-fields">
                <label>
                  Watermark text
                  <input
                    value={watermark}
                    maxLength="100"
                    onChange={(event) => setWatermark(event.target.value)}
                  />
                </label>
                <label>
                  Optional PNG/JPG image
                  <input
                    type="file"
                    accept="image/png,image/jpeg"
                    onChange={(event) =>
                      setWatermarkImage(event.target.files?.[0] || null)
                    }
                  />
                </label>
                <label>
                  Position
                  <select
                    value={watermarkPosition}
                    onChange={(event) =>
                      setWatermarkPosition(event.target.value)
                    }
                  >
                    <option value="center">Center diagonal</option>
                    <option value="top">Top</option>
                    <option value="bottom">Bottom</option>
                    <option value="left">Left</option>
                    <option value="right">Right</option>
                  </select>
                </label>
                <label>
                  Text size · {watermarkSize}
                  <input
                    type="range"
                    min="12"
                    max="100"
                    value={watermarkSize}
                    onChange={(event) =>
                      setWatermarkSize(Number(event.target.value))
                    }
                  />
                </label>
                <label>
                  Opacity · {watermarkOpacity}%
                  <input
                    type="range"
                    min="5"
                    max="100"
                    value={watermarkOpacity}
                    onChange={(event) =>
                      setWatermarkOpacity(Number(event.target.value))
                    }
                  />
                </label>
              </div>
              <button
                className="ow-btn primary"
                disabled={busy || (!watermark.trim() && !watermarkImage)}
                onClick={watermarkPdf}
              >
                Apply & save PDF
              </button>
            </>
          )}
          {(kind === "pdf-image" ||
            kind === "pdf-photo-extract" ||
            kind === "pdf-brightness") && (
            <>
              <div className="master-actions">
                <button
                  className="ow-btn secondary"
                  disabled={page <= 1}
                  onClick={() => setPage((value) => value - 1)}
                >
                  Previous
                </button>
                <span>
                  Page {page} of {pageCount}
                </span>
                <button
                  className="ow-btn secondary"
                  disabled={page >= pageCount}
                  onClick={() => setPage((value) => value + 1)}
                >
                  Next
                </button>
              </div>
              <canvas
                className="master-utility-preview"
                ref={canvasRef}
                style={
                  kind === "pdf-brightness"
                    ? {
                        filter:
                          "brightness(" +
                          brightness +
                          "%) contrast(" +
                          contrast +
                          "%)",
                      }
                    : undefined
                }
              />
              {kind === "pdf-image" || kind === "pdf-photo-extract" ? (
                <button className="ow-btn primary" onClick={savePageImage}>
                  <Download size={16} /> Save page as JPG
                </button>
              ) : (
                <>
                  <div className="master-utility-fields">
                    <label>
                      Brightness {brightness}%
                      <input
                        type="range"
                        min="50"
                        max="180"
                        value={brightness}
                        onChange={(event) =>
                          setBrightness(Number(event.target.value))
                        }
                      />
                    </label>
                    <label>
                      Contrast {contrast}%
                      <input
                        type="range"
                        min="50"
                        max="180"
                        value={contrast}
                        onChange={(event) =>
                          setContrast(Number(event.target.value))
                        }
                      />
                    </label>
                  </div>
                  <div className="master-actions">
                    <button
                      className="ow-btn secondary"
                      onClick={savePageImage}
                    >
                      <Download size={16} /> Save page as JPG
                    </button>
                    <button
                      className="ow-btn primary"
                      disabled={busy}
                      onClick={exportBrightenedPdf}
                    >
                      <Download size={16} /> Save brightened PDF
                    </button>
                  </div>
                </>
              )}
            </>
          )}
          {kind === "image-resize" && (
            <>
              <div className="master-utility-fields">
                <label>
                  Target size (KB)
                  <input
                    type="number"
                    min="5"
                    max="2000"
                    value={targetKB}
                    onChange={(event) =>
                      setTargetKB(Math.max(5, Number(event.target.value)))
                    }
                  />
                </label>
                <label>
                  Width (px)
                  <input
                    type="number"
                    min="50"
                    max="8000"
                    value={width}
                    onChange={(event) => setWidth(Number(event.target.value))}
                  />
                </label>
                <label>
                  Height (px)
                  <input
                    type="number"
                    min="50"
                    max="8000"
                    value={height}
                    onChange={(event) => setHeight(Number(event.target.value))}
                  />
                </label>
              </div>
              <div className="master-actions">
                {[20, 50, 100, 200].map((value) => (
                  <button
                    key={value}
                    className="ow-btn secondary"
                    onClick={() => setTargetKB(value)}
                  >
                    {value} KB
                  </button>
                ))}
                <button className="ow-btn primary" onClick={exportEditedImage}>
                  Resize & save JPG
                </button>
              </div>
              <canvas className="master-utility-preview" ref={canvasRef} />
            </>
          )}
          {kind === "pdf-compress" && (
            <>
              <label>
                JPEG quality{" "}
                <input
                  type="range"
                  min="25"
                  max="92"
                  value={quality}
                  onChange={(event) => setQuality(Number(event.target.value))}
                />
                {quality}%
              </label>
              <p className="owner-hint">
                PDF ko JPG pages mein convert karta hai. Low quality se file
                chhoti ho sakti hai aur PDF text selectable nahi rahega.
              </p>
              <button
                className="ow-btn primary"
                disabled={busy}
                onClick={compressPdf}
              >
                <Download size={16} /> Compress & save PDF
              </button>
            </>
          )}
          {(kind === "photo-edit" ||
            (kind === "pdf-brightness" && file.type !== "application/pdf")) && (
            <>
              <canvas className="master-utility-preview" ref={canvasRef} />
              <div className="master-utility-fields">
                <label>
                  Brightness {brightness}%
                  <input
                    type="range"
                    min="50"
                    max="180"
                    value={brightness}
                    onChange={(event) =>
                      setBrightness(Number(event.target.value))
                    }
                  />
                </label>
                <label>
                  Contrast {contrast}%
                  <input
                    type="range"
                    min="50"
                    max="180"
                    value={contrast}
                    onChange={(event) =>
                      setContrast(Number(event.target.value))
                    }
                  />
                </label>
                {kind === "photo-edit" && (
                  <>
                    <label>
                      Crop width (px)
                      <input
                        type="number"
                        min="50"
                        max="8000"
                        value={width}
                        onChange={(event) =>
                          setWidth(Number(event.target.value))
                        }
                      />
                    </label>
                    <label>
                      Crop height (px)
                      <input
                        type="number"
                        min="50"
                        max="8000"
                        value={height}
                        onChange={(event) =>
                          setHeight(Number(event.target.value))
                        }
                      />
                    </label>
                  </>
                )}
              </div>
              <div className="master-actions">
                {kind === "photo-edit" && (
                  <>
                    <button
                      className="ow-btn secondary"
                      onClick={() => setRotation((value) => value - 90)}
                    >
                      <RotateCcw size={16} /> Rotate left
                    </button>
                    <button
                      className="ow-btn secondary"
                      onClick={() => setRotation((value) => value + 90)}
                    >
                      <RotateCw size={16} /> Rotate right
                    </button>
                    <button
                      className="ow-btn secondary"
                      onClick={() => setFlipX((value) => !value)}
                    >
                      Flip horizontal
                    </button>
                  </>
                )}
                <button
                  className="ow-btn secondary"
                  onClick={() => {
                    setRotation(0);
                    setBrightness(100);
                    setContrast(100);
                    setFlipX(false);
                  }}
                >
                  <RotateCcw size={16} /> Reset
                </button>
                <button className="ow-btn primary" onClick={exportEditedImage}>
                  <Download size={16} /> Save JPG
                </button>
              </div>
            </>
          )}
        </div>
      )}
      {kind === "pdf-merge" && files.length > 0 && (
        <button
          className="ow-btn primary"
          disabled={busy}
          onClick={handleCombine}
        >
          <FilePlus2 size={16} /> Combine in this order
        </button>
      )}
      {kind === "image-pdf" && files.length > 0 && (
        <>
          <label>
            PDF page size
            <select
              value={pageSize}
              onChange={(event) => setPageSize(event.target.value)}
            >
              <option>A4</option>
              <option>A5</option>
            </select>
          </label>
          <button
            className="ow-btn primary"
            disabled={busy}
            onClick={convertImages}
          >
            <FilePlus2 size={16} /> Create PDF
          </button>
        </>
      )}
      {busy && (
        <p role="status" className="owner-hint">
          Processing locally…
        </p>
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
    </section>
  );
}
