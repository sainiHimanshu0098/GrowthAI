import React from "react";
import { statuses } from "./helpers.js";
export function Stat({ label, value, meta, icon: Icon, color }) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span>{label}</span>
        <span className={`stat-icon ${color}`}>
          <Icon size={16} />
        </span>
      </div>
      <strong>{value}</strong>
      <small>
        <span className="stat-change">↗</span> {meta}
      </small>
    </div>
  );
}
export function StatusPill({ status }) {
  return (
    <span className={`status-pill ${status}`}>
      <i />
      {statuses[status] || status}
    </span>
  );
}
