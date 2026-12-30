/* Laptop: files from Personal App/Uni, straight from the linked folder. Nothing is uploaded. */
import { useEffect, useState } from "react";
import { FileText, FolderOpen } from "lucide-react";
import { Empty, toast } from "../../components/ui.jsx";
import { linkedFolder, folderReady, linkFolder, uniFiles, openFile, weeklyBackup } from "../../lib/folder.js";

export default function UniFiles() {
  const [root, setRoot] = useState(null);
  const [files, setFiles] = useState(null);
  const [q, setQ] = useState("");
  const read = async (h) => { try { setFiles(await uniFiles(h)); await weeklyBackup(h); } catch { toast("The folder could not be read"); } };
  useEffect(() => { linkedFolder().then(async (h) => { setRoot(h); if (await folderReady(h)) read(h); }); }, []);
  const link = async () => { try { const h = await linkFolder(root); setRoot(h); await read(h); } catch (e) { if (e.name !== "AbortError") toast("The folder could not be linked"); } };
  const shown = (files || []).filter((f) => `${f.path.join("/")}/${f.name}`.toLowerCase().includes(q.toLowerCase()));
  if (!files) return <div className="card stack"><div><b>{root ? "Allow access to your folder again" : "Link your Personal App folder"}</b><div className="small muted">Files in its Uni folder show up here. They stay on your laptop and in OneDrive.</div></div><button className="btn primary" style={{ alignSelf: "flex-start" }} onClick={link}><FolderOpen size={16} /> {root ? "Allow" : "Choose folder"}</button></div>;
  return (
    <div className="stack">
      <div className="hstack"><input className="input grow" placeholder="Search files" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search files" /><button className="btn" onClick={() => read(root)}>Refresh</button></div>
      {shown.length ? <div className="card flush list">{shown.map((f) => <button key={`${f.path.join("/")}/${f.name}`} className="row" onClick={() => openFile(f)}><FileText size={17} className="faint" /><div className="grow"><span>{f.name}</span><div className="meta">{f.path.join(" / ") || "Uni"}</div></div><span className="small muted">{new Date(f.changed).toLocaleDateString("de-CH")}</span></button>)}</div>
        : <Empty>{files.length ? "No file matches." : "The Uni folder is still empty."}</Empty>}
    </div>
  );
}
