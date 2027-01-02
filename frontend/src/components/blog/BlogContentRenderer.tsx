import React from "react";
import { safeImageUrl } from "@/components/portal/PortalKit";

function safeHref(raw: string): string | null {
  const s = raw.trim();
  if (/^\/(?![/\\])/.test(s)) return s;
  try {
    const u = new URL(s);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Render các định dạng inline an toàn (**đậm**, *nghiêng*, [link](url)) bằng JSX thuần, không HTML thô. */
function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)\s]+\))/g;
  let last = 0;
  let idx = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) nodes.push(text.slice(last, m.index));
    const tok = m[0];
    const k = `${keyPrefix}-${idx++}`;
    if (tok.startsWith("**") && tok.endsWith("**")) {
      nodes.push(
        <strong key={k} className="font-semibold text-[#1c3d31]">
          {tok.slice(2, -2)}
        </strong>,
      );
    } else if (tok.startsWith("*") && tok.endsWith("*")) {
      nodes.push(
        <em key={k} className="italic">
          {tok.slice(1, -1)}
        </em>,
      );
    } else {
      const lm = tok.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
      const href = lm ? safeHref(lm[2]) : null;
      if (lm && href) {
        const ext = /^https?:\/\//i.test(href);
        nodes.push(
          <a
            key={k}
            href={href}
            target={ext ? "_blank" : undefined}
            rel={ext ? "noopener noreferrer" : undefined}
            className="font-semibold text-[#1c3d31] underline decoration-[#d4af37] underline-offset-2 hover:text-[#b88924]"
          >
            {lm[1]}
          </a>,
        );
      } else {
        nodes.push(tok);
      }
    }
    last = re.lastIndex;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

/**
 * Render nội dung bài viết Cẩm nang an toàn (chống XSS, không dùng dangerouslySetInnerHTML).
 * Hỗ trợ: tiêu đề (#, ##, ###), in đậm (**...**), in nghiêng (*...*), danh sách (- / 1.),
 * trích dẫn (>), ảnh (![alt](url)), liên kết ([text](url)) và đoạn văn thường.
 */
export function BlogContentRenderer({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let bi = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const line = raw.trim();
    if (!line) {
      i++;
      continue;
    }

    const imgMatch = line.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
    if (imgMatch) {
      const src = safeImageUrl(imgMatch[2]);
      const alt = imgMatch[1].trim() || "Ảnh minh họa bài viết";
      if (src) {
        blocks.push(
          <figure key={`b-${bi++}`} className="my-4 space-y-1.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={alt}
              loading="lazy"
              className="w-full rounded-xl border border-black/10 object-cover max-h-[480px]"
            />
            {imgMatch[1].trim() && (
              <figcaption className="text-xs text-center text-[#6b7280] italic">
                {imgMatch[1].trim()}
              </figcaption>
            )}
          </figure>,
        );
      }
      i++;
      continue;
    }

    if (line.startsWith("### ")) {
      blocks.push(
        <h4 key={`b-${bi++}`} className="font-serif text-lg font-bold text-[#1c3d31] pt-2">
          {renderInline(line.slice(4), `h3-${bi}`)}
        </h4>,
      );
      i++;
      continue;
    }
    if (line.startsWith("## ")) {
      blocks.push(
        <h3 key={`b-${bi++}`} className="font-serif text-xl sm:text-2xl font-bold text-[#1c3d31] pt-3">
          {renderInline(line.slice(3), `h2-${bi}`)}
        </h3>,
      );
      i++;
      continue;
    }
    if (line.startsWith("# ")) {
      blocks.push(
        <h2 key={`b-${bi++}`} className="font-serif text-2xl font-bold text-[#1c3d31] pt-3">
          {renderInline(line.slice(2), `h1-${bi}`)}
        </h2>,
      );
      i++;
      continue;
    }

    if (line.startsWith("> ")) {
      const qLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("> ")) {
        qLines.push(lines[i].trim().slice(2));
        i++;
      }
      blocks.push(
        <blockquote
          key={`b-${bi++}`}
          className="border-l-4 border-[#d4af37] bg-[#faf8f5] px-4 py-3 rounded-r-xl italic text-[#374151]"
        >
          {renderInline(qLines.join(" "), `q-${bi}`)}
        </blockquote>,
      );
      continue;
    }

    if (/^[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ""));
        i++;
      }
      blocks.push(
        <ul key={`b-${bi++}`} className="list-disc pl-6 space-y-1.5">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item, `ul-${bi}-${idx}`)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i++;
      }
      blocks.push(
        <ol key={`b-${bi++}`} className="list-decimal pl-6 space-y-1.5">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item, `ol-${bi}-${idx}`)}</li>
          ))}
        </ol>,
      );
      continue;
    }

    blocks.push(
      <p key={`b-${bi++}`}>{renderInline(line, `p-${bi}`)}</p>,
    );
    i++;
  }

  return (
    <div className="space-y-4 text-sm sm:text-base text-[#2c2c2c] leading-relaxed">{blocks}</div>
  );
}
