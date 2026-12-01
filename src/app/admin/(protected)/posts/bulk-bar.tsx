"use client";

import { useEffect, useState, useTransition } from "react";
import { bulkPosts } from "./actions";

/** Bulk actions dropdown + WordPress's inline "Bulk Edit" panel, filters and pagination. */
export function BulkBar({
  canPublish,
  trash,
  categories,
  filters,
  pagination,
}: {
  canPublish: boolean;
  trash: boolean;
  categories: { slug: string; name: string }[];
  filters: React.ReactNode;
  pagination: React.ReactNode;
}) {
  const [action, setAction] = useState("-1");

  // "Select all" checkbox in the table header.
  useEffect(() => {
    const all = document.querySelector<HTMLInputElement>("[data-select-all]");
    if (!all) return;
    const h = () => document.querySelectorAll<HTMLInputElement>('#posts-filter input[name="post"]').forEach((c) => (c.checked = all.checked));
    all.addEventListener("change", h);
    return () => all.removeEventListener("change", h);
  }, []);

  return (
    <>
      <div className="tablenav top">
        <div className="actions bulkactions">
          <label htmlFor="bulk-action-selector-top" style={{ position: "absolute", left: -9999 }}>Select bulk action</label>
          <select name="action" id="bulk-action-selector-top" value={action} onChange={(e) => setAction(e.target.value)}>
            <option value="-1">Bulk actions</option>
            {trash ? (
              <>
                <option value="untrash">Restore</option>
                <option value="delete">Delete permanently</option>
              </>
            ) : (
              <>
                <option value="edit">Edit</option>
                {canPublish && <option value="publish">Publish</option>}
                <option value="draft">Switch to draft</option>
                <option value="trash">Move to Trash</option>
              </>
            )}
          </select>
          {action !== "edit" && <button className="button action" onClick={(e) => action === "delete" && !confirm("Delete the selected posts permanently?") && e.preventDefault()}>Apply</button>}
        </div>
        <div className="actions">
          {filters}
          <button className="button" form="posts-filter-get">Filter</button>
        </div>
        {pagination}
      </div>
      {action === "edit" && (
        <fieldset className="postbox" style={{ padding: 12, display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
          <legend style={{ fontWeight: 600, padding: "0 4px" }}>Bulk Edit (applies to the posts ticked below)</legend>
          <label>
            Category
            <br />
            <select name="bulk_category" defaultValue="">
              <option value="">— No Change —</option>
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>{c.name}</option>
              ))}
            </select>
          </label>
          <label>
            Add tags (comma separated)
            <br />
            <input type="text" name="bulk_add_tags" style={{ width: "100%" }} />
          </label>
          <label>
            Remove tags
            <br />
            <input type="text" name="bulk_remove_tags" style={{ width: "100%" }} />
          </label>
          <label>
            Status
            <br />
            <select name="bulk_status" defaultValue="">
              <option value="">— No Change —</option>
              {canPublish && <option value="published">Published</option>}
              <option value="pending">Pending Review</option>
              <option value="draft">Draft</option>
            </select>
          </label>
          <div style={{ display: "flex", gap: 8, alignItems: "end" }}>
            <button type="button" className="button" onClick={() => setAction("-1")}>Cancel</button>
            <button className="button button-primary">Update</button>
          </div>
        </fieldset>
      )}
    </>
  );
}

export function RowAction({ slug, action, label, back, confirm: ask }: { slug: string; action: string; label: string; back: string; confirm?: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (ask && !confirm(ask)) return;
        const fd = new FormData();
        fd.set("action", action);
        fd.set("post", slug);
        fd.set("back", back);
        start(() => bulkPosts(fd));
      }}
    >
      {label}
    </button>
  );
}
