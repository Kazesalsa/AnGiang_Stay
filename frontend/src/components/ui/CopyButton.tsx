"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { copyTextToClipboard } from "@/lib/format";

interface CopyButtonProps {
  /** Chuỗi hoặc hàm trả chuỗi cần sao chép (dùng hàm cho window.location để tránh lệch SSR). */
  text: string | (() => string);
  label: React.ReactNode;
  doneLabel?: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
  onCopied?: () => void;
}

/** Ô thông báo lỗi + input chỉ-đọc để người dùng copy thủ công khi clipboard bị chặn. */
export function ManualCopyBox({ text }: { text: string }) {
  return (
    <div
      role="alert"
      className="basis-full w-full col-span-full mt-1.5 space-y-1.5 text-left text-xs"
    >
      <p className="font-medium text-rose-700">
        Không thể sao chép tự động, vui lòng copy thủ công
      </p>
      <input
        readOnly
        autoFocus
        value={text}
        aria-label="Nội dung cần sao chép"
        onFocus={(e) => e.currentTarget.select()}
        className="w-full rounded-lg border border-black/15 bg-white px-2.5 py-1.5 font-mono text-[#1c3d31]"
      />
    </div>
  );
}

/** Nút sao chép: chỉ báo thành công khi thực sự chép được; thất bại thì hiện ô input copy tay. */
export function CopyButton({
  text,
  label,
  doneLabel = "Đã chép",
  icon,
  className,
  onCopied,
}: CopyButtonProps) {
  const [state, setState] = useState<"idle" | "ok" | "fail">("idle");
  const [failedText, setFailedText] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const handleClick = async () => {
    const value = typeof text === "function" ? text() : text;
    const ok = await copyTextToClipboard(value);
    clearTimeout(timer.current);
    setState(ok ? "ok" : "fail");
    if (ok) {
      onCopied?.();
      timer.current = setTimeout(() => setState("idle"), 2200);
    } else {
      setFailedText(value);
    }
  };

  return (
    <>
      <button type="button" onClick={handleClick} className={className}>
        {state === "ok" ? (
          <>
            <Check className="w-3.5 h-3.5 text-emerald-700" />
            {doneLabel}
          </>
        ) : (
          <>
            {icon ?? <Copy className="w-3.5 h-3.5" />}
            {label}
          </>
        )}
      </button>
      {state === "fail" && <ManualCopyBox text={failedText} />}
    </>
  );
}
