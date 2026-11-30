"use client";

import { useState } from "react";
import {
  META_DESCRIPTION_MAX,
  META_DESCRIPTION_MIN,
  SEO_TITLE_MAX,
  effectiveDescription,
  effectiveSeoTitle,
  groupLabels,
  scoreColor,
  type SeoGroup,
  type SeoResult,
} from "@/lib/seo/analyze";

export type SeoFields = {
  title: string;
  seoTitle: string;
  seoDescription: string;
  excerpt: string;
  slug: string;
  focusKeyword: string;
  secondaryKeywords: string[];
};

function Highlight({ text, kw }: { text: string; kw: string }) {
  if (!kw.trim()) return <>{text}</>;
  const parts = text.split(new RegExp(`(${kw.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi"));
  return <>{parts.map((p, i) => (i % 2 ? <mark key={i}>{p}</mark> : p))}</>;
}

function LengthBar({ len, min, max }: { len: number; min: number; max: number }) {
  const pct = Math.min(100, (len / max) * 100);
  const color = len === 0 ? "#ed5e5e" : len > max ? "#ed5e5e" : len < min ? "#ffbd00" : "#10ac84";
  return (
    <div className="rm-length">
      <span style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

/** Rank Math's metabox: snippet preview + editor, focus keywords and the live check list. */
export function RankMathPanel({
  fields,
  set,
  result,
  siteUrl,
  minScore,
}: {
  fields: SeoFields;
  set: (patch: Partial<SeoFields>) => void;
  result: SeoResult;
  siteUrl: string;
  minScore: number;
}) {
  const [tab, setTab] = useState<"general" | "keywords">("general");
  const [editSnippet, setEditSnippet] = useState(false);
  const [open, setOpen] = useState<Record<SeoGroup, boolean>>({ basic: true, additional: true, title: false, content: false });
  const [kwInput, setKwInput] = useState("");
  const keywords = [fields.focusKeyword, ...fields.secondaryKeywords].filter(Boolean);
  const title = effectiveSeoTitle(fields);
  const desc = effectiveDescription(fields);
  const host = siteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "");

  const addKeyword = (raw: string) => {
    const k = raw.trim().replace(/,$/, "");
    if (!k) return;
    if (!fields.focusKeyword) set({ focusKeyword: k });
    else if (![fields.focusKeyword, ...fields.secondaryKeywords].some((x) => x.toLowerCase() === k.toLowerCase())) set({ secondaryKeywords: [...fields.secondaryKeywords, k] });
    setKwInput("");
  };
  const removeKeyword = (i: number) => {
    if (i === 0) set({ focusKeyword: fields.secondaryKeywords[0] ?? "", secondaryKeywords: fields.secondaryKeywords.slice(1) });
    else set({ secondaryKeywords: fields.secondaryKeywords.filter((_, j) => j !== i - 1) });
  };
  const makePrimary = (i: number) => {
    if (i === 0) return;
    const all = [...keywords];
    const [k] = all.splice(i, 1);
    set({ focusKeyword: k, secondaryKeywords: all });
  };

  const groups = (Object.keys(groupLabels) as SeoGroup[]).map((g) => {
    const checks = result.checks.filter((c) => c.group === g);
    return { g, checks, errors: checks.filter((c) => c.result < 1).length };
  });

  return (
    <div className="postbox rank-math-box" id="rank-math-metabox">
      <div className="postbox-header">
        <h2 className="hndle" style={{ display: "flex", gap: 10, alignItems: "center" }}>
          Rank Math SEO
          <span className={`rank-math-score ${scoreColor(result.score)}`}>{result.score} / 100</span>
          {result.score < minScore && <span style={{ fontWeight: 400, fontSize: 12, color: "#b32d2e" }}>Needs {minScore}+ to publish</span>}
        </h2>
      </div>
      <div className="inside">
        <div className="rm-tabs">
          <button type="button" className={tab === "general" ? "active" : ""} onClick={() => setTab("general")}>General</button>
          <button type="button" className={tab === "keywords" ? "active" : ""} onClick={() => setTab("keywords")}>Keyword stats</button>
        </div>

        {tab === "general" ? (
          <>
            <div className="rm-field">
              <label>Preview</label>
              <div className="rm-serp">
                <div className="url">
                  <span className="fav">{host.slice(0, 1).toUpperCase()}</span>
                  <span>
                    {host}
                    <small>
                      https://{host} › {fields.slug || "post-slug"}
                    </small>
                  </span>
                </div>
                <div className="title">
                  <Highlight text={title.length > SEO_TITLE_MAX + 5 ? `${title.slice(0, SEO_TITLE_MAX)}…` : title || "Add a title"} kw={fields.focusKeyword} />
                </div>
                <div className="desc">
                  <Highlight text={desc.length > META_DESCRIPTION_MAX ? `${desc.slice(0, META_DESCRIPTION_MAX)}…` : desc || "Add a meta description"} kw={fields.focusKeyword} />
                </div>
              </div>
              <p style={{ marginTop: 8 }}>
                <button type="button" className="button" onClick={() => setEditSnippet((e) => !e)}>{editSnippet ? "Close editor" : "Edit Snippet"}</button>
              </p>
            </div>

            {editSnippet && (
              <div style={{ background: "#f6f7f7", padding: 12, borderRadius: 6, marginBottom: 14 }}>
                <div className="rm-field">
                  <label>
                    Title <span style={{ fontWeight: 400 }}>{title.length} / {SEO_TITLE_MAX}</span>
                  </label>
                  <input type="text" value={fields.seoTitle} placeholder={fields.title} onChange={(e) => set({ seoTitle: e.target.value })} />
                  <LengthBar len={title.length} min={30} max={SEO_TITLE_MAX} />
                </div>
                <div className="rm-field">
                  <label>Permalink</label>
                  <input type="text" value={fields.slug} onChange={(e) => set({ slug: e.target.value })} />
                </div>
                <div className="rm-field">
                  <label>
                    Description <span style={{ fontWeight: 400 }}>{desc.length} / {META_DESCRIPTION_MAX}</span>
                  </label>
                  <textarea rows={3} value={fields.seoDescription} placeholder={fields.excerpt || "Defaults to the excerpt"} onChange={(e) => set({ seoDescription: e.target.value })} />
                  <LengthBar len={desc.length} min={META_DESCRIPTION_MIN} max={META_DESCRIPTION_MAX} />
                </div>
              </div>
            )}

            <div className="rm-field">
              <label>
                Focus Keyword <span style={{ fontWeight: 400, color: "#646970" }}>First is primary. Add a second one, like your workflow does.</span>
              </label>
              <div className="rm-keywords">
                {keywords.map((k, i) => (
                  <span key={k + i} className={`kw ${i === 0 ? "primary" : ""}`} title={i === 0 ? "Primary focus keyword" : "Click to make primary"} onClick={() => makePrimary(i)} style={{ cursor: i ? "pointer" : "default" }}>
                    {k}
                    <button type="button" onClick={(e) => (e.stopPropagation(), removeKeyword(i))} className="ntdelbutton" style={{ color: "inherit", width: 14, height: 14 }} aria-label={`Remove ${k}`}>
                      ×
                    </button>
                  </span>
                ))}
                <input
                  type="text"
                  value={kwInput}
                  placeholder={keywords.length ? "Add another keyword" : "Example: biotin shampoo"}
                  onChange={(e) => (e.target.value.endsWith(",") ? addKeyword(e.target.value) : setKwInput(e.target.value))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addKeyword(kwInput);
                    }
                  }}
                  onBlur={() => addKeyword(kwInput)}
                />
              </div>
            </div>

            {groups.map(({ g, checks, errors }) => (
              <div className="rm-group" key={g}>
                <button type="button" onClick={() => setOpen((o) => ({ ...o, [g]: !o[g] }))} aria-expanded={open[g]}>
                  <span>{groupLabels[g]}</span>
                  <span className={`rm-errors ${errors ? "" : "zero"}`}>{errors ? `${errors} Error${errors === 1 ? "" : "s"}` : "All Good"}</span>
                </button>
                {open[g] && (
                  <ul>
                    {checks.map((c) => (
                      <li key={c.id}>
                        <span className={`rm-icon ${c.result >= 1 ? "pass" : c.result > 0 ? "warn" : "fail"}`}>{c.result >= 1 ? "✓" : c.result > 0 ? "!" : "×"}</span>
                        <span>{c.message}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </>
        ) : (
          <table className="wp-list-table widefat striped" style={{ tableLayout: "auto" }}>
            <thead>
              <tr>
                <th>Keyword</th>
                <th>Uses</th>
                <th>Density</th>
                <th>In a subheading</th>
              </tr>
            </thead>
            <tbody>
              {fields.focusKeyword && (
                <tr>
                  <td><strong>{fields.focusKeyword}</strong> (primary)</td>
                  <td>{result.stats.keywordCount}</td>
                  <td>{result.stats.density}% <span className="description">target 1–2.5%</span></td>
                  <td>{result.checks.find((c) => c.id === "kw-in-subheading")?.result ? "Yes" : "No"}</td>
                </tr>
              )}
              {result.stats.secondary.map((s) => (
                <tr key={s.keyword}>
                  <td>{s.keyword}</td>
                  <td>{s.count} {s.count < 2 && <span style={{ color: "#b32d2e" }}>(use at least 2×)</span>}</td>
                  <td>{s.density}% <span className="description">target 0.4–1%</span></td>
                  <td>{s.inSubheading ? "Yes" : "No"}</td>
                </tr>
              ))}
              <tr>
                <td colSpan={4} className="description">
                  {result.stats.words} words · {result.stats.internalLinks} internal and {result.stats.externalLinks} external links · {result.stats.images} images/products · longest paragraph {result.stats.longestParagraph} words
                </td>
              </tr>
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
