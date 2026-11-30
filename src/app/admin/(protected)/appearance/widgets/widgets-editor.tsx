"use client";

import { useState, useTransition } from "react";
import type { Widget, WidgetArea } from "@/lib/options";
import { saveWidgets } from "../actions";

const areaLabels: Record<WidgetArea, string> = {
  "footer-1": "Footer column 1",
  "footer-2": "Footer column 2",
  "footer-3": "Footer column 3",
  "after-post": "After each post",
};
const typeLabels: Record<Widget["type"], string> = {
  text: "Text",
  "recent-posts": "Recent Posts",
  categories: "Categories",
  menu: "Navigation Menu",
  product: "Affiliate Product",
};
const blank = (type: Widget["type"]): Widget => {
  switch (type) {
    case "text": return { type, title: "", content: "" };
    case "recent-posts": return { type, title: "Recent Posts", count: 5 };
    case "categories": return { type, title: "Categories" };
    case "menu": return { type, title: "", menu: "footer" };
    case "product": return { type, title: "Our top pick", productId: 0 };
  }
};

export function WidgetsEditor({ initial, products }: { initial: Record<WidgetArea, Widget[]>; products: { id: number; name: string }[] }) {
  const [widgets, setWidgets] = useState(initial);
  const [adding, setAdding] = useState<Record<string, Widget["type"]>>({});
  const [msg, setMsg] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, start] = useTransition();

  const setArea = (a: WidgetArea, list: Widget[]) => (setWidgets((w) => ({ ...w, [a]: list })), setMsg(null));
  const patch = (a: WidgetArea, i: number, p: Partial<Widget>) => setArea(a, widgets[a].map((w, j) => (j === i ? ({ ...w, ...p } as Widget) : w)));
  const move = (a: WidgetArea, i: number, d: number) => {
    const list = [...widgets[a]];
    const j = i + d;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    setArea(a, list);
  };

  return (
    <>
      {msg && <div className={`notice notice-${msg.ok ? "success" : "error"}`}><p>{msg.message}</p></div>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16, marginTop: 12 }}>
        {(Object.keys(areaLabels) as WidgetArea[]).map((a) => (
          <div className="postbox" key={a} style={{ margin: 0 }}>
            <div className="postbox-header"><h2 className="hndle">{areaLabels[a]}</h2></div>
            <div className="inside">
              {widgets[a].length === 0 && <p className="description">No widgets.</p>}
              {widgets[a].map((w, i) => (
                <div className="widget-card" key={i}>
                  <header>
                    <span>{typeLabels[w.type]}{w.title ? `: ${w.title}` : ""}</span>
                    <span style={{ display: "flex", gap: 4 }}>
                      <button type="button" className="button button-small" onClick={() => move(a, i, -1)} disabled={i === 0} aria-label="Move up">↑</button>
                      <button type="button" className="button button-small" onClick={() => move(a, i, 1)} disabled={i === widgets[a].length - 1} aria-label="Move down">↓</button>
                    </span>
                  </header>
                  <div>
                    <label>Title<br /><input type="text" value={w.title} onChange={(e) => patch(a, i, { title: e.target.value })} style={{ width: "100%" }} /></label>
                    {w.type === "text" && (
                      <label>Content <span className="description">(Markdown)</span><br /><textarea rows={4} value={w.content} onChange={(e) => patch(a, i, { content: e.target.value })} style={{ width: "100%" }} /></label>
                    )}
                    {w.type === "recent-posts" && (
                      <label>Number of posts to show: <input type="number" min={1} max={10} className="small-text" value={w.count} onChange={(e) => patch(a, i, { count: Number(e.target.value) })} /></label>
                    )}
                    {w.type === "menu" && (
                      <label>Menu{" "}
                        <select value={w.menu} onChange={(e) => patch(a, i, { menu: e.target.value as "header" | "footer" })}>
                          <option value="header">Header menu</option>
                          <option value="footer">Footer menu</option>
                        </select>
                      </label>
                    )}
                    {w.type === "product" && (
                      <label>Product{" "}
                        <select value={w.productId} onChange={(e) => patch(a, i, { productId: Number(e.target.value) })}>
                          <option value={0}>Choose a product</option>
                          {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                        </select>
                      </label>
                    )}
                    <div><button type="button" className="button-link-delete" onClick={() => setArea(a, widgets[a].filter((_, j) => j !== i))}>Delete</button></div>
                  </div>
                </div>
              ))}
              <div style={{ display: "flex", gap: 6 }}>
                <select value={adding[a] ?? "text"} onChange={(e) => setAdding((x) => ({ ...x, [a]: e.target.value as Widget["type"] }))} aria-label="Widget type">
                  {(Object.keys(typeLabels) as Widget["type"][]).map((t) => <option key={t} value={t}>{typeLabels[t]}</option>)}
                </select>
                <button type="button" className="button" onClick={() => setArea(a, [...widgets[a], blank(adding[a] ?? "text")])}>Add Widget</button>
              </div>
            </div>
          </div>
        ))}
      </div>
      <p className="submit">
        <button type="button" className="button button-primary" disabled={pending} onClick={() => start(async () => setMsg(await saveWidgets(widgets)))}>
          {pending ? "Saving…" : "Save Widgets"}
        </button>
      </p>
    </>
  );
}
