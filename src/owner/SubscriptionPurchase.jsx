import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { api, money, date } from "./helpers.js";

export default function SubscriptionPurchase({ refresh, notify }) {
  const [plans, setPlans] = useState([]);
  const [planId, setPlanId] = useState("");
  const [utr, setUtr] = useState("");
  const [config, setConfig] = useState({ requests: [], upiId: "", upiName: "GrowthAI" });
  const [qr, setQr] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const load = async () => {
    try {
      const [planData, paymentData] = await Promise.all([api("/public/plans"), api("/owner/subscription-payments")]);
      setPlans(planData.plans || []);
      setConfig(paymentData);
      setPlanId(current => current || planData.plans?.[0]?._id || "");
    } catch (cause) { setError(cause.message); }
  };
  useEffect(() => { load(); }, []);
  const selected = plans.find(plan => plan._id === planId);
  const duration = { monthly: "1 month", quarterly: "3 months", half_yearly: "6 months", yearly: "1 year" };
  const upiUrl = selected && config.upiId
    ? `upi://pay?pa=${encodeURIComponent(config.upiId)}&pn=${encodeURIComponent(config.upiName || "GrowthAI")}&am=${encodeURIComponent(selected.price)}&cu=INR&tn=${encodeURIComponent(selected.name + " subscription")}`
    : "";
  useEffect(() => {
    let live = true;
    if (upiUrl) QRCode.toDataURL(upiUrl, { width: 260, margin: 2, color: { dark: "#16283b", light: "#ffffff" } })
      .then(value => { if (live) setQr(value); }).catch(() => { if (live) setQr(""); });
    else setQr("");
    return () => { live = false; };
  }, [upiUrl]);
  const submitUpi = async event => {
    event.preventDefault();
    if (!selected) return;
    setBusy(true); setError("");
    try {
      await api("/owner/subscription-payments/upi", { method: "POST", body: JSON.stringify({ planId, utr }) });
      await load(); setUtr("");
      notify("UPI payment sent to admin for approval.");
    } catch (cause) { setError(cause.message); }
    finally { setBusy(false); }
  };
  const pending = config.requests?.find(item => ["pending", "processing"].includes(item.status));
  return <section className="owner-panel subscription-purchase">
    <div className="panel-head"><div><span className="owner-eyebrow">PLAN & PAYMENT</span>
      <h2>Choose a package and request renewal</h2><p>Payment is reviewed by the platform admin. Your subscription date updates after approval.</p></div>
      <button className="ow-btn secondary" onClick={() => { load(); refresh?.(); }}>Refresh status</button>
    </div>
    {plans.length ? <div className="subscription-plan-cards">{plans.map(plan => <button key={plan._id} className={planId === plan._id ? "selected" : ""} onClick={() => setPlanId(plan._id)}>
      <span>{plan.name}</span><b>{money(plan.price)}</b><small>{duration[plan.period] || plan.period} · {plan.pageLimit || "Unlimited"} pages</small>
    </button>)}</div> : <p className="owner-hint">No available plans have been published yet.</p>}
    {pending ? <div className="subscription-payment-pending"><b>Payment is waiting for admin approval</b>
      <span>{pending.plan} · {money(pending.price)} · {date(pending.createdAt)}</span><small>Renewal date is unchanged until admin approval.</small></div>
      : selected && <div className="subscription-upi">
        <div>
          {config.hasQr ? <img src="/api/public/subscription-payment-qr" alt="Platform UPI payment QR" /> : qr ? <img src={qr} alt="UPI payment QR" /> : <p>Platform UPI QR is not configured yet.</p>}
          {upiUrl && <a href={upiUrl}>Open UPI app</a>}
        </div>
        <form onSubmit={submitUpi}><b>Pay {money(selected.price)} to {config.upiName || "GrowthAI"}</b>
          <span>{config.upiId || (config.hasQr ? "Scan the uploaded QR, then enter your UTR." : "UPI QR is not configured yet.")}</span>
          <label>UPI transaction ID / UTR<input required minLength={6} maxLength={80} value={utr} onChange={e => setUtr(e.target.value)} placeholder="Enter UTR after paying" /></label>
          <button className="ow-btn primary" disabled={busy || (!config.upiId && !config.hasQr)}>{busy ? "Submitting…" : "Submit payment for approval"}</button>
          <small>Admin verifies the UTR before extending your subscription.</small>
        </form>
      </div>}
    {error && <p className="master-tool-error" role="alert">{error}</p>}
    {config.requests?.filter(item => ["approved", "rejected"].includes(item.status)).slice(0, 5).map(item => <div className={"subscription-payment-history " + item.status} key={item._id}>
      <b>{item.status === "approved" ? "Approved" : "Rejected"} · {item.plan}</b><span>{money(item.price)} · {date(item.reviewedAt || item.createdAt)}{item.reviewNote ? " · " + item.reviewNote : ""}</span>
    </div>)}
  </section>;
}
