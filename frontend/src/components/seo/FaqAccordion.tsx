import { ChevronDown, HelpCircle } from "lucide-react";
import type { FaqItem } from "@/lib/seo";

/**
 * FAQ ngữ nghĩa dùng <details>/<summary> thuần SSR (không cần client JS),
 * đảm bảo Googlebot đọc đủ 100% nội dung khớp FAQPage JSON-LD.
 */
export function FaqAccordion({
  title = "Câu Hỏi Thường Gặp",
  subtitle,
  items,
  openFirst = true,
}: {
  title?: string;
  subtitle?: string;
  items: FaqItem[];
  openFirst?: boolean;
}) {
  if (!items.length) return null;
  return (
    <section aria-label={title} className="space-y-6">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1c3d31]">
          <HelpCircle className="w-4 h-4 text-[#d4af37]" />
          <span>Hỏi đáp nhanh</span>
        </div>
        <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#1c3d31]">{title}</h2>
        {subtitle && <p className="text-sm sm:text-base text-[#6b7280] max-w-2xl">{subtitle}</p>}
      </div>

      <div className="space-y-3">
        {items.map((item, idx) => (
          <details
            key={item.question}
            open={openFirst && idx === 0}
            className="group bg-white rounded-2xl border border-[#1c3d31]/10 shadow-xs overflow-hidden"
          >
            <summary className="list-none cursor-pointer px-5 py-4 flex items-center justify-between gap-4 font-serif text-base sm:text-lg font-bold text-[#1c3d31] hover:bg-[#f4efeb]/50 transition-colors [&::-webkit-details-marker]:hidden">
              <span>{item.question}</span>
              <ChevronDown className="w-5 h-5 text-[#1c3d31] shrink-0 transition-transform duration-200 group-open:rotate-180" />
            </summary>
            <div className="px-5 pb-5 pt-1 text-sm sm:text-base text-[#2c2c2c] leading-relaxed border-t border-black/5">
              {item.answer}
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
