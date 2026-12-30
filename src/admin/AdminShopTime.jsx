import React, { useEffect, useState } from "react";
import "./shop-time.css";
import PlanBadge from "../shared/PlanBadge.jsx";

const formatTime = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: true,
});

function displayTime(value) {
  if (!value) return "Not recorded";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Not recorded" : formatTime.format(date);
}

export default function AdminShopTime({ shops, loading }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return <section className="panel jobs-panel">
    <div className="panel-head">
      <div>
        <h2>Shop subscription time</h2>
        <p>All shops and their subscription dates · India time (IST)</p>
      </div>
    </div>
    <div className="table-wrap">
      <table className="shop-time-table">
        <thead><tr><th>SHOP</th><th>PLAN</th><th>START DATE & TIME</th><th>END DATE & TIME</th><th>STATUS</th></tr></thead>
        <tbody>{shops.map(shop => {
          const trial = shop.subscriptionStatus === "trial";
          const start = trial ? shop.trialStartedAt : shop.subscriptionStartedAt;
          const end = trial ? shop.trialEndsAt : shop.renewal;
          const expired = end && new Date(end).getTime() <= now;
          const inactive = ["inactive", "cancelled"].includes(shop.subscriptionStatus);
          const status = expired ? "Expired" : inactive ? shop.subscriptionStatus : end ? (trial ? "Trial" : "Active") : "Date missing";
          return <tr key={shop._id}>
            <td><b>{shop.name}</b><small>{shop.slug}</small></td>
            <td><PlanBadge name={shop.plan} trial={trial} /></td>
            <td>{displayTime(start)}</td>
            <td>{displayTime(end)}</td>
            <td><span className={"shop-time-status " + (expired || inactive ? "muted" : "")}>{status}</span></td>
          </tr>;
        })}</tbody>
      </table>
    </div>
    {!shops.length && <p className="shop-time-empty">{loading ? "Loading shops…" : "No shops yet."}</p>}
  </section>;
}
