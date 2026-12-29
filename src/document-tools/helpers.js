import React from "react";

export const pdfjs = () => import("pdfjs-dist/build/pdf.mjs");

export const safeName = (file) =>
  file.name.replace(/\.[^.]+$/, "").replace(/[^a-z0-9_-]+/gi, "-");

export const saveBlob = (blob, name) => {
  const url = URL.createObjectURL(blob),
    link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
};

export const kinds = {
  "pdf-merge": {
    title: "PDF Combine",
    description:
      "PDF aur scanned photos ko order mein jod kar ek PDF banayein.",
    accept: ".pdf,image/jpeg,image/png",
    multiple: true,
  },
  "pdf-split": {
    title: "PDF Split",
    description: "Page numbers ya range choose karke naya PDF nikalein.",
    accept: "application/pdf",
  },
  "pdf-cut-paste": {
    title: "PDF Cut & Paste",
    description: "Page numbers ko naye order mein arrange karke PDF banayein.",
    accept: "application/pdf",
  },
  "pdf-watermark": {
    title: "PDF Watermark",
    description:
      "Text watermark, position aur opacity set karke PDF save karein.",
    accept: "application/pdf",
  },
  "image-pdf": {
    title: "Image to PDF",
    description: "Ek ya zyada photos ko ek PDF mein combine karein.",
    accept: "image/jpeg,image/png",
    multiple: true,
  },
  "pdf-image": {
    title: "PDF to Image",
    description:
      "PDF pages ko high-quality JPG image ke roop mein save karein.",
    accept: "application/pdf",
  },
  "pdf-photo-extract": {
    title: "PDF Photo Extractor · page images",
    description:
      "PDF pages ko PNG/JPG ke roop mein save karein. Embedded image objects extract nahi hote.",
    accept: "application/pdf",
  },
  "image-resize": {
    title: "Image KB Resizer",
    description: "Photo ko target KB size aur dimensions par resize karein.",
    accept: "image/jpeg,image/png,image/webp",
  },
  "photo-edit": {
    title: "Rotate, Crop & Brightness",
    description: "Photo rotate, crop, brightness aur contrast adjust karein.",
    accept: "image/jpeg,image/png,image/webp",
  },
  "pdf-compress": {
    title: "PDF Compressor",
    description: "Scanned PDF ko image quality set karke chhota PDF banayein.",
    accept: "application/pdf",
  },
  "pdf-brightness": {
    title: "Scan Brightness",
    description:
      "PDF ya photo page ko brighten karke JPG ya updated PDF save karein.",
    accept: "application/pdf,image/jpeg,image/png,image/webp",
  },
  "id-print": {
    title: "ID Front & Back Print",
    description:
      "ID card ke front aur back ko actual card size mein A4 sheet par set karein.",
    accept: "image/jpeg,image/png",
    multiple: true,
  },
};
