import fs from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";

export const hosted = Boolean(process.env.VERCEL);
export const hostedUploadLimit = 4 * 1024 * 1024;
const collection = () => mongoose.connection.collection("deployment_files");

export async function persistFile(file, kind) {
  if (!hosted) return;
  const data = await fs.readFile(file.path);
  await collection().insertOne({
    _id: file.filename, kind, mime: file.mimetype, size: data.length, data,
    createdAt: new Date(),
    ...(kind === "customer" ? { expiresAt: new Date(Date.now() + 3600000) } : {}),
  });
  await fs.unlink(file.path).catch(() => {});
}

export async function fileInfo(directory, name, kind) {
  if (!name || path.basename(name) !== name) return null;
  if (hosted) {
    return collection().findOne(
      { _id: name, kind, $or: [{ expiresAt: { $exists: false } }, { expiresAt: { $gt: new Date() } }] },
      { projection: { size: 1, mime: 1 } },
    );
  }
  try {
    const stat = await fs.stat(path.join(directory, name));
    return stat.isFile() ? { size: stat.size } : null;
  } catch { return null; }
}

export async function removeFile(directory, name, kind) {
  if (!name || path.basename(name) !== name) return;
  if (hosted) await collection().deleteOne({ _id: name, kind });
  else await fs.unlink(path.join(directory, name)).catch(() => {});
}

export async function sendStoredFile(res, directory, name, kind, downloadName) {
  if (!name || path.basename(name) !== name) return res.status(404).end();
  if (!hosted) {
    const file = path.join(directory, name);
    return downloadName ? res.download(file, path.basename(downloadName)) : res.sendFile(file);
  }
  const file = await collection().findOne({
    _id: name, kind,
    $or: [{ expiresAt: { $exists: false } }, { expiresAt: { $gt: new Date() } }],
  });
  if (!file) return res.status(410).json({ error: "File has expired." });
  res.type(file.mime || "application/octet-stream");
  if (downloadName) res.attachment(path.basename(downloadName));
  const data = Buffer.isBuffer(file.data) ? file.data : Buffer.from(file.data.buffer);
  res.setHeader("Content-Length", data.length);
  return res.end(data);
}

export async function initializeHostedFiles() {
  if (hosted) await collection().createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
}

export async function cleanHostedFiles(Job) {
  const expired = await collection().find(
    { kind: "customer", expiresAt: { $lte: new Date() } },
    { projection: { _id: 1 } },
  ).limit(500).toArray();
  for (const entry of expired) {
    await Job.updateMany(
      { "files.storedName": entry._id },
      { $set: { "files.$[file].storedName": "", "files.$[file].deletedAt": new Date() } },
      { arrayFilters: [{ "file.storedName": entry._id }] },
    );
    await collection().deleteOne({ _id: entry._id, kind: "customer" });
  }
}
