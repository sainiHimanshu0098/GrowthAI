import React from "react";
export default function ModuleHeading({
  icon: Icon,
  title,
  description,
  sand = false,
}) {
  return (
    <div className="module-heading">
      <span className={`module-icon ${sand ? "sand" : ""}`}>
        <Icon size={19} />
      </span>
      <div>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
    </div>
  );
}
