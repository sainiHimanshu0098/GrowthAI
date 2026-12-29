import React from "react";

export default function pageSelection(text, total) {
  if (!text.trim())
    return Array.from({ length: total }, (_, index) => index + 1);
  const selected = new Set();
  for (const chunk of text.split(",")) {
    const part = chunk.trim();
    if (!part) continue;
    const match = part.match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!match) throw new Error("Use page ranges like 1-4, 7.");
    const first = Number(match[1]);
    const last = Number(match[2] || match[1]);
    if (first < 1 || last > total || first > last)
      throw new Error(`Choose page numbers from 1 to ${total}.`);
    for (let page = first; page <= last; page++) selected.add(page);
  }
  if (!selected.size) throw new Error("Choose at least one page to print.");
  return [...selected].sort((a, b) => a - b);
}
