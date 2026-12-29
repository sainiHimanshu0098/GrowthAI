import React, { useEffect, useState } from "react";
import { api, money } from "./helpers.js";
import { inspectDocument } from "./documentHealth.js";
import "./smart-print.css";

function interpret(text, duplexAvailable) {
  const value = text.toLowerCase();
  const result = {};
  const copies = value.match(/(\d+)\s*(copies|copy|prati|baar)/) || value.match(/copies\s*(\d+)/);
  if (copies) result.copies = Math.max(1, Math.min(50, Number(copies[1])));
  if (/black|b\s*[&/]\s*w|bw|safed|mono/.test(value)) result.color = "bw";
  else if (/color|colour|rang/.test(value)) result.color = "color";
  if (/double|duplex|dono taraf|both sides|kam (paise|kharch)|save paper/.test(value) && duplexAvailable) result.sides = "duplex";
  else if (/single|one side/.test(value)) result.sides = "simplex";
  if (/landscape/.test(value)) result.orientation = "landscape";
  if (/portrait/.test(value)) result.orientation = "portrait";
  return result;
}

export default function SmartPrintPanel({ files, preparedFiles, shop, slug, options, quote, onApply, onRange }) {
  const [prompt, setPrompt] = useState("");
  const [suggestion, setSuggestion] = useState(null);
  const [checks, setChecks] = useState({});
  const [checking, setChecking] = useState(false);
  const [savingQuote, setSavingQuote] = useState(null);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    let live = true;
    setChecks({});
    if (!files.length) { setChecking(false); return () => { live = false; }; }
    setChecking(true);
    (async () => {
      const results = {};
      for (const file of files) {
        try { results[file.id] = await inspectDocument(file.localFile); }
        catch { results[file.id] = { warnings: ["Preview check unavailable for this file."], blanks: [] }; }
        if (!live) return;
      }
      if (live) { setChecks(results); setChecking(false); }
    })();
    return () => { live = false; };
  }, [files]);
  useEffect(() => {
    let live = true;
    setSavingQuote(null);
    if (!quote || !shop.capabilities?.duplex || options.sides === "duplex" || !preparedFiles.length) return () => { live = false; };
    const timer = setTimeout(() => {
      api(`/public/${encodeURIComponent(slug)}/quote`, {
        method: "POST",
        body: JSON.stringify({ files: preparedFiles.map(f => ({ pages: f.pages, selectedPages: f.selectedPages })), options: { ...options, sides: "duplex" } }),
      }).then(result => { if (live) setSavingQuote(result); }).catch(() => {});
    }, 180);
    return () => { live = false; clearTimeout(timer); };
  }, [quote, shop, slug, options, preparedFiles]);
  const suggest = async () => {
    const result = interpret(prompt, shop.capabilities?.duplex);
    if (!shop.capabilities?.color && result.color === "color") delete result.color;
    if (/cheap|cost|kam (paise|kharch)|save money/i.test(prompt) && preparedFiles.length && quote) {
      try {
        const variants = shop.capabilities?.duplex ? ["simplex", "duplex"] : ["simplex"];
        const prices = await Promise.all(variants.map(async sides => {
          const value = await api(`/public/${encodeURIComponent(slug)}/quote`, {
            method: "POST",
            body: JSON.stringify({ files: preparedFiles.map(f => ({ pages: f.pages, selectedPages: f.selectedPages })),
              options: { ...options, ...result, color: result.color || "bw", sides } }),
          });
          return { sides, total: value.total };
        }));
        prices.sort((a, b) => a.total - b.total);
        result.sides = prices[0].sides;
        if (!result.color) result.color = "bw";
      } catch { setNotice("Price comparison unavailable. Check the quote before applying."); setSuggestion(result); return; }
    }
    setSuggestion(result);
    setNotice(Object.keys(result).length ? "" : "Try “2 copies black and white double-sided”.");
  };
  const exam = () => {
    onApply({ paper: shop.capabilities?.paper?.includes("A4") ? "A4" : options.paper, color: "bw", sides: "simplex", orientation: "portrait", copies: 1 });
    setNotice("Exam settings applied. Check your admit card or question paper before ordering.");
  };
  const savings = savingQuote && quote ? Math.max(0, quote.total - savingQuote.total) : 0;
  const sheets = preparedFiles.reduce((sum, file) => sum + Math.ceil(file.selectedPages.length / (options.sides === "duplex" ? 2 : 1)), 0) * options.copies;
  return <section className="smart-print-panel">
    <div className="smart-print-heading"><span>GROWTH AI</span><h2>Smart print review</h2><p>Review settings, possible issues and paper savings before ordering.</p></div>
    <div className="smart-print-block">
      <h3>Print assistant</h3>
      <label>Describe your print job
        <input value={prompt} onChange={e => setPrompt(e.target.value)} placeholder="2 copies, black and white, double-sided" />
      </label>
      <button type="button" onClick={suggest}>Suggest settings</button>
      {suggestion && Object.keys(suggestion).length > 0 && <div className="smart-suggestion">
        <p>{Object.entries(suggestion).map(([key, value]) => `${key}: ${value}`).join(" · ")}</p>
        <button type="button" onClick={() => { onApply(suggestion); setSuggestion(null); setNotice("Suggested settings applied."); }}>Apply settings</button>
      </div>}
      <small>Suggestions use supported print keywords. Review before applying.</small>
    </div>
    <div className="smart-print-block">
      <h3>Exam ready mode</h3>
      <p>A4, black & white, portrait and single-sided where supported.</p>
      <button type="button" onClick={exam}>Apply exam settings</button>
    </div>
    <div className="smart-print-block">
      <h3>Smart paper saver</h3>
      <p>Estimated sheets with current settings: <b>{sheets}</b></p>
      {savingQuote && <><p>Double-sided estimate: {money(savingQuote.total)}{savings > 0 ? ` · Save ${money(savings)}` : ""}</p>
        <button type="button" onClick={() => onApply({ sides: "duplex" })}>Use double-sided</button></>}
      {!shop.capabilities?.duplex && <small>This shop does not offer double-sided printing.</small>}
    </div>
    <div className="smart-print-block">
      <h3>Document health check</h3>
      {!files.length && <p>Upload a file to check it.</p>}
      {checking && <p role="status">Checking documents…</p>}
      {files.map(file => {
        const result = checks[file.id];
        if (!result) return null;
        const keep = (preparedFiles.find(f => f.id === file.id)?.selectedPages || []).filter(n => !result.blanks.includes(n));
        return <div className="smart-check-result" key={file.id}>
          <b>{file.name}</b>
          {result.unavailable ? <p>Check unavailable for this file type.</p> : result.warnings.length
            ? result.warnings.map(w => <p key={w}>{w}</p>) : <p>No issues detected by the basic check.</p>}
          {result.blanks.length > 0 && keep.length > 0 && <button type="button" onClick={() => onRange(file.id, keep.join(","))}>Exclude suggested blank pages</button>}
        </div>;
      })}
      <small>Checks are approximate. Review your preview and page selection.</small>
    </div>
    {notice && <p role="status">{notice}</p>}
  </section>;
}
