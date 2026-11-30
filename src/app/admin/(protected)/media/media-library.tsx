"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { deleteMedia, type MediaItem } from "./actions";
import { uploadFile } from "../../_components/uploader";

const kb = (n: number | null) => (n == null ? "" : n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`);

export function MediaLibrary({ items, initialMode, search }: { items: MediaItem[]; initialMode: "grid" | "list"; search: string }) {
  const router = useRouter();
  const [mode, setMode] = useState(initialMode);
  const [type, setType] = useState("all");
  const [month, setMonth] = useState("all");
  const [bulk, setBulk] = useState(false);
  const [selected, setSelected] = useState<number[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [drag, setDrag] = useState(false);

  const months = useMemo(() => [...new Set(items.map((i) => i.createdAt.slice(0, 7)))].sort().reverse(), [items]);
  const shown = items.filter((i) => (type === "all" || i.mimeType.startsWith(type)) && (month === "all" || i.createdAt.startsWith(month)));

  async function onFiles(files: FileList) {
    for (const f of Array.from(files)) {
      setMsg(`Uploading ${f.name}…`);
      const r = await uploadFile(f, (p) => setMsg(`Uploading ${f.name}… ${Math.round(p)}%`));
      if (r.error) return setMsg(r.error);
    }
    setMsg("Upload complete.");
    router.refresh();
  }

  return (
    <div
      onDragOver={(e) => (e.preventDefault(), setDrag(true))}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        onFiles(e.dataTransfer.files);
      }}
      style={drag ? { outline: "4px dashed #2271b1", outlineOffset: 4 } : undefined}
    >
      {msg && <div className="notice notice-info"><p>{msg}</p></div>}
      <div className="media-toolbar">
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <button type="button" className={`button ${mode === "list" ? "" : "button-primary"}`} onClick={() => setMode("grid")} aria-label="Grid view">▦</button>
          <button type="button" className={`button ${mode === "list" ? "button-primary" : ""}`} onClick={() => setMode("list")} aria-label="List view">☰</button>
          <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Filter by type">
            <option value="all">All media items</option>
            <option value="image/">Images</option>
            <option value="video/">Video</option>
            <option value="application/">Documents</option>
          </select>
          <select value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Filter by date">
            <option value="all">All dates</option>
            {months.map((m) => (
              <option key={m} value={m}>{new Date(`${m}-01T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric" })}</option>
            ))}
          </select>
          {!bulk ? (
            <button type="button" className="button" onClick={() => setBulk(true)}>Bulk select</button>
          ) : (
            <>
              <button type="button" className="button" onClick={() => (setBulk(false), setSelected([]))}>Cancel</button>
              <button
                type="button"
                className="button button-primary"
                disabled={!selected.length || pending}
                onClick={() => {
                  if (!confirm(`Delete ${selected.length} item(s) from the library? Posts using them will show broken images.`)) return;
                  start(async () => {
                    for (const id of selected) await deleteMedia(id);
                    setSelected([]);
                    setBulk(false);
                    router.refresh();
                  });
                }}
              >
                Delete permanently
              </button>
            </>
          )}
        </div>
        <form action="/admin/media" style={{ display: "flex", gap: 4 }}>
          <input type="search" name="s" defaultValue={search} placeholder="Search media" aria-label="Search media" />
          <label className="button">
            Upload <input type="file" multiple hidden accept="image/*,video/mp4,video/webm,application/pdf" onChange={(e) => e.target.files && onFiles(e.target.files)} />
          </label>
        </form>
      </div>
      <p className="description" style={{ marginTop: -8 }}>Showing {shown.length} of {items.length} media items. Drag files anywhere here to upload.</p>

      {mode === "grid" ? (
        <ul className="attachments">
          {shown.map((i) => (
            <li
              key={i.id}
              className={`attachment ${selected.includes(i.id) ? "selected" : ""}`}
              onClick={() => (bulk ? setSelected((s) => (s.includes(i.id) ? s.filter((x) => x !== i.id) : [...s, i.id])) : router.push(`/admin/media/${i.id}`))}
              title={i.filename}
            >
              {i.mimeType.startsWith("image/") ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={i.url} alt={i.alt} loading="lazy" />
              ) : (
                <div style={{ padding: 10, fontSize: 12, wordBreak: "break-all" }}>📄 {i.filename}</div>
              )}
              {selected.includes(i.id) && <span className="check">✓</span>}
            </li>
          ))}
        </ul>
      ) : (
        <table className="wp-list-table widefat fixed striped">
          <thead>
            <tr>
              <th style={{ width: 80 }}>File</th>
              <th />
              <th className="column-hide-mobile">Alt text</th>
              <th className="column-hide-mobile" style={{ width: 110 }}>Size</th>
              <th style={{ width: 110 }}>Date</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((i) => (
              <tr key={i.id}>
                <td>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {i.mimeType.startsWith("image/") && <img className="thumb" src={i.url} alt="" loading="lazy" />}
                </td>
                <td>
                  <strong><Link className="row-title" href={`/admin/media/${i.id}`}>{i.title || i.filename}</Link></strong>
                  <span className="description">{i.filename}</span>
                  <div className="row-actions">
                    <span><Link href={`/admin/media/${i.id}`}>Edit</Link></span>
                    <span><a href={i.url} target="_blank">View</a></span>
                  </div>
                </td>
                <td className="column-hide-mobile">{i.alt || <span style={{ color: "#b32d2e" }}>Missing</span>}</td>
                <td className="column-hide-mobile">{kb(i.size)}{i.width ? <><br />{i.width}×{i.height}</> : null}</td>
                <td>{i.createdAt.slice(0, 10)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
