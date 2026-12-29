import React, { useEffect, useState } from "react";
import { Check, Globe } from "lucide-react";
import { api } from "../shared/helpers.js";
export default function AdminCustomerPage({ notify }) {
  const [data, setData] = useState({
      eyebrow: "YOUR LOCAL PRINT COUNTER",
      title: "Start a print order",
      intro: "Upload your document, choose print options, and see your total.",
      uploadHelp: "PDF, DOC, DOCX, JPG, JPEG, PNG · Up to 200 MB each",
    }),
    [saving, setSaving] = useState(false);
  useEffect(() => {
    api("/admin/customer-page")
      .then(setData)
      .catch((error) => notify(error.message));
  }, []);
  const update = (key, value) =>
    setData((current) => ({ ...current, [key]: value }));
  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const next = await api("/admin/customer-page", {
        method: "PATCH",
        body: JSON.stringify(data),
      });
      setData(next);
      notify(
        "Customer page content saved. Refresh the customer page to see changes.",
      );
    } catch (error) {
      notify(error.message);
    } finally {
      setSaving(false);
    }
  };
  return (
    <section className="panel jobs-panel admin-settings-panel">
      <div className="panel-head">
        <div>
          <h2>Customer page content</h2>
          <p>Edit the customer upload page from your admin workspace.</p>
        </div>
        <span className="admin-badge">
          <Globe size={14} /> Public page
        </span>
      </div>
      <form className="admin-settings-form" onSubmit={save}>
        <label>
          <span>Eyebrow text</span>
          <input
            value={data.eyebrow}
            maxLength="60"
            onChange={(event) => update("eyebrow", event.target.value)}
          />
        </label>
        <label>
          <span>Main heading</span>
          <input
            value={data.title}
            maxLength="100"
            onChange={(event) => update("title", event.target.value)}
          />
        </label>
        <label>
          <span>Intro text</span>
          <textarea
            rows="3"
            maxLength="200"
            value={data.intro}
            onChange={(event) => update("intro", event.target.value)}
          />
        </label>
        <label>
          <span>Upload guidance</span>
          <input
            value={data.uploadHelp}
            maxLength="140"
            onChange={(event) => update("uploadHelp", event.target.value)}
          />
          <small>
            This text appears below the customer upload box. The actual allowed
            file types and size limits still follow shop settings.
          </small>
        </label>
        <div className="admin-customer-preview">
          <span className="eyebrow">LIVE COPY PREVIEW</span>
          <h3>{data.title || "Customer print page"}</h3>
          <p>{data.intro}</p>
          <small>{data.uploadHelp}</small>
        </div>
        <div className="admin-settings-footer">
          <span>
            Each shop’s name, address, prices, and QR remain controlled by its
            owner.
          </span>
          <button className="btn dark" disabled={saving}>
            {saving ? "Saving…" : "Save customer page"} <Check size={15} />
          </button>
        </div>
      </form>
    </section>
  );
}
