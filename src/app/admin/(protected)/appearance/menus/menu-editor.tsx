"use client";

import { useState, useTransition } from "react";
import type { MenuItem } from "@/lib/options";
import { saveMenu } from "../actions";

/** Like Appearance → Menus: add pages, posts, categories or custom links, then reorder and rename them. */
export function MenuEditor({ location, initial, usingDefault, sources }: { location: "header" | "footer"; initial: MenuItem[]; usingDefault: boolean; sources: Record<string, MenuItem[]> }) {
  const [items, setItems] = useState<MenuItem[]>(initial);
  const [open, setOpen] = useState<number | null>(null);
  const [custom, setCustom] = useState({ label: "", url: "https://" });
  const [picked, setPicked] = useState<Record<string, string[]>>({});
  const [msg, setMsg] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, start] = useTransition();
  const [dirty, setDirty] = useState(false);

  const update = (next: MenuItem[]) => (setItems(next), setDirty(true), setMsg(null));
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    update(next);
    setOpen(open === i ? j : open);
  };

  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(220px, 1fr) minmax(0, 2fr)", gap: 20 }} className="col-wrap">
      <div>
        <h2 style={{ fontSize: 14, marginTop: 0 }}>Add menu items</h2>
        {Object.entries(sources).map(([group, list]) => (
          <details key={group} className="postbox" style={{ padding: 0 }} open={group === "Pages"}>
            <summary style={{ padding: "10px 12px", fontWeight: 600, cursor: "pointer" }}>{group}</summary>
            <div className="inside" style={{ maxHeight: 220, overflow: "auto" }}>
              {list.length === 0 && <p className="description">Nothing here yet.</p>}
              {list.map((s) => (
                <label key={s.url} style={{ display: "block", marginBottom: 4 }}>
                  <input
                    type="checkbox"
                    checked={(picked[group] ?? []).includes(s.url)}
                    onChange={(e) => setPicked((p) => ({ ...p, [group]: e.target.checked ? [...(p[group] ?? []), s.url] : (p[group] ?? []).filter((u) => u !== s.url) }))}
                  />{" "}
                  {s.label}
                </label>
              ))}
            </div>
            <div style={{ padding: "0 12px 12px", textAlign: "right" }}>
              <button
                type="button"
                className="button"
                disabled={!(picked[group] ?? []).length}
                onClick={() => {
                  update([...items, ...list.filter((s) => (picked[group] ?? []).includes(s.url))]);
                  setPicked((p) => ({ ...p, [group]: [] }));
                }}
              >
                Add to Menu
              </button>
            </div>
          </details>
        ))}
        <details className="postbox" style={{ padding: 0 }}>
          <summary style={{ padding: "10px 12px", fontWeight: 600, cursor: "pointer" }}>Custom Links</summary>
          <div className="inside">
            <div className="rm-field"><label>URL</label><input type="text" value={custom.url} onChange={(e) => setCustom({ ...custom, url: e.target.value })} style={{ width: "100%" }} /></div>
            <div className="rm-field"><label>Link Text</label><input type="text" value={custom.label} onChange={(e) => setCustom({ ...custom, label: e.target.value })} style={{ width: "100%" }} /></div>
            <p style={{ textAlign: "right", margin: 0 }}>
              <button type="button" className="button" disabled={!custom.label || custom.url.length < 2} onClick={() => (update([...items, { ...custom, newTab: /^https?:/.test(custom.url) }]), setCustom({ label: "", url: "https://" }))}>
                Add to Menu
              </button>
            </p>
          </div>
        </details>
      </div>

      <div className="postbox" style={{ margin: 0 }}>
        <div className="postbox-header"><h2 className="hndle">{location === "header" ? "Header" : "Footer"} menu structure</h2></div>
        <div className="inside">
          {usingDefault && !dirty && <p className="description">This menu isn&apos;t saved yet, so the site shows these default links. Save to make it yours.</p>}
          {msg && <div className={`notice notice-${msg.ok ? "success" : "error"}`}><p>{msg.message}</p></div>}
          {items.length === 0 && <p className="description">Add items from the column on the left.</p>}
          {items.map((it, i) => (
            <div className="menu-item-bar" key={i}>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <strong>{it.label}</strong>
                <span className="row">
                  <span className="description" style={{ fontSize: 12 }}>{it.url.startsWith("/category/") ? "Category" : /^https?:/.test(it.url) ? "Custom Link" : "Page"}</span>
                  <button type="button" className="button button-small" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up">↑</button>
                  <button type="button" className="button button-small" onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label="Move down">↓</button>
                  <button type="button" className="button button-small" onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i}>{open === i ? "Close" : "Edit"}</button>
                </span>
              </div>
              {open === i && (
                <>
                  <div className="row">
                    <label style={{ flex: 1 }}>Navigation Label<br /><input type="text" value={it.label} onChange={(e) => update(items.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} style={{ width: "100%" }} /></label>
                    <label style={{ flex: 1 }}>URL<br /><input type="text" value={it.url} onChange={(e) => update(items.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} style={{ width: "100%" }} /></label>
                  </div>
                  <div className="row" style={{ justifyContent: "space-between" }}>
                    <label><input type="checkbox" checked={!!it.newTab} onChange={(e) => update(items.map((x, j) => (j === i ? { ...x, newTab: e.target.checked } : x)))} /> Open link in a new tab</label>
                    <button type="button" className="button-link-delete" onClick={() => (update(items.filter((_, j) => j !== i)), setOpen(null))}>Remove</button>
                  </div>
                </>
              )}
            </div>
          ))}
          <p style={{ marginBottom: 0, display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <button
              type="button"
              className="button button-primary"
              disabled={pending}
              onClick={() => start(async () => {
                const r = await saveMenu(location, items);
                setMsg(r);
                if (r.ok) setDirty(false);
              })}
            >
              {pending ? "Saving…" : "Save Menu"}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
