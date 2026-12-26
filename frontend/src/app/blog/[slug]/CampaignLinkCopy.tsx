"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Link2 } from "lucide-react";
import { CopyButton } from "@/components/ui/CopyButton";
import { trackEvent } from "@/lib/tracking";

const KEYS = ["source", "medium", "campaign"] as const;

/** Tạo & sao chép link chiến dịch (utm_* + ref affiliate) cho bài viết; canonical không bị ảnh hưởng. */
export function CampaignLinkCopy({ slug }: { slug: string }) {
  const pathname = usePathname();
  const [utm, setUtm] = useState({ source: "facebook", medium: "social", campaign: slug, ref: "" });
  const buildUrl = () => {
    const params = KEYS.map((k) => `utm_${k}=${encodeURIComponent(utm[k].trim())}`);
    if (utm.ref.trim()) params.push(`ref=${encodeURIComponent(utm.ref.trim())}`);
    return `${window.location.origin}${pathname}?${params.join("&")}`;
  };

  return (
    <section className="bg-white rounded-2xl p-5 border border-black/5 shadow-sm space-y-3">
      <h2 className="font-serif text-lg font-bold text-[#1c3d31]">Link chiến dịch</h2>
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        {KEYS.map((k) => (
          <label key={k} className="text-xs font-semibold text-[#6b7280] space-y-1">
            utm_{k}
            <input
              value={utm[k]}
              onChange={(e) => setUtm({ ...utm, [k]: e.target.value })}
              className="w-full rounded-lg border border-black/15 bg-white px-2.5 py-1.5 text-xs text-[#1c3d31] focus:outline-none focus:border-[#1c3d31]"
            />
          </label>
        ))}
        <label className="text-xs font-semibold text-[#6b7280] space-y-1">
          ref (Affiliate)
          <input
            placeholder="VD: KOL_ANGIANG"
            value={utm.ref}
            onChange={(e) => setUtm({ ...utm, ref: e.target.value })}
            className="w-full rounded-lg border border-black/15 bg-white px-2.5 py-1.5 text-xs text-[#1c3d31] focus:outline-none focus:border-[#1c3d31]"
          />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <CopyButton
          text={buildUrl}
          label="Sao chép link chiến dịch"
          icon={<Link2 className="w-3.5 h-3.5" />}
          className="px-3.5 py-2 rounded-full bg-[#1c3d31] text-white text-xs font-semibold hover:bg-[#122a21] inline-flex items-center gap-1.5 cursor-pointer"
        />
      </div>
    </section>
  );
}

export function BlogHomestayLink({
  href,
  blogSlug,
  homestayId,
  className,
  children,
}: {
  href: string;
  blogSlug: string;
  homestayId: number;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      onClick={() => trackEvent("blog_homestay_click", { blogSlug, homestayId })}
      className={className}
    >
      {children}
    </Link>
  );
}
