import React, { useEffect, useRef, useState } from "react";
import { Download, Upload } from "lucide-react";
import { save, loadImage } from "./imageHelpers.js";
export default function SmartIdMaker() {
  const [name, setName] = useState(""),
    [organization, setOrganization] = useState(""),
    [role, setRole] = useState(""),
    [photo, setPhoto] = useState(null),
    [error, setError] = useState("");
  const canvas = useRef(null),
    input = useRef(null);
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    c.width = 1011;
    c.height = 638;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#f7fbff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.strokeStyle = "#204c75";
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, c.width - 10, c.height - 10);
    ctx.fillStyle = "#153e68";
    ctx.fillRect(10, 10, c.width - 20, 120);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 40px Arial";
    ctx.fillText(organization || "ORGANIZATION", 44, 82);
    if (photo) {
      const r = Math.min(260 / photo.width, 380 / photo.height);
      ctx.drawImage(photo, 58, 185, photo.width * r, photo.height * r);
    }
    ctx.fillStyle = "#173957";
    ctx.font = "bold 42px Arial";
    ctx.fillText(name || "Name", 370, 270);
    ctx.font = "30px Arial";
    ctx.fillText(role || "Role", 370, 330);
    ctx.font = "bold 20px Arial";
    ctx.fillStyle = "#a52323";
    ctx.fillText("SAMPLE · NOT AN OFFICIAL GOVERNMENT ID", 370, 500);
  }, [name, organization, role, photo]);
  return (
    <section className="owner-panel module-card master-utility-page">
      <h2>Smart ID Maker</h2>
      <p>Printable sample card. Ye government ID nahi hai.</p>
      <div className="master-utility-fields">
        <label>
          Name
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength="50"
          />
        </label>
        <label>
          Organization
          <input
            value={organization}
            onChange={(e) => setOrganization(e.target.value)}
            maxLength="45"
          />
        </label>
        <label>
          Role
          <input
            value={role}
            onChange={(e) => setRole(e.target.value)}
            maxLength="40"
          />
        </label>
      </div>
      <input
        ref={input}
        hidden
        type="file"
        accept="image/jpeg,image/png"
        onChange={async (e) => {
          if (e.target.files?.[0]) setPhoto(await loadImage(e.target.files[0]));
          e.target.value = "";
        }}
      />
      <button
        className="ow-btn secondary"
        onClick={() => input.current?.click()}
      >
        <Upload size={16} /> Add photo
      </button>
      <canvas ref={canvas} className="master-utility-preview" />
      <button
        className="ow-btn primary"
        onClick={() =>
          canvas.current.toBlob(
            (blob) => blob && save(blob, "sample-id-card.png"),
          )
        }
      >
        <Download size={16} /> Save sample ID
      </button>
    </section>
  );
}
