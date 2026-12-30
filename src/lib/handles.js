/* Remembers linked files and folders on this laptop (IndexedDB can store a file handle, localStorage cannot). */
const open = () => new Promise((ok, no) => {
  const r = indexedDB.open("sb-files", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("handles");
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
const run = async (mode, fn) => {
  const db = await open();
  return new Promise((ok, no) => { const r = fn(db.transaction("handles", mode).objectStore("handles")); r.onsuccess = () => { ok(r.result); db.close(); }; r.onerror = () => { no(r.error); db.close(); }; });
};
export const keepHandle = (key, h) => run("readwrite", (s) => s.put(h, key));
export const loadHandle = (key) => run("readonly", (s) => s.get(key));
