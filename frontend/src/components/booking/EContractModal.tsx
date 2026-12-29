"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, ExternalLink, Loader2, Printer, RotateCw, ShieldCheck, X } from "lucide-react";
import { QrCodeBox } from "@/components/ui/QrCodeBox";
import { api, ApiError } from "@/lib/api";
import { formatDateTimeVi, formatDateVi, formatVnd, SITE_URL } from "@/lib/format";
import type { Booking, ContractInfo } from "@/types/api";

const Info = ({ title, rows }: { title: string; rows: [string, React.ReactNode][] }) => (
  <div className="space-y-1">
    <p className="font-bold text-[#1c3d31] uppercase">{title}</p>
    {rows.map(([k, v]) => (
      <p key={k}>
        {k}: <strong>{v}</strong>
      </p>
    ))}
  </div>
);

export function EContractModal({
  booking,
  onClose,
}: {
  booking: Booking | null;
  onClose: () => void;
}) {
  const [contract, setContract] = useState<ContractInfo | null>(null);
  const [loadingContract, setLoadingContract] = useState(false);
  const [contractError, setContractError] = useState<string | null>(null);

  const loadContract = useCallback(async (bookingId: number) => {
    setLoadingContract(true);
    setContractError(null);
    try {
      const c = await api.bookings.contract(bookingId);
      setContract(c);
    } catch (err: unknown) {
      setContract(null);
      setContractError(
        err instanceof ApiError
          ? err.message
          : "Không thể tải dữ liệu chữ ký số và mã QR xác thực hợp đồng. Vui lòng thử lại.",
      );
    } finally {
      setLoadingContract(false);
    }
  }, []);

  useEffect(() => {
    if (!booking) {
      setContract(null);
      setContractError(null);
      return;
    }
    loadContract(booking.id);
  }, [booking, loadContract]);

  if (!booking) return null;

  const origin = typeof window !== "undefined" ? window.location.origin : SITE_URL;
  const verifyPath = contract ? `/contracts/verify/${contract.qrVerifyToken}` : null;
  const qrPayload = verifyPath ? `${origin}${verifyPath}` : null;

  const facts: [string, string][] = [
    ["Nhận phòng", formatDateVi(booking.checkIn)],
    ["Trả phòng", formatDateVi(booking.checkOut)],
    ["Thời gian", `${booking.nights} đêm`],
    ["Số khách", `${booking.guests} người`],
  ];
  const lines: [string, string, string?][] = [
    [`Tiền phòng (${booking.nights} đêm)`, formatVnd(booking.roomRevenue)],
    ...(booking.experienceRevenue > 0
      ? [["Trải nghiệm bản địa đi kèm", formatVnd(booking.experienceRevenue)] as [string, string]]
      : []),
    ...(booking.voucherDiscount > 0
      ? [
          [
            `Giảm giá (${booking.voucherCode})`,
            `-${formatVnd(booking.voucherDiscount)}`,
            "text-emerald-700",
          ] as [string, string, string],
        ]
      : []),
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl overflow-hidden my-6">
        <div className="no-print flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-4 bg-[#122a21] text-white">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck className="w-5 h-5 text-[#f0d870] shrink-0" />
            <span className="font-serif font-bold truncate">
              Hợp Đồng Điện Tử — {contract?.contractCode || booking.bookingCode}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              disabled={loadingContract || !contract}
              className="ag-btn-gold px-4 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Printer className="w-3.5 h-3.5" />
              In / Lưu PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="p-1.5 rounded-full hover:bg-white/15 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div id="ag-econtract-print-area" className="p-5 sm:p-8 space-y-6 text-sm text-[#2c2c2c]">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b-2 border-[#1c3d31]">
            <div className="space-y-1">
              <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#1c3d31]">
                HỢP ĐỒNG XÁC NHẬN ĐẶT PHÒNG ĐIỆN TỬ
              </h2>
              <p className="text-xs text-[#6b7280]">
                Mã đơn: <strong className="text-[#1c3d31]">{booking.bookingCode}</strong>
                {contract && (
                  <>
                    {" "}
                    • Mã HĐ: <strong className="text-[#1c3d31]">{contract.contractCode}</strong>
                  </>
                )}
              </p>
              <p className="text-xs text-[#6b7280]">
                Thời điểm ký: {formatDateTimeVi(contract?.signedAt || booking.createdAt)}
              </p>
            </div>
            <div className="shrink-0 flex flex-col items-center gap-1">
              {loadingContract ? (
                <div className="w-[108px] h-[108px] rounded-xl bg-[#f4efeb] flex items-center justify-center">
                  <Loader2 className="w-5 h-5 animate-spin text-[#1c3d31]" />
                </div>
              ) : contractError ? (
                <div
                  role="alert"
                  className="no-print w-full sm:w-[210px] rounded-xl bg-rose-50 border border-rose-200 p-3 text-center space-y-2"
                >
                  <AlertCircle className="w-5 h-5 text-rose-600 mx-auto" />
                  <p className="text-[11px] text-rose-800 leading-snug">{contractError}</p>
                  <button
                    type="button"
                    onClick={() => loadContract(booking.id)}
                    className="px-3 py-1.5 rounded-full bg-[#1c3d31] text-white text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-[#122a21] cursor-pointer"
                  >
                    <RotateCw className="w-3 h-3" />
                    Thử lại
                  </button>
                </div>
              ) : qrPayload ? (
                <QrCodeBox value={qrPayload} size={108} label="Quét xác thực HĐ" />
              ) : null}
              {verifyPath && !contractError && (
                <Link
                  href={verifyPath}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="no-print text-[11px] font-semibold text-[#1c3d31] hover:text-[#b88924] inline-flex items-center gap-1"
                >
                  Kiểm tra chữ ký <ExternalLink className="w-3 h-3" />
                </Link>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#f4efeb] rounded-xl p-4 text-xs">
            <Info
              title="Cơ sở lưu trú"
              rows={[
                ["Nền tảng", "ThatSon Trails"],
                ["Homestay", booking.homestayName],
                ["Phòng", `${booking.roomCode} (${booking.roomTypeName})`],
              ]}
            />
            <Info
              title="Khách đặt phòng"
              rows={[
                ["Họ và tên", booking.customerName],
                ["Email", booking.customerEmail],
                ["Số điện thoại", booking.customerPhone],
              ]}
            />
          </div>

          <div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs mb-3">
              {facts.map(([k, v]) => (
                <div key={k} className="p-3 rounded-xl border border-black/10">
                  <span className="text-[#6b7280] block">{k}</span>
                  <strong className="text-[#1c3d31]">{v}</strong>
                </div>
              ))}
            </div>
            <div className="border border-black/10 rounded-xl overflow-hidden text-xs">
              {lines.map(([k, v, cls]) => (
                <div
                  key={k}
                  className={`flex justify-between px-4 py-2.5 border-b border-black/5 ${cls || ""}`}
                >
                  <span>{k}</span>
                  <span className={cls ? "" : "font-semibold"}>{v}</span>
                </div>
              ))}
              <div className="flex justify-between px-4 py-3 bg-[#1c3d31]/5 font-bold text-sm text-[#1c3d31]">
                <span>Tổng thanh toán</span>
                <span>{formatVnd(booking.totalAmount)}</span>
              </div>
            </div>
          </div>

          {contract && (
            <div className="rounded-xl bg-[#faf8f5] border border-black/10 p-3.5 text-[11px] text-[#6b7280] space-y-1 break-all">
              <div className="font-semibold text-[#1c3d31] flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                Chữ ký số HMAC-SHA256 (đã lưu và xác thực trên hệ thống)
              </div>
              <p className="font-mono">
                <span className="text-[#374151] font-semibold">SHA-256:</span> {contract.payloadHash}
              </p>
              <p className="font-mono">
                <span className="text-[#374151] font-semibold">HMAC-SHA256:</span>{" "}
                {contract.digitalSignature}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
