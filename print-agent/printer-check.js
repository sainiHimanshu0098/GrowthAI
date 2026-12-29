import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import printerLib from "pdf-to-printer";
import { createPrintTestPage } from "../shared/print-test-page.js";

try {
  if (process.platform !== "win32")
    throw new Error("Run this check on the Windows shop PC.");
  const printers = await printerLib.getPrinters();
  const defaultPrinter = await printerLib.getDefaultPrinter();
  if (!printers.length) console.log("No Windows printers found.");
  for (const printer of printers)
    console.log(
      `${printer.name}${printer.name === defaultPrinter?.name ? " (default)" : ""}`,
    );
  const printIndex = process.argv.indexOf("--print");
  if (printIndex !== -1) {
    const name = process.argv[printIndex + 1];
    if (!name || !printers.some((printer) => printer.name === name))
      throw new Error(
        'Choose an installed printer with --print "Exact printer name".',
      );
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "growth-ai-test-"));
    try {
      const file = path.join(dir, "test.pdf");
      await fs.writeFile(file, await createPrintTestPage());
      await printerLib.print(file, {
        printer: name,
        paperSize: "A4",
        silent: true,
      });
      console.log(
        "Test page submitted to Windows. Check the printer or PDF output.",
      );
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
