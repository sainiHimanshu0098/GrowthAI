export function printCanvasOnPage(
  canvas,
  pageWidthMm,
  pageHeightMm,
  copies = 1,
) {
  if (!canvas) return false;
  const printWindow = window.open("", "_blank");
  if (!printWindow) return false;
  const data = canvas.toDataURL("image/png");
  printWindow.document.open();
  printWindow.document.write(
    '<!doctype html><html><head><meta charset="utf-8"><title>Print image</title><style>@page{size:' +
      pageWidthMm +
      "mm " +
      pageHeightMm +
      "mm;margin:0}*{box-sizing:border-box}html,body{margin:0;width:" +
      pageWidthMm +
      "mm;height:" +
      pageHeightMm +
      "mm;font-family:Arial,sans-serif}.sheet{width:100%;height:100%;display:grid;grid-template-columns:repeat(var(--cols),1fr);grid-template-rows:repeat(var(--rows),1fr);gap:2mm;padding:4mm}.cell{display:grid;place-items:center;overflow:hidden}.cell img{max-width:100%;max-height:100%;object-fit:contain}@media screen{body{margin:16px;background:#eee}.sheet{background:white;width:min(100%,600px);height:auto;aspect-ratio:" +
      pageWidthMm +
      "/" +
      pageHeightMm +
      ';margin:0 auto}}</style></head><body><main class="sheet"></main><script>const sheet=document.querySelector(".sheet");const iw=' +
      canvas.width +
      ",ih=" +
      canvas.height +
      ",count=" +
      Math.max(1, Math.min(20, Number(copies) || 1)) +
      ";let best={cols:1,rows:count,score:0};for(let cols=1;cols<=count;cols++){const rows=Math.ceil(count/cols),scale=Math.min((" +
      pageWidthMm +
      "-12)/cols/(iw/ih),(" +
      pageHeightMm +
      '-12)/rows);if(scale>best.score)best={cols,rows,score:scale}}sheet.style.setProperty("--cols",best.cols);sheet.style.setProperty("--rows",best.rows);for(let i=0;i<count;i++){const cell=document.createElement("div"),img=document.createElement("img");cell.className="cell";img.src=' +
      JSON.stringify(data) +
      ';cell.append(img);sheet.append(cell)}window.addEventListener("load",()=>setTimeout(()=>{window.focus();window.print()},300));</script></body></html>',
  );
  printWindow.document.close();
  return true;
}
