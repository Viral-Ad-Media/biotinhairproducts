"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { deleteMedia, saveEditedImage, updateMedia, type MediaItem } from "../actions";

type Crop = { x: number; y: number; w: number; h: number }; // fractions of the (rotated) image

export function MediaEdit({ item, bundled }: { item: MediaItem; bundled: boolean }) {
  const router = useRouter();
  const [alt, setAlt] = useState(item.alt);
  const [title, setTitle] = useState(item.title);
  const [saved, setSaved] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const isImage = item.mimeType.startsWith("image/") && item.mimeType !== "image/svg+xml";

  return (
    <div className="imgedit-wrap" style={{ marginTop: 16 }}>
      <div>
        {editing && isImage ? (
          <ImageEditor
            item={item}
            onCancel={() => setEditing(false)}
            onSaved={(newItem) => {
              setEditing(false);
              setSaved(newItem.id === item.id ? "Image saved." : "Edited copy saved to the library.");
              if (newItem.id !== item.id) router.push(`/admin/media/${newItem.id}`);
              else router.refresh();
            }}
          />
        ) : (
          <div style={{ background: "#fff", border: "1px solid #c3c4c7", padding: 16, textAlign: "center" }}>
            {item.mimeType.startsWith("image/") ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`${item.url}${item.url.startsWith("/media/") ? `?v=${item.size}` : ""}`} alt={alt} style={{ maxWidth: "100%", maxHeight: 520 }} />
            ) : item.mimeType.startsWith("video/") ? (
              <video src={item.url} controls style={{ maxWidth: "100%" }} />
            ) : (
              <a href={item.url} target="_blank">{item.filename}</a>
            )}
            {isImage && (
              <p>
                <button type="button" className="button" onClick={() => setEditing(true)}>Edit Image</button>
              </p>
            )}
            {isImage && bundled && <p className="description">This image came with the site, so edits are saved as a new copy in the library.</p>}
          </div>
        )}
      </div>
      <div className="postbox" style={{ minWidth: 0 }}>
        <div className="postbox-header"><h2 className="hndle">Save</h2></div>
        <div className="inside">
          {saved && <div className="notice notice-success"><p>{saved}</p></div>}
          <p>
            <strong>File URL:</strong>
            <input type="text" readOnly value={item.url} onFocus={(e) => e.target.select()} style={{ width: "100%" }} />
          </p>
          <p>
            <strong>File name:</strong> {item.filename}
            <br />
            <strong>File type:</strong> {item.mimeType}
            <br />
            {item.size != null && (
              <>
                <strong>File size:</strong> {item.size > 1048576 ? `${(item.size / 1048576).toFixed(1)} MB` : `${Math.round(item.size / 1024)} KB`}
                <br />
              </>
            )}
            {item.width && (
              <>
                <strong>Dimensions:</strong> {item.width} by {item.height} pixels
                <br />
              </>
            )}
            <strong>Uploaded on:</strong> {new Date(item.createdAt).toLocaleDateString()}
          </p>
          <label style={{ display: "block", marginBottom: 10 }}>
            <strong>Alternative Text</strong>
            <textarea rows={3} value={alt} onChange={(e) => setAlt(e.target.value)} style={{ width: "100%" }} />
            <span className="description">Describe the purpose of the image. Leave empty if it is purely decorative.</span>
          </label>
          <label style={{ display: "block", marginBottom: 10 }}>
            <strong>Title</strong>
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} style={{ width: "100%" }} />
          </label>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <button
              type="button"
              className="submitdelete"
              onClick={async () => {
                if (!confirm("You are about to permanently delete this item from your site.")) return;
                await deleteMedia(item.id);
                router.push("/admin/media");
              }}
            >
              Delete permanently
            </button>
            <button
              type="button"
              className="button button-primary"
              onClick={async () => {
                await updateMedia(item.id, { alt, title });
                setSaved("Media file updated.");
              }}
            >
              Update
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ImageEditor({ item, onCancel, onSaved }: { item: MediaItem; onCancel: () => void; onSaved: (i: MediaItem) => void }) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [rotation, setRotation] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [crop, setCrop] = useState<Crop | null>(null);
  const [ratio, setRatio] = useState("free");
  const [scaleW, setScaleW] = useState<number | "">("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const dragStart = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const i = new Image();
    i.crossOrigin = "anonymous";
    i.onload = () => setImg(i);
    i.onerror = () => setError("Couldn't load this image for editing.");
    i.src = item.url + (item.url.startsWith("/media/") ? `?v=${item.size}` : "");
  }, [item]);

  // Draw the rotated/flipped full image into a base canvas.
  const { base, preview, tainted } = useMemo(() => {
    if (!img) return { base: null, preview: "", tainted: false };
    const swap = rotation % 180 !== 0;
    const c = document.createElement("canvas");
    c.width = swap ? img.naturalHeight : img.naturalWidth;
    c.height = swap ? img.naturalWidth : img.naturalHeight;
    const ctx = c.getContext("2d")!;
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
    ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    try {
      return { base: c, preview: c.toDataURL("image/png"), tainted: false };
    } catch {
      return { base: null, preview: "", tainted: true };
    }
  }, [img, rotation, flipH, flipV]);

  // A new rotation or flip clears the crop selection.
  const transform = `${rotation}|${flipH}|${flipV}`;
  const [lastTransform, setLastTransform] = useState(transform);
  if (transform !== lastTransform) {
    setLastTransform(transform);
    setCrop(null);
  }
  const shownError = error ?? (tainted ? "This image is hosted on another site that doesn't allow editing. Download it and upload it to the library first." : null);
  const outW = base ? Math.round((crop?.w ?? 1) * base.width) : 0;
  const outH = base ? Math.round((crop?.h ?? 1) * base.height) : 0;
  const finalW = scaleW && scaleW < outW ? scaleW : outW;
  const finalH = outW ? Math.round((outH * finalW) / outW) : 0;

  const pos = (e: React.PointerEvent) => {
    const r = boxRef.current!.querySelector("img")!.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
  };
  const ratioValue = ratio === "free" ? null : ratio.split(":").map(Number).reduce((a, b) => a / b);

  const onMove = (e: React.PointerEvent) => {
    if (!dragStart.current || !base) return;
    const p = pos(e);
    const s = dragStart.current;
    let w = Math.abs(p.x - s.x);
    let h = Math.abs(p.y - s.y);
    if (ratioValue) {
      // keep the aspect ratio in pixels
      const pxRatio = ratioValue * (base.height / base.width);
      if (w / h > pxRatio) w = h * pxRatio;
      else h = w / pxRatio;
    }
    setCrop({ x: p.x < s.x ? s.x - w : s.x, y: p.y < s.y ? s.y - h : s.y, w, h });
  };

  async function save() {
    if (!base) return;
    setBusy(true);
    const c = document.createElement("canvas");
    c.width = finalW;
    c.height = finalH;
    const ctx = c.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(base, (crop?.x ?? 0) * base.width, (crop?.y ?? 0) * base.height, outW, outH, 0, 0, finalW, finalH);
    const type = item.mimeType === "image/png" ? "image/png" : item.mimeType === "image/webp" ? "image/webp" : "image/jpeg";
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, type, 0.9));
    if (!blob) return (setBusy(false), setError("Couldn't export the image."));
    const fd = new FormData();
    fd.set("file", new File([blob], item.filename, { type }));
    fd.set("width", String(finalW));
    fd.set("height", String(finalH));
    const res = await saveEditedImage(item.id, fd);
    setBusy(false);
    if (res.error) setError(res.error);
    else if (res.item) onSaved(res.item);
  }

  return (
    <div className="postbox" style={{ padding: 12 }}>
      {shownError && <div className="notice notice-error"><p>{shownError}</p></div>}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
        <button type="button" className="button" onClick={() => setRotation((r) => (r + 270) % 360)}>⟲ Rotate left</button>
        <button type="button" className="button" onClick={() => setRotation((r) => (r + 90) % 360)}>⟳ Rotate right</button>
        <button type="button" className="button" onClick={() => setFlipH((f) => !f)}>⇋ Flip horizontal</button>
        <button type="button" className="button" onClick={() => setFlipV((f) => !f)}>⇵ Flip vertical</button>
        <select value={ratio} onChange={(e) => (setRatio(e.target.value), setCrop(null))} aria-label="Crop aspect ratio">
          <option value="free">Crop: free</option>
          <option value="1:1">Crop: 1:1 square</option>
          <option value="16:9">Crop: 16:9</option>
          <option value="4:3">Crop: 4:3</option>
          <option value="3:2">Crop: 3:2</option>
          <option value="2:3">Crop: 2:3 (Pinterest)</option>
        </select>
        {crop && <button type="button" className="button" onClick={() => setCrop(null)}>Clear selection</button>}
      </div>
      <p className="description">Drag on the image to select the area to crop.</p>
      <div
        ref={boxRef}
        className="imgedit-canvas"
        onPointerDown={(e) => {
          if (!preview) return;
          (e.target as Element).setPointerCapture?.(e.pointerId);
          dragStart.current = pos(e);
          setCrop(null);
        }}
        onPointerMove={onMove}
        onPointerUp={() => (dragStart.current = null)}
        style={{ touchAction: "none" }}
      >
        {preview ? (
          <div style={{ position: "relative", display: "inline-block", lineHeight: 0 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview} alt="" draggable={false} style={{ maxWidth: "100%", maxHeight: 480 }} />
            {crop && crop.w > 0.01 && (
              <div className="imgedit-crop" style={{ left: `${crop.x * 100}%`, top: `${crop.y * 100}%`, width: `${crop.w * 100}%`, height: `${crop.h * 100}%` }} />
            )}
          </div>
        ) : (
          <p>Loading…</p>
        )}
      </div>
      <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginTop: 10 }}>
        <span>Selection: {outW} × {outH}px</span>
        <label>
          Scale to width{" "}
          <input type="number" min={16} max={outW || undefined} value={scaleW} placeholder={String(outW)} onChange={(e) => setScaleW(e.target.value ? Number(e.target.value) : "")} className="small-text" style={{ width: 90 }} /> px
        </label>
        <span>Result: {finalW} × {finalH}px</span>
        <span style={{ marginLeft: "auto", display: "flex", gap: 6 }}>
          <button type="button" className="button" onClick={onCancel}>Cancel</button>
          <button type="button" className="button button-primary" disabled={busy || !preview} onClick={save}>{busy ? "Saving…" : "Save Edits"}</button>
        </span>
      </div>
    </div>
  );
}
