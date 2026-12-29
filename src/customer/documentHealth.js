import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
const results = new WeakMap();

// Analyze a bounded sample locally. Warnings are estimates, never automatic edits.
export async function inspectDocument(file) {
  if (!file) return { warnings: [], blanks: [] };
  if (results.has(file)) return results.get(file);
  const result = inspect(file);
  results.set(file, result);
  try { return await result; }
  catch (error) { results.delete(file); throw error; }
}

async function inspect(file) {
  if (file.type.startsWith("image/")) {
    const bitmap = await createImageBitmap(file);
    const low = bitmap.width < 800 || bitmap.height < 800;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 160;
    const context = canvas.getContext("2d");
    context.drawImage(bitmap, 0, 0, 160, 160);
    const pixels = context.getImageData(0, 0, 160, 160).data;
    const gray = i => (pixels[i*4] + pixels[i*4+1] + pixels[i*4+2]) / 3;
    let sum = 0, squares = 0, samples = 0;
    for (let y = 1; y < 159; y++) for (let x = 1; x < 159; x++) {
      const i = y * 160 + x;
      const edge = 4 * gray(i) - gray(i-1) - gray(i+1) - gray(i-160) - gray(i+160);
      sum += edge; squares += edge * edge; samples++;
    }
    const soft = squares / samples - (sum / samples) ** 2 < 35;
    bitmap.close();
    return { warnings: [
      ...(low ? ["Image resolution is low for a full-page print."] : []),
      ...(soft ? ["Image may be blurry or have very little detail. Check the preview."] : []),
    ], blanks: [] };
  }
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf"))
    return { warnings: [], blanks: [], unavailable: true };
  const pdfjs = await import("pdfjs-dist/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const blanks = [];
  let edgePages = 0, unusual = 0;
  const count = Math.min(doc.numPages, 100);
  try {
    for (let n = 1; n <= count; n++) {
      const page = await doc.getPage(n);
      const full = page.getViewport({ scale: 1 });
      if (Math.abs(full.width / full.height - 210 / 297) > 0.09 &&
          Math.abs(full.height / full.width - 210 / 297) > 0.09) unusual++;
      const content = await page.getTextContent();
      if (content.items.some(item => {
        if (!item.transform || !item.str?.trim()) return false;
        const [, , , , x, y] = item.transform;
        return x < 3 || y < 3 || x + item.width > full.width - 3 || y > full.height - 3;
      })) edgePages++;
      const viewport = page.getViewport({ scale: 100 / Math.max(full.width, full.height) });
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      await page.render({ canvasContext: ctx, viewport }).promise;
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let ink = 0;
      for (let i = 0; i < pixels.length; i += 4)
        if (Math.min(pixels[i], pixels[i+1], pixels[i+2]) < 235) ink++;
      if (ink / (pixels.length / 4) < 0.001) blanks.push(n);
      page.cleanup();
    }
    return {
      blanks,
      warnings: [
        ...(blanks.length ? [`Possibly blank pages: ${blanks.join(", ")}.`] : []),
        ...(edgePages ? [`${edgePages} page(s) have text close to an edge. Check the preview.`] : []),
        ...(unusual ? [`${unusual} page(s) have a non-A4 aspect ratio. Check paper size.`] : []),
        ...(doc.numPages > count ? ["Only the first 100 pages were checked."] : []),
      ],
    };
  } finally { await doc.destroy(); }
}
