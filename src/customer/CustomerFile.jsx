import React, { useEffect, useRef, useState } from "react";
import { FileText, Trash2 } from "lucide-react";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
export default function CustomerFile({ file, onRange, onRemove }) {
  const canvasRef = useRef(null);
  const [previewPage, setPreviewPage] = useState(1);
  useEffect(() => {
    let live = true;
    if (!file.preview)
      return () => {
        live = false;
      };
    let task;
    import("pdfjs-dist/build/pdf.mjs")
      .then((pdfjs) => {
        pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
        return file.preview
          .arrayBuffer()
          .then(
            (buffer) =>
              pdfjs.getDocument({ data: new Uint8Array(buffer) }).promise,
          );
      })
      .then(async (document) => {
        if (!live) return;
        const page = await document.getPage(
          Math.min(previewPage, document.numPages),
        );
        const viewport = page.getViewport({ scale: 0.32 });
        const canvas = canvasRef.current;
        if (!canvas || !live) return;
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        task = page.render({
          canvasContext: canvas.getContext("2d"),
          viewport,
        });
        await task.promise;
        await document.destroy();
      })
      .catch(() => {});
    return () => {
      live = false;
      task?.cancel?.();
    };
  }, [file.preview, previewPage]);
  return (
    <article className="customer-file-card">
      <div className="customer-file-preview">
        {file.preview ? (
          <>
            <canvas
              ref={canvasRef}
              aria-label={`Page ${previewPage} preview of ${file.name}`}
            />
            {file.pages > 1 && (
              <div className="preview-controls">
                <button
                  type="button"
                  aria-label="Preview previous PDF page"
                  disabled={previewPage <= 1}
                  onClick={() => setPreviewPage((page) => page - 1)}
                >
                  ‹
                </button>
                <span>
                  {previewPage} / {file.pages}
                </span>
                <button
                  type="button"
                  aria-label="Preview next PDF page"
                  disabled={previewPage >= file.pages}
                  onClick={() => setPreviewPage((page) => page + 1)}
                >
                  ›
                </button>
              </div>
            )}
          </>
        ) : (
          <FileText size={22} />
        )}
      </div>
      <div className="customer-file-info">
        <b>{file.name}</b>
        <small>
          {(file.size / 1024 / 1024).toFixed(2)} MB · {file.pages}{" "}
          {file.pages === 1 ? "page" : "pages"}
        </small>
        {file.pages > 1 && (
          <label>
            Pages to print
            <input
              value={file.range}
              placeholder={`All pages (1–${file.pages})`}
              onChange={(event) => onRange(file.id, event.target.value)}
              aria-label={`Pages to print from ${file.name}`}
            />
            <small>Example: 1-4, 7</small>
          </label>
        )}
      </div>
      <button
        className="remove-file"
        type="button"
        onClick={() => onRemove(file)}
        aria-label={`Remove ${file.name}`}
      >
        <Trash2 size={17} />
      </button>
    </article>
  );
}
