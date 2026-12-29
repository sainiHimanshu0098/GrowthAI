import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export async function createPrintTestPage() {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595.28, 841.89]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.12, 0.2, 0.16);
  page.drawText("Growth Ai - Printer test", {
    x: 42,
    y: 775,
    size: 24,
    font: bold,
    color: ink,
  });
  page.drawText("A4 / portrait / one page", { x: 42, y: 745, size: 12, font });
  page.drawText("Check that text is sharp and the lines are complete.", {
    x: 42,
    y: 710,
    size: 12,
    font,
  });
  for (let i = 0; i < 10; i++) {
    page.drawRectangle({
      x: 42 + i * 50,
      y: 630,
      width: 40,
      height: 40,
      color: rgb(i / 10, i / 10, i / 10),
    });
    page.drawLine({
      start: { x: 42, y: 590 - i * 12 },
      end: { x: 550, y: 590 - i * 12 },
      thickness: 0.5 + i * 0.15,
      color: ink,
    });
  }
  for (const [i, color] of [
    rgb(1, 0, 0),
    rgb(0, 1, 0),
    rgb(0, 0, 1),
    rgb(0, 0.8, 0.8),
    rgb(0.9, 0, 0.8),
    rgb(1, 1, 0),
  ].entries())
    page.drawRectangle({
      x: 42 + i * 85,
      y: 350,
      width: 70,
      height: 70,
      color,
    });
  page.drawText(
    "Check paper alignment and color blocks if using a color printer.",
    { x: 42, y: 315, size: 10, font },
  );
  return pdf.save();
}
