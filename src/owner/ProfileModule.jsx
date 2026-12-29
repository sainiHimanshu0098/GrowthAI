import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  ArrowUpRight,
  Copy,
  Download,
  QrCode,
  Check,
  Printer,
  Store,
} from "lucide-react";

import ModuleHeading from "./ModuleHeading.jsx";
export default function ProfileModule({ shop, saving, saveShop, go, notify }) {
  const [form, setForm] = useState({
    name: "",
    city: "",
    phone: "",
    contactEmail: "",
    address: "",
    hours: "",
    services: "",
    description: "",
  });
  const [qr, setQr] = useState("");
  const [publicOrigin, setPublicOrigin] = useState(location.origin);
  const uploadUrl = shop?.slug ? publicOrigin + "/shop/" + shop.slug : "";
  useEffect(() => {
    let live = true;
    fetch("/api/public/app-origin")
      .then((response) => response.json())
      .then((data) => {
        if (live && data.origin) setPublicOrigin(data.origin);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  useEffect(
    () =>
      setForm({
        name: shop?.name || "",
        city: shop?.city || "",
        phone: shop?.phone || "",
        contactEmail: shop?.contactEmail || "",
        address: shop?.address || "",
        hours: shop?.hours || "",
        services: shop?.services || "",
        description: shop?.description || "",
      }),
    [
      shop?.name,
      shop?.city,
      shop?.phone,
      shop?.contactEmail,
      shop?.address,
      shop?.hours,
      shop?.services,
      shop?.description,
    ],
  );
  useEffect(() => {
    let live = true;
    if (uploadUrl)
      QRCode.toDataURL(uploadUrl, {
        width: 640,
        margin: 2,
        errorCorrectionLevel: "H",
        color: { dark: "#152238", light: "#ffffff" },
      })
        .then((value) => {
          if (live) setQr(value);
        })
        .catch(() => setQr(""));
    return () => {
      live = false;
    };
  }, [uploadUrl]);
  const update = (event) =>
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(uploadUrl);
      notify("Customer upload link copied.");
    } catch {
      notify("Could not copy the link.");
    }
  };
  return (
    <div className="profile-layout">
      <section className="owner-panel profile-qr-card">
        <div className="profile-qr-title">
          <h2>{form.name || "Your print shop"}</h2>
          <p>Scan to upload &amp; print</p>
        </div>
        {qr ? (
          <img
            className="profile-qr-image"
            src={qr}
            alt={"Customer upload QR code for " + (form.name || "your shop")}
          />
        ) : (
          <div className="profile-qr-image qr-loading">
            <QrCode size={36} />
            <span>Making your shop QR…</span>
          </div>
        )}
        <div className="profile-link-box">{uploadUrl}</div>
        <div className="profile-qr-actions">
          <button className="ow-btn secondary" onClick={copyLink}>
            <Copy size={14} /> Copy link
          </button>
          <a
            className="ow-btn secondary"
            href={qr || undefined}
            download={(shop?.slug || "shop") + "-upload-qr.png"}
          >
            <Download size={14} /> Download
          </a>
          <button className="ow-btn secondary" onClick={() => window.print()}>
            <Printer size={14} /> Print poster
          </button>
          <button
            className="ow-btn primary"
            onClick={() => go("/shop/" + shop.slug)}
          >
            <ArrowUpRight size={14} /> Open page
          </button>
        </div>
      </section>
      <form
        className="owner-panel module-card profile-details"
        onSubmit={(event) => {
          event.preventDefault();
          saveShop(form);
        }}
      >
        <ModuleHeading
          icon={Store}
          title="Public shop details"
          description="This information appears on your customer upload page."
          sand
        />
        <div className="owner-form-grid">
          <label className="owner-field">
            Shop name
            <input name="name" value={form.name} onChange={update} required />
          </label>
          <label className="owner-field">
            City
            <input
              name="city"
              value={form.city}
              onChange={update}
              placeholder="City, state"
            />
          </label>
          <label className="owner-field">
            Contact phone
            <input name="phone" value={form.phone} onChange={update} />
          </label>
          <label className="owner-field">
            Contact email
            <input
              name="contactEmail"
              type="email"
              value={form.contactEmail}
              onChange={update}
            />
          </label>
          <label className="owner-field wide">
            Shop address
            <input name="address" value={form.address} onChange={update} />
          </label>
          <label className="owner-field">
            Opening hours
            <input name="hours" value={form.hours} onChange={update} />
          </label>
          <label className="owner-field">
            File retention (hours)
            <input value="1" readOnly aria-readonly="true" />
            <small>Customer files auto-delete after one hour.</small>
          </label>
          <label className="owner-field wide">
            Supported services (comma-separated)
            <input
              name="services"
              value={form.services}
              onChange={update}
              placeholder="B&W print, color print, scanning"
            />
          </label>
          <label className="owner-field wide">
            Public description
            <textarea
              rows="4"
              name="description"
              value={form.description}
              onChange={update}
            />
          </label>
        </div>
        <div className="owner-module-footer">
          <span className="owner-hint">
            The QR code opens this shop’s upload page.
          </span>
          <button className="ow-btn primary" disabled={saving}>
            {saving ? "Saving…" : "Save shop profile"} <Check size={15} />
          </button>
        </div>
      </form>
    </div>
  );
}
