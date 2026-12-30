import React from "react";
import "../styles/plan-badges.css";

const colors = {
  basic: "basic",
  starter: "starter",
  business: "business",
  growth: "growth",
  pro: "pro",
  enterprise: "enterprise",
  "free trial": "trial",
};

export default function PlanBadge({ name, trial = false }) {
  const label = trial ? "Free trial" : name || "No plan";
  const color = trial ? "trial" : colors[label.trim().toLowerCase()] || "default";
  return <span className={`plan-badge plan-badge--${color}`}>
    <span className="plan-badge-dot" aria-hidden="true" />{label}
  </span>;
}
