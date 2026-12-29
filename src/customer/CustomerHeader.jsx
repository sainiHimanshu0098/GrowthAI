import React from "react";
import { Moon, Printer, Sun } from "lucide-react";

export default function CustomerHeader({ shop, theme, setTheme }) {
  return (
    <header className="customer-header">
      <a className="brand" href="#top">
        <span className="brand-icon">
          <Printer size={17} />
        </span>
        Growth Ai
      </a>
      <span className="header-shop">
        <span className="online-dot" />
        {shop.name}
      </span>
      <div className="customer-header-actions">
        <a
          className="help-link"
          href={
            shop.phone ? `tel:${shop.phone.replace(/[^+\d]/g, "")}` : undefined
          }
        >
          {shop.phone
            ? `Need help? ${shop.phone}`
            : "Need help? Contact the shop"}
        </a>
        <button
          type="button"
          className="theme-toggle customer-theme-toggle"
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        >
          {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          <span>{theme === "dark" ? "Light" : "Dark"}</span>
        </button>
      </div>
    </header>
  );
}
