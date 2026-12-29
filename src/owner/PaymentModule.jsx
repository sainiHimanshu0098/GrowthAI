import React, { useEffect, useState } from "react";
import { Check, CreditCard, File, Upload } from "lucide-react";
import { api } from "./helpers.js";
import ModuleHeading from "./ModuleHeading.jsx";
export default function PaymentModule({ shop, saving, saveShop, notify }) {
  const [upi, setUpi] = useState(shop?.payment?.upiId || "");
  const [account, setAccount] = useState(shop?.payment?.accountName || "");
  const [imageKey, setImageKey] = useState(0);
  useEffect(() => {
    setUpi(shop?.payment?.upiId || "");
    setAccount(shop?.payment?.accountName || "");
  }, [shop?.payment?.upiId, shop?.payment?.accountName]);
  const upload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const body = new FormData();
    body.append("qr", file);
    try {
      await api("/owner/payment-qr", { method: "POST", body });
      setImageKey(Date.now());
      notify("Payment QR saved.");
    } catch (error) {
      notify(error.message);
    }
  };
  return (
    <div className="owner-card-grid">
      <section className="owner-panel module-card">
        <ModuleHeading
          icon={CreditCard}
          title="UPI payment details"
          description="Set the details shown with your shop QR."
        />
        <label className="owner-field">
          UPI ID
          <input
            value={upi}
            onChange={(event) => setUpi(event.target.value)}
            placeholder="shopname@upi"
          />
        </label>
        <label className="owner-field">
          Account or shop name
          <input
            value={account}
            onChange={(event) => setAccount(event.target.value)}
            placeholder="Name customers should see"
          />
        </label>
        <button
          className="ow-btn primary"
          disabled={saving}
          onClick={() =>
            saveShop({ payment: { upiId: upi, accountName: account } })
          }
        >
          Save payment details <Check size={15} />
        </button>
        <p className="owner-hint">
          Payment verification stays in test mode until a payment provider is
          connected.
        </p>
      </section>
      <section className="owner-panel module-card">
        <ModuleHeading
          icon={File}
          title="Shop payment QR"
          description="PNG, JPG, or WEBP image up to 2 MB."
          sand
        />
        {shop?.payment?.qrImage ? (
          <img
            className="qr-preview"
            src={`/api/owner/payment-qr?v=${imageKey}`}
            alt="Shop payment QR"
          />
        ) : (
          <div className="qr-empty">
            <Upload size={25} />
            <span>No QR uploaded yet</span>
          </div>
        )}
        <label className="ow-btn secondary qr-file-label">
          <Upload size={15} /> Choose QR image
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={upload}
          />
        </label>
      </section>
    </div>
  );
}
