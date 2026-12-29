import React, { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { zipSync, unzipSync } from "fflate";
import { save } from "./imageHelpers.js";
export default function ZipExtractor() {
  const [entries, setEntries] = useState([]),
    [selected, setSelected] = useState([]),
    [error, setError] = useState("");
  const input = useRef(null),
    archive = useRef(null);
  const load = async (file) => {
    try {
      const data = unzipSync(new Uint8Array(await file.arrayBuffer()));
      archive.current = data;
      const names = Object.keys(data);
      setEntries(names);
      setSelected(names);
      setError(names.length ? "" : "ZIP mein files nahi mili.");
    } catch {
      setEntries([]);
      setSelected([]);
      setError("ZIP open nahi hui ya file damaged hai.");
    }
  };
  const download = () => {
    try {
      const output = {};
      for (const name of selected)
        if (archive.current?.[name]) output[name] = archive.current[name];
      if (!Object.keys(output).length) return;
      save(
        new Blob([zipSync(output, { level: 0 })], { type: "application/zip" }),
        "extracted-files.zip",
      );
    } catch (cause) {
      setError(cause.message || "Files export nahi hui.");
    }
  };
  return (
    <section className="owner-panel module-card master-utility-page">
      <h2>Extract ZIP</h2>
      <p>Selected archive entries download ke liye ek nayi ZIP mein milengi.</p>
      <input
        ref={input}
        hidden
        type="file"
        accept=".zip,application/zip"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) load(file);
          e.target.value = "";
        }}
      />
      <button
        className="ow-btn secondary"
        onClick={() => input.current?.click()}
      >
        <Upload size={16} /> Choose ZIP
      </button>
      {entries.length > 0 && (
        <>
          <p>{entries.length} entries</p>
          <div className="master-zip-files">
            {entries.map((name) => (
              <label key={name}>
                <input
                  type="checkbox"
                  checked={selected.includes(name)}
                  onChange={(e) =>
                    setSelected((current) =>
                      e.target.checked
                        ? [...current, name]
                        : current.filter((item) => item !== name),
                    )
                  }
                />
                {name}
              </label>
            ))}
          </div>
          <div className="master-actions">
            <button
              className="ow-btn secondary"
              onClick={() => setSelected(entries)}
            >
              Select all
            </button>
            <button
              className="ow-btn primary"
              disabled={!selected.length}
              onClick={download}
            >
              Download selected
            </button>
          </div>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
