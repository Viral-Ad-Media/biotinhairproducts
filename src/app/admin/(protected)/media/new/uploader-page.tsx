"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { uploadFile } from "../../../_components/uploader";
import type { MediaItem } from "../actions";

export function Uploader() {
  const [drag, setDrag] = useState(false);
  const [rows, setRows] = useState<{ name: string; status: string; item?: MediaItem; error?: boolean }[]>([]);
  const ref = useRef<HTMLInputElement>(null);

  async function onFiles(files: FileList) {
    for (const f of Array.from(files)) {
      const idx = rows.length;
      setRows((r) => [...r, { name: f.name, status: "Uploading…" }]);
      const res = await uploadFile(f, (p) => setRows((r) => r.map((x, i) => (i === idx ? { ...x, status: `Uploading… ${Math.round(p)}%` } : x))));
      setRows((r) => r.map((x, i) => (i === idx ? { name: f.name, status: res.error ?? "Uploaded", item: res.item, error: !!res.error } : x)));
    }
  }

  return (
    <>
      <div
        className={`uploader-inline ${drag ? "drag" : ""}`}
        onDragOver={(e) => (e.preventDefault(), setDrag(true))}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          onFiles(e.dataTransfer.files);
        }}
      >
        <h2>Drop files to upload</h2>
        <p>or</p>
        <button type="button" className="button button-large" onClick={() => ref.current?.click()}>Select Files</button>
        <input ref={ref} type="file" multiple hidden accept="image/*,video/mp4,video/webm,application/pdf" onChange={(e) => e.target.files && onFiles(e.target.files)} />
      </div>
      {rows.length > 0 && (
        <table className="wp-list-table widefat striped" style={{ marginTop: 16, tableLayout: "auto" }}>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                <td>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {r.item?.mimeType.startsWith("image/") && <img src={r.item.url} alt="" className="thumb" style={{ width: 40, height: 40, objectFit: "cover" }} />}
                </td>
                <td>{r.name}</td>
                <td style={{ color: r.error ? "#b32d2e" : undefined }}>{r.status}</td>
                <td>{r.item && <Link href={`/admin/media/${r.item.id}`}>Edit</Link>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
