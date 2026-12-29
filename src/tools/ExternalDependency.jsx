import React from "react";

export default function ExternalDependency({ kind }) {
  const labels = {
    "pdf-photo-extract": "PDF Photo Extractor",
    "pdf-cut-paste": "PDF Cut & Paste",
    "pdf-to-word": "PDF to Word",
    "document-scanner": "Document Scanner",
    "whatsapp-cropper": "WhatsApp Photo Cropper",
    "ai-document-scanner": "AI Document Scanner",
  };
  return (
    <section className="owner-panel module-card master-utility-page">
      <h2>{labels[kind] || "Document tool"}</h2>
      <p>
        {kind === "pdf-photo-extract"
          ? "PDF pages can be saved as page images with the PDF to Image tool. Extracting original embedded image objects needs an additional PDF object parser."
          : kind === "pdf-to-word"
            ? "Accurate layout conversion needs a server or paid conversion API. A basic text-only DOCX export is planned, but this integration is not connected yet."
            : kind === "ai-document-scanner"
              ? "AI service is not configured. Existing Document Tool can use local edge detection and manual corners."
              : "Choose a photo in the Document Tool for crop, rotation, brightness and print preparation."}
      </p>
      <code>
        {kind === "pdf-to-word"
          ? "POST /api/owner/master/pdf-to-word · conversion provider required"
          : kind === "ai-document-scanner"
            ? "POST /api/owner/master/ai-scan · vision API key required"
            : "Use local document tools for browser-side processing"}
      </code>
    </section>
  );
}
