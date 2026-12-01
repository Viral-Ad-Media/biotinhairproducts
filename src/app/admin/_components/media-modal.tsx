"use client";

import { useEffect, useRef, useState } from "react";
import { listMedia, updateMedia, type MediaItem } from "../(protected)/media/actions";
import { uploadFile } from "./uploader";

/** WordPress-style "Add Media" / "Featured image" / "Create Gallery" modal. */
export function MediaModal({
  title = "Add Media",
  button = "Insert into post",
  multiple = false,
  onClose,
  onSelect,
}: {
  title?: string;
  button?: string;
  multiple?: boolean;
  onClose: () => void;
  onSelect: (items: MediaItem[]) => void;
}) {
  const [tab, setTab] = useState<"library" | "upload">("library");
  const [items, setItems] = useState<MediaItem[] | null>(null);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const t = setTimeout(() => listMedia(search).then(setItems), 200);
    return () => clearTimeout(t);
  }, [search]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const current = items?.find((i) => i.id === selected[selected.length - 1]);
  const toggle = (id: number) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : multiple ? [...s, id] : [id]));

  async function handleFiles(files: FileList | File[]) {
    setError(null);
    const uploaded: MediaItem[] = [];
    for (const f of Array.from(files)) {
      setBusy(`Uploading ${f.name}…`);
      try {
        const res = await uploadFile(f, (p) => setBusy(`Uploading ${f.name}… ${Math.round(p)}%`));
        if (res.error) setError(res.error);
        if (res.item) uploaded.push(res.item);
      } catch (e) {
        setError((e as Error).message);
      }
    }
    setBusy(null);
    if (uploaded.length) {
      setItems((cur) => [...uploaded, ...(cur ?? [])]);
      setSelected((s) => (multiple ? [...s, ...uploaded.map((u) => u.id)] : [uploaded[0].id]));
      setTab("library");
    }
  }

  const patch = (id: number, data: Partial<MediaItem>) => setItems((cur) => cur?.map((i) => (i.id === id ? { ...i, ...data } : i)) ?? null);

  return (
    <>
      <div className="media-modal-backdrop" onClick={onClose} />
      <div className="media-modal" role="dialog" aria-label={title}>
        <div className="media-modal-header">
          <h1>{title}</h1>
          <button className="media-modal-close" onClick={onClose} aria-label="Close dialog">×</button>
        </div>
        <div style={{ display: "flex", gap: 0, borderBottom: "1px solid #dcdcde", padding: "0 16px" }}>
          {(["upload", "library"] as const).map((t) => (
            <button key={t} type="button" className={`wp-switch-editor ${tab === t ? "active" : ""}`} style={{ background: tab === t ? "#fff" : undefined }} onClick={() => setTab(t)}>
              {t === "upload" ? "Upload files" : "Media Library"}
            </button>
          ))}
        </div>
        <div className="media-modal-body">
          <div className="media-frame-content">
            {error && <div className="notice notice-error"><p>{error}</p></div>}
            {busy && <div className="notice notice-info"><p>{busy}</p></div>}
            {tab === "upload" ? (
              <div
                className={`uploader-inline ${drag ? "drag" : ""}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDrag(true);
                }}
                onDragLeave={() => setDrag(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDrag(false);
                  handleFiles(e.dataTransfer.files);
                }}
              >
                <h2>Drop files to upload</h2>
                <p>or</p>
                <button type="button" className="button button-hero button-large" onClick={() => fileRef.current?.click()}>Select Files</button>
                <input ref={fileRef} type="file" multiple hidden accept="image/*,video/mp4,video/webm,application/pdf" onChange={(e) => e.target.files && handleFiles(e.target.files)} />
                <p className="description" style={{ marginTop: 16 }}>Maximum upload file size: 4 MB, or much larger when Vercel Blob storage is connected.</p>
              </div>
            ) : (
              <>
                <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 12 }}>
                  <input type="search" placeholder="Search media" value={search} onChange={(e) => setSearch(e.target.value)} />
                </div>
                {!items ? (
                  <p>Loading…</p>
                ) : items.length === 0 ? (
                  <p>No media items found.</p>
                ) : (
                  <ul className="attachments">
                    {items.map((i) => (
                      <li key={i.id} className={`attachment ${selected.includes(i.id) ? "selected" : ""}`} onClick={() => toggle(i.id)} title={i.filename}>
                        {i.mimeType.startsWith("image/") ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={i.url} alt={i.alt} loading="lazy" />
                        ) : (
                          <div style={{ padding: 10, fontSize: 12, wordBreak: "break-all" }}>{i.filename}</div>
                        )}
                        {selected.includes(i.id) && <span className="check">✓</span>}
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
          <div className="media-sidebar">
            {current ? (
              <>
                <h2>Attachment details</h2>
                {current.mimeType.startsWith("image/") && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={current.url} alt="" style={{ maxWidth: "100%", maxHeight: 160, display: "block", marginBottom: 8 }} />
                )}
                <p style={{ margin: "0 0 12px", fontSize: 12 }}>
                  <strong>{current.filename}</strong>
                  <br />
                  {current.width && current.height ? `${current.width} by ${current.height} pixels` : current.mimeType}
                </p>
                <label>
                  <span>Alternative Text</span>
                  <textarea rows={2} value={current.alt} onChange={(e) => patch(current.id, { alt: e.target.value })} onBlur={(e) => updateMedia(current.id, { alt: e.target.value })} />
                </label>
                <p className="description" style={{ fontSize: 12 }}>Describe the image. Include the focus keyword where it fits naturally; Rank Math checks image alt text.</p>
                <label>
                  <span>Title</span>
                  <input type="text" value={current.title} onChange={(e) => patch(current.id, { title: e.target.value })} onBlur={(e) => updateMedia(current.id, { title: e.target.value })} />
                </label>
                <label>
                  <span>File URL</span>
                  <input type="text" readOnly value={current.url} onFocus={(e) => e.target.select()} />
                </label>
              </>
            ) : (
              <p className="description" style={{ marginTop: 16 }}>Select an item to see its details.</p>
            )}
          </div>
        </div>
        <div className="media-modal-footer">
          {multiple && selected.length > 0 && <span style={{ marginRight: "auto", alignSelf: "center" }}>{selected.length} selected</span>}
          <button
            type="button"
            className="button button-primary button-large"
            disabled={!selected.length}
            onClick={() => onSelect(selected.map((id) => items!.find((i) => i.id === id)!).filter(Boolean))}
          >
            {button}
          </button>
        </div>
      </div>
    </>
  );
}
