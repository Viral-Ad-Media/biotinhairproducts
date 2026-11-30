import { Children, isValidElement, type ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { createSlugger } from "@/components/blog/content-blocks";

function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return "";
}

type HeadingTag = "h1" | "h2" | "h3" | "h4" | "h5" | "h6";

function Heading({ as: Tag, id, children }: { as: HeadingTag; id: (text: string) => string; children?: ReactNode }) {
  const hid = id(textOf(Children.toArray(children)));
  return (
    <Tag id={hid} className="group/h relative">
      {children}
      {(Tag === "h2" || Tag === "h3") && (
        <a href={`#${hid}`} aria-label="Link to this section" className="ml-2 font-sans text-[0.7em] text-brand-500 no-underline opacity-0 transition group-hover/h:opacity-100">
          #
        </a>
      )}
    </Tag>
  );
}

export const proseClasses =
  "prose prose-lg max-w-none prose-headings:scroll-mt-28 prose-headings:text-ink prose-h2:mt-14 prose-h2:text-[1.75rem] prose-h3:text-xl prose-p:text-ink-soft prose-p:leading-[1.8] prose-li:text-ink-soft prose-a:font-medium prose-a:text-brand-600 prose-a:decoration-brand-500/40 prose-a:underline-offset-4 hover:prose-a:decoration-brand-500 prose-strong:text-ink prose-img:rounded-2xl prose-img:shadow-md prose-blockquote:rounded-r-2xl prose-blockquote:border-l-4 prose-blockquote:border-brand-500 prose-blockquote:bg-brand-50 prose-blockquote:px-6 prose-blockquote:py-2 prose-blockquote:not-italic prose-blockquote:font-normal prose-blockquote:text-ink [&_blockquote_p]:before:content-none [&_blockquote_p]:after:content-none prose-table:text-base prose-th:bg-ink prose-th:px-4 prose-th:py-3 prose-th:text-white prose-td:px-4 prose-td:py-3 [&_tbody_tr:nth-child(even)]:bg-brand-50/50 prose-li:marker:text-brand-500 prose-hr:border-brand-100";

/**
 * Renders post Markdown. Raw HTML in the source is ignored, so pasted scripts can't run.
 * Pass `slug` (from createSlugger) so headings get ids that match the table of contents.
 */
export function Markdown({ children, slug, bare = false }: { children: string; slug?: (text: string) => string; bare?: boolean }) {
  const id = slug ?? createSlugger();
  const heading = (Tag: HeadingTag) => {
    return function MarkdownHeading({ children }: { children?: ReactNode }) {
      return <Heading as={Tag} id={id}>{children}</Heading>;
    };
  };

  const components: Components = {
    h1: heading("h1"),
    h2: heading("h2"),
    h3: heading("h3"),
    h4: heading("h4"),
    h5: heading("h5"),
    h6: heading("h6"),
    // eslint-disable-next-line @next/next/no-img-element
    img: ({ src, alt }) => <img src={typeof src === "string" ? src : ""} alt={alt ?? ""} loading="lazy" className="mx-auto max-h-[480px] w-auto" />,
    table: ({ children }) => (
      <div className="overflow-x-auto rounded-2xl border border-black/10">
        <table className="!my-0">{children}</table>
      </div>
    ),
    a: ({ href, children }) => {
      const external = typeof href === "string" && /^https?:\/\//.test(href);
      return (
        <a href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
          {children}
        </a>
      );
    },
  };

  const md = (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
      {children}
    </ReactMarkdown>
  );
  return bare ? md : <div className={proseClasses}>{md}</div>;
}
