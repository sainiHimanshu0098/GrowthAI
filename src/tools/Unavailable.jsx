import React from "react";
export default function Unavailable({ kind }) {
  const pdf = kind === "pdf-password";
  return (
    <section className="owner-panel module-card master-utility-page">
      <h2>{pdf ? "PDF Password" : "YouTube Title & Tag Helper"}</h2>
      <p>
        {pdf
          ? "Current browser PDF library does not encrypt PDFs. Password protection is not being applied."
          : "AI title/tag suggestions are not available until a real server-side AI provider is configured."}
      </p>
      <div className="master-integration-note">
        <b>Integration point</b>
        <code>
          {pdf
            ? "POST /api/owner/master/pdf-password · use a library with verified PDF encryption support"
            : "POST /api/owner/master/youtube-helper · server-side AI provider and API key required"}
        </code>
      </div>
      <button className="ow-btn secondary" disabled>
        {pdf ? "PDF encryption unavailable" : "Connect AI service to enable"}
      </button>
    </section>
  );
}
