import React, { useRef, useState } from "react";
import { Download, FileText } from "lucide-react";
import { zipSync } from "fflate";
import { save } from "./imageHelpers.js";
export default function ZipCreator() {
  const [files, setFiles] = useState([]),
    [archiveName, setArchiveName] = useState("growthai_documents.zip"),
    [compression, setCompression] = useState("6"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [dragging, setDragging] = useState(false);
  const input = useRef(null),
    folderInput = useRef(null);
  const addFiles = (incoming) => {
    const chosen = Array.from(incoming || []);
    if (!chosen.length) return;
    setFiles((current) => {
      const seen = new Set(
        current.map((file) => file.webkitRelativePath || file.name),
      );
      return [
        ...current,
        ...chosen.filter((file) => {
          const key = file.webkitRelativePath || file.name;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        }),
      ];
    });
    setError("");
  };
  const create = async () => {
    if (!files.length) return;
    setBusy(true);
    setError("");
    try {
      const entries = {};
      for (const file of files)
        entries[(file.webkitRelativePath || file.name).replace(/^\/+/, "")] =
          new Uint8Array(await file.arrayBuffer());
      const outputName =
        (archiveName.trim() || "growthai_documents").replace(/\.zip$/i, "") +
        ".zip";
      save(
        new Blob([zipSync(entries, { level: Number(compression) })], {
          type: "application/zip",
        }),
        outputName,
      );
    } catch (cause) {
      setError(cause.message || "ZIP create nahi hui.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="zip-creator-page">
      <section className="owner-panel module-card zip-creator-card">
        <input
          ref={input}
          hidden
          type="file"
          multiple
          onChange={(event) => {
            addFiles(event.target.files);
            event.target.value = "";
          }}
        />
        <input
          ref={folderInput}
          hidden
          type="file"
          multiple
          webkitdirectory=""
          directory=""
          onChange={(event) => {
            addFiles(event.target.files);
            event.target.value = "";
          }}
        />
        <div
          className={"zip-dropzone" + (dragging ? " dragging" : "")}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            addFiles(event.dataTransfer.files);
          }}
          onPaste={(event) => {
            const pasted = Array.from(event.clipboardData?.files || []);
            if (pasted.length) {
              event.preventDefault();
              addFiles(pasted);
            }
          }}
          tabIndex={0}
          role="button"
          aria-label="Drop files here or select files"
        >
          <span className="zip-drop-icon">
            <FileText size={24} />
          </span>
          <h2>Click or Drag & Drop Files to Bundle into ZIP</h2>
          <p>Any file type · folders keep their directory structure</p>
          <div>
            <button
              className="ow-btn primary"
              type="button"
              onClick={() => input.current?.click()}
            >
              ＋ Select Files
            </button>
            <button
              className="ow-btn secondary"
              type="button"
              onClick={() => folderInput.current?.click()}
            >
              ▣ Select Folder
            </button>
          </div>
        </div>
        {files.length > 0 && (
          <div className="zip-selected-files">
            <div>
              <b>
                {files.length} file{files.length === 1 ? "" : "s"} selected
              </b>
              <button type="button" onClick={() => setFiles([])}>
                Clear all
              </button>
            </div>
            {files.map((file) => (
              <div key={(file.webkitRelativePath || file.name) + file.size}>
                <span>{file.webkitRelativePath || file.name}</span>
                <small>
                  {(file.size / 1024).toFixed(file.size < 1024 * 1024 ? 1 : 0)}{" "}
                  KB
                </small>
                <button
                  type="button"
                  aria-label={"Remove " + file.name}
                  onClick={() =>
                    setFiles((current) =>
                      current.filter((item) => item !== file),
                    )
                  }
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
        <div className="zip-settings">
          <label>
            ZIP Archive Name
            <input
              value={archiveName}
              onChange={(event) => setArchiveName(event.target.value)}
            />
          </label>
          <label>
            Compression Mode
            <select
              value={compression}
              onChange={(event) => setCompression(event.target.value)}
            >
              <option value="6">Standard (Balanced Speed & Size)</option>
              <option value="9">Maximum Compression (Smallest Size)</option>
              <option value="0">Fast Store (No Compression - Instant)</option>
            </select>
          </label>
        </div>
        <button
          className="ow-btn primary zip-create-button"
          disabled={!files.length || busy}
          onClick={create}
        >
          <Download size={16} />{" "}
          {busy
            ? "Creating ZIP…"
            : `Create & Download ZIP${files.length ? ` · ${files.length} files` : ""}`}
        </button>
        {error && (
          <p className="master-tool-error" role="alert">
            {error}
          </p>
        )}
      </section>
      <div className="zip-benefits">
        <article>
          <b>◈ &nbsp;100% Private</b>
          <span>Processed in browser memory.</span>
        </article>
        <article>
          <b>ϟ &nbsp;Instant Bundling</b>
          <span>Client-side ZIP creation.</span>
        </article>
        <article>
          <b>▣ &nbsp;Folder Hierarchy</b>
          <span>Folder paths are preserved.</span>
        </article>
      </div>
    </div>
  );
}
