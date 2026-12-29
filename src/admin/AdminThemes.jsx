import React, { useEffect, useState } from "react";
import { Check, Sparkles } from "lucide-react";
import { api } from "../shared/helpers.js";
export default function AdminThemes({ notify }) {
  const [design, setDesign] = useState("classic"),
    [saving, setSaving] = useState(false);
  useEffect(() => {
    api("/admin/theme")
      .then((data) => setDesign(data.design || "classic"))
      .catch((error) => notify(error.message));
  }, []);
  const designs = [
    [
      "classic",
      "Classic counter",
      "Balanced two-column order form with a clear summary card.",
    ],
    [
      "counter",
      "Counter first",
      "Order total and payment card take priority on the right.",
    ],
    [
      "editorial",
      "Paper editorial",
      "Large typography, generous paper-like spacing, and quiet panels.",
    ],
    [
      "bold",
      "Bold workspace",
      "Compact panels, stronger section hierarchy, and prominent actions.",
    ],
  ];
  const save = async () => {
    setSaving(true);
    try {
      const data = await api("/admin/theme", {
        method: "PATCH",
        body: JSON.stringify({ design }),
      });
      setDesign(data.design);
      localStorage.setItem("growthai-page-design", data.design);
      window.dispatchEvent(
        new CustomEvent("growthai:page-design", { detail: data.design }),
      );
      notify("Page design applied to owner and customer pages.");
    } catch (error) {
      notify(error.message);
    } finally {
      setSaving(false);
    }
  };
  return (
    <section className="panel jobs-panel">
      <div className="panel-head">
        <div>
          <h2>Page design styles</h2>
          <p>
            Choose a layout and visual structure for the shop workspace and
            customer order page.
          </p>
        </div>
        <span className="admin-badge">
          <Sparkles size={14} /> Design studio
        </span>
      </div>
      <div className="theme-choice-grid design-choice-grid">
        {designs.map(([id, name, description]) => (
          <button
            type="button"
            key={id}
            className={
              "theme-choice design-choice design-" +
              id +
              (design === id ? " selected" : "")
            }
            onClick={() => setDesign(id)}
          >
            <span className="design-preview">
              <i />
              <i />
              <i />
              <i />
            </span>
            <b>{name}</b>
            <small>{description}</small>
            <span className="theme-selection">
              {design === id ? "Selected" : "Choose design"}
            </span>
          </button>
        ))}
      </div>
      <div className="admin-settings-footer theme-save">
        <span>
          Apply to open pages instantly; refresh to see it on other devices.
        </span>
        <button className="btn dark" onClick={save} disabled={saving}>
          {saving ? "Applying…" : "Apply design"} <Check size={15} />
        </button>
      </div>
    </section>
  );
}
