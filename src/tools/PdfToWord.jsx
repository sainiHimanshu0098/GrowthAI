import React, { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { Document, Packer, Paragraph, TextRun } from "docx";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { save } from "./imageHelpers.js";
export default function PdfToWord() {
  const [file, setFile] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const input = useRef(null);
  const convert = async () => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const pdfjs = await import("pdfjs-dist/build/pdf.mjs");
      pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
      const pdf = await pdfjs.getDocument({
          data: new Uint8Array(await file.arrayBuffer()),
        }).promise,
        children = [];
      for (let n = 1; n <= pdf.numPages; n++) {
        const page = await pdf.getPage(n),
          content = await page.getTextContent(),
          lines = content.items.map((item) => item.str).filter(Boolean);
        children.push(
          new Paragraph({
            children: [new TextRun({ text: "Page " + n, bold: true })],
          }),
        );
        children.push(new Paragraph(lines.join(" ")));
        if (n < pdf.numPages)
          children.push(new Paragraph({ pageBreakBefore: true, text: "" }));
      }
      await pdf.destroy();
      const doc = new Document({ sections: [{ children }] }),
        blob = await Packer.toBlob(doc);
      save(blob, file.name.replace(/\.pdf$/i, "") + "-text.docx");
    } catch (cause) {
      setError(cause.message || "PDF text DOCX mein convert nahi hua.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="owner-panel module-card master-utility-page">
      <h2>PDF to Word · text export</h2>
      <p>
        PDF ka readable text DOCX mein aayega. Original page layout, tables aur
        scanned-page OCR preserve nahi hote.
      </p>
      <input
        ref={input}
        hidden
        type="file"
        accept="application/pdf,.pdf"
        onChange={(e) => {
          setFile(e.target.files?.[0] || null);
          setError("");
          e.target.value = "";
        }}
      />
      <button
        className="ow-btn secondary"
        onClick={() => input.current?.click()}
      >
        <Upload size={16} /> Choose PDF
      </button>
      {file && (
        <p>
          {file.name} · {Math.ceil(file.size / 1024)} KB
        </p>
      )}
      <button
        className="ow-btn primary"
        disabled={!file || busy}
        onClick={convert}
      >
        {busy ? "Converting locally…" : "Convert text & save DOCX"}
      </button>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
