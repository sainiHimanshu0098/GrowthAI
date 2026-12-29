import React, { useEffect, useState } from "react";
import { Moon, Sun, Printer } from "lucide-react";
import { api, money, statuses } from "../shared/helpers.js";
function CustomerHeader({ shop }) {
  const [theme, setTheme] = useState(
    () => localStorage.getItem("growthai-theme") || "light",
  );
  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    localStorage.setItem("growthai-theme", next);
    document.documentElement.dataset.theme = next;
  };
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  return (
    <header className="customer-header">
      <a className="brand">
        <span className="brand-icon">
          <Printer size={17} />
        </span>{" "}
        Growth Ai
      </a>
      <span className="header-shop">
        <span className="online-dot" /> {shop.name}
      </span>
      <div className="customer-header-actions">
        <a className="help-link">Need help? {shop.phone}</a>
        <button
          className="theme-toggle customer-theme-toggle"
          onClick={toggle}
          aria-label={
            theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
          }
        >
          {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          <span>{theme === "dark" ? "Light" : "Dark"}</span>
        </button>
      </div>
    </header>
  );
}
export default function OrderStatus({ refCode, go }) {
  const token = new URLSearchParams(location.search).get("token") || "";
  const [data, setData] = useState(null),
    [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    const refresh = () => api(
      `/public/status/${encodeURIComponent(refCode)}?token=${encodeURIComponent(token)}`,
    ).then(value => { if (live) { setData(value); setError(""); } })
      .catch(e => { if (live) setError(e.message); });
    setData(null);
    setError("");
    refresh();
    const timer = setInterval(refresh, 10000);
    return () => { live = false; clearInterval(timer); };
  }, [refCode, token]);
  return (
    <main className="customer-page">
      <CustomerHeader shop={{ name: data?.shop || "Print shop", phone: "" }} />
      <div className="status-card">
        {data ? (
          <>
            <span className="eyebrow">ORDER STATUS</span>
            <h1>{statuses[data.status] || data.status}</h1>
            <p role="status">{data.status === "completed" ? "Your order is ready for pickup." : "Live status refreshes every 10 seconds."}</p>
            <p>
              Job reference <b>{data.ref}</b> · {data.shop}
            </p>
            <div className="status-steps">
              {["paid", "queued", "printing", "completed"].map((s, i) => (
                <div
                  className={
                    ["paid", "queued", "printing", "completed"].indexOf(
                      data.status,
                    ) >= i
                      ? "active"
                      : ""
                  }
                  key={s}
                >
                  <span>{i + 1}</span>
                  {s === "paid" ? "Paid" : statuses[s]}
                </div>
              ))}
            </div>
            <div className="receipt-row">
              <span>Pages</span>
              <b>{data.pages}</b>
            </div>
            <div className="receipt-row">
              <span>Total</span>
              <b>{money(data.amount)}</b>
            </div>
            {data.queueNumber && (
              <div className="receipt-row">
                <span>Queue number</span>
                <b>#{data.queueNumber}</b>
              </div>
            )}
            {data.paymentStatus === "cash_due" ? (
              <p className="test-banner">
                Cash is due at the shop counter. This order is in the print
                queue.
              </p>
            ) : data.paymentStatus === "cash_pending" ? (
              <p className="test-banner">
                Your cash request is waiting for shop owner approval.
              </p>
            ) : data.paymentStatus === "rejected" ? (
              <p className="test-banner">
                The shop declined this cash request. Contact the shop to place
                another order.
              </p>
            ) : data.paymentStatus === "test_pending" ? (
              <p className="test-banner">
                Online payment is not connected yet, so this order was not sent
                to the printer. Place a cash request or contact the shop.
              </p>
            ) : (
              data.paymentStatus === "paid" && (
                <p className="test-banner">
                  Payment confirmed using the development test adapter.
                </p>
              )
            )}
          </>
        ) : (
          <p>{error || "Loading job status…"}</p>
        )}
        <button className="btn outline" onClick={() => go("/")}>
          Back to Growth Ai
        </button>
      </div>
    </main>
  );
}
