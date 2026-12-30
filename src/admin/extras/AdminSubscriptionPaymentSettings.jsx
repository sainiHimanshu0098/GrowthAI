import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { api } from "./helpers.js";

export function AdminSubscriptionPaymentSettings({ notify }) {
  const [form, setForm] = useState({ upiId: "", upiName: "GrowthAI", hasQr: false });
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [qrVersion, setQrVersion] = useState(() => Date.now());
  const fileInput = useRef(null);
  const load = () => api("/admin/subscription-payment-settings").then(setForm);
  useEffect(() => { load().catch(error => notify(error.message)); }, []);
  const save = async event => {
    event.preventDefault(); setBusy(true);
    try {
      await api("/admin/subscription-payment-settings", { method: "PATCH", body: JSON.stringify({ upiId: form.upiId, upiName: form.upiName }) });
      if (file) {
        const body = new FormData(); body.append("qr", file);
        const response = await fetch("/api/admin/subscription-payment-qr", { method: "POST", credentials: "include", body });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || "QR upload failed.");
        setFile(null);
        if (fileInput.current) fileInput.current.value = "";
        setQrVersion(Date.now());
      }
      await load(); notify("UPI payment settings saved.");
    } catch (error) { notify(error.message); } finally { setBusy(false); }
  };
  return <section className="panel jobs-panel admin-settings-panel">
    <div className="panel-head"><div><h2>Subscription payment method</h2><p>Configure UPI payments for owner subscriptions.</p></div><span className="admin-badge">UPI QR</span></div>
    <form className="admin-settings-form admin-payment-settings-form" onSubmit={save}>
      <label><span>UPI ID <small>(optional with uploaded QR)</small></span><input value={form.upiId} onChange={e => setForm(current => ({ ...current, upiId: e.target.value }))} placeholder="yourname@bank" /></label>
      <label><span>UPI account name</span><input value={form.upiName} onChange={e => setForm(current => ({ ...current, upiName: e.target.value }))} /></label>
      <label><span>Upload payment QR</span><input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp" onChange={e => setFile(e.target.files?.[0] || null)} />
        <small>{file ? file.name : form.hasQr ? "A platform QR is currently uploaded." : "PNG, JPG, or WebP · max 2 MB"}</small></label>
      {form.hasQr && <div>
        <span>Saved payment QR</span>
        <img src={`/api/public/subscription-payment-qr?v=${qrVersion}`} alt="Saved subscription payment QR" width="150" height="150" style={{ objectFit: "contain", display: "block", marginTop: 8, background: "white", borderRadius: 8 }} />
      </div>}
      <div className="admin-settings-footer"><span>Owners submit their UTR for manual approval.</span><button className="btn dark" disabled={busy}>{busy ? "Saving…" : "Save payment settings"} <Check size={15} /></button></div>
    </form>
  </section>;
}
