import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import printerLib from "pdf-to-printer";
const { print, getPrinters, getDefaultPrinter } = printerLib;

const root = path.dirname(fileURLToPath(import.meta.url));
const configPath = path.resolve(
  process.argv[2] || path.join(root, "print-agent-config.json"),
);
const config = JSON.parse(await fs.readFile(configPath, "utf8"));
if (!config.apiBaseUrl || !/^[a-f0-9]{64}$/i.test(config.token || ""))
  throw new Error(
    "Agent config must contain apiBaseUrl and a valid 64-character token.",
  );
const apiBase = config.apiBaseUrl.replace(/\/$/, "");
const agentId = config.agentId || os.hostname();
let running = true;
process.on("SIGINT", () => {
  running = false;
});
process.on("SIGTERM", () => {
  running = false;
});

async function request(url, options = {}) {
  const response = await fetch(new URL(url, apiBase), {
    ...options,
    headers: {
      Authorization: "Bearer " + config.token,
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  if (!response.ok)
    throw new Error(
      (await response.text()).slice(0, 500) ||
        "Server request failed (" + response.status + ").",
    );
  return response;
}
function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
async function locateLibreOffice() {
  for (const candidate of [
    process.env.LIBREOFFICE_PATH,
    "C:\\Program Files\\LibreOffice\\program\\soffice.com",
    "C:\\Program Files\\LibreOffice\\program\\soffice.exe",
    "C:\\Program Files (x86)\\LibreOffice\\program\\soffice.com",
  ].filter(Boolean)) {
    try {
      await fs.access(candidate);
      return candidate;
    } catch {}
  }
  return null;
}
function run(executable, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(executable, args, {
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let output = "";
    child.stdout.on("data", (value) => (output += value.toString()));
    child.stderr.on("data", (value) => (output += value.toString()));
    child.on("error", reject);
    child.on("close", (code) =>
      code === 0
        ? resolve(output)
        : reject(new Error(output.trim() || "Print conversion failed.")),
    );
  });
}
async function printableFile(filePath, tempDir) {
  const ext = path.extname(filePath).toLowerCase();
  if (
    [".pdf", ".jpg", ".jpeg", ".png", ".bmp", ".gif", ".tif", ".tiff"].includes(
      ext,
    )
  )
    return filePath;
  if ([".doc", ".docx"].includes(ext)) {
    const soffice = await locateLibreOffice();
    if (!soffice)
      throw new Error(
        "Install LibreOffice on the shop computer to print Word documents automatically.",
      );
    await run(soffice, [
      "--headless",
      "--convert-to",
      "pdf",
      "--outdir",
      tempDir,
      filePath,
    ]);
    const converted = path.join(tempDir, path.basename(filePath, ext) + ".pdf");
    await fs.access(converted);
    return converted;
  }
  throw new Error("Unsupported automatic print format: " + ext);
}
async function processJob(job) {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "growth-ai-print-"));
  try {
    const printers = await getPrinters();
    const printerName = config.printerName || (await getDefaultPrinter())?.name;
    if (
      !printerName ||
      !printers.some((printer) => printer.name === printerName)
    )
      throw new Error(
        "Selected Windows printer is unavailable. Set it as the default printer or choose printerName in the agent config.",
      );
    console.log(
      "Printing job " +
        job.ref +
        " (queue #" +
        (job.queueNumber ?? "?") +
        ") on " +
        printerName,
    );
    for (let index = 0; index < job.files.length; index++) {
      const item = job.files[index];
      const response = await request(item.url);
      const localPath = path.join(
        tempDir,
        String(index + 1).padStart(2, "0") +
          "-" +
          path.basename(item.name).replace(/[^a-z0-9._-]/gi, "_"),
      );
      await fs.writeFile(localPath, Buffer.from(await response.arrayBuffer()));
      const readyPath = await printableFile(localPath, tempDir);
      await print(readyPath, {
        printer: printerName,
        pages: item.selectedPages?.length
          ? item.selectedPages.join(",")
          : undefined,
        copies: Math.max(1, Math.min(50, Number(job.options?.copies) || 1)),
        paperSize: job.options?.paper || "A4",
        orientation: job.options?.orientation || "portrait",
        side: job.options?.sides === "duplex" ? "duplex" : "simplex",
        monochrome: job.options?.color !== "color",
        silent: true,
      });
    }
    await request(
      "/api/agent/jobs/" + encodeURIComponent(job.id) + "/complete",
      { method: "POST", body: "{}" },
    );
    console.log("Job " + job.ref + " sent to Windows print spooler.");
  } catch (error) {
    try {
      await request(
        "/api/agent/jobs/" + encodeURIComponent(job.id) + "/failed",
        { method: "POST", body: JSON.stringify({ error: error.message }) },
      );
    } catch {}
    console.error("Job " + job.ref + " failed:", error.message);
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
}

const printers = await getPrinters();
console.log("Growth Ai print agent running for " + agentId + ".");
console.log(
  "Windows printers:",
  printers.map((printer) => printer.name).join(", ") || "(none found)",
);
while (running) {
  try {
    const response = await request("/api/agent/jobs/claim", {
      method: "POST",
      body: JSON.stringify({
        agentId,
        printers: printers.map((printer) => printer.name),
      }),
    });
    const data = await response.json();
    if (data.job) await processJob(data.job);
    else await wait(3000);
  } catch (error) {
    console.error("Agent connection:", error.message);
    await wait(8000);
  }
}
console.log("Growth Ai print agent stopped.");
