/* Laptop only (Edge/Chrome): the linked "Personal App" folder in OneDrive.
   Uni files are listed from <folder>/Uni, a backup is written to <folder>/Backups once a week. */
import { collectAll } from "./storage.js";
import { SCHEMA_VERSION } from "../config.js";
import { keepHandle, loadHandle } from "./handles.js";
import { today, weekStart } from "./dates.js";

const KEY = "appfolder";
export const canLinkFolder = () => typeof window !== "undefined" && !!window.showDirectoryPicker;
export const linkedFolder = () => loadHandle(KEY).catch(() => null);
export const folderReady = async (h) => !!h && (await h.queryPermission({ mode: "readwrite" })) === "granted";
/** Must run straight from a click (the browser asks for permission). */
export async function linkFolder(old) {
  if (old && (await old.requestPermission({ mode: "readwrite" })) === "granted") return old;
  const h = await window.showDirectoryPicker({ mode: "readwrite", id: "personal-app" });
  await keepHandle(KEY, h);
  return h;
}
/** Files below Uni/ (three levels), newest first: [{ name, path, changed, handle }] */
export async function uniFiles(root) {
  const out = [];
  const walk = async (dir, path, depth) => {
    for await (const e of dir.values()) {
      if (/^(\.|~\$|desktop\.ini$)/i.test(e.name) || out.length >= 300) continue;
      if (e.kind === "directory") { if (depth < 3) await walk(e, [...path, e.name], depth + 1); }
      else out.push({ name: e.name, path, changed: (await e.getFile()).lastModified, handle: e });
    }
  };
  await walk(await root.getDirectoryHandle("Uni", { create: true }), [], 0);
  return out.sort((a, b) => b.changed - a.changed);
}
export async function openFile(f) {
  const url = URL.createObjectURL(await f.handle.getFile());
  const a = document.createElement("a");
  a.href = url;
  // PDFs, pictures and text open in a tab; Office files are handed to Windows as a copy
  if (/\.(pdf|png|jpe?g|gif|svg|txt)$/i.test(f.name)) a.target = "_blank"; else a.download = f.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60e3);
}
/** One file per week; does nothing if this week's backup exists. */
export async function weeklyBackup(root) {
  const dir = await root.getDirectoryHandle("Backups", { create: true });
  const name = `second-brain-${weekStart(today())}.json`;
  try { await dir.getFileHandle(name); return false; } catch { /* not there yet */ }
  const w = await (await dir.getFileHandle(name, { create: true })).createWritable();
  await w.write(JSON.stringify({ app: "second-brain", schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString(), data: collectAll() }, null, 2));
  await w.close();
  return true;
}
