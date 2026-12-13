import clsx from "clsx";
import {
  APPROVAL_STATUS_META,
  BOOKING_STATUS_META,
  PAYOUT_STATUS_META,
} from "@/lib/format";
import type { ApprovalStatus, BookingStatus, PayoutStatus } from "@/types/api";

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  const meta = BOOKING_STATUS_META[status] || {
    label: status,
    className: "bg-stone-100 text-stone-700 border-stone-200",
  };
  return (
    <span
      className={clsx(
        "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border",
        meta.className
      )}
    >
      {meta.label}
    </span>
  );
}

export function ApprovalStatusBadge({ status }: { status: ApprovalStatus }) {
  const meta = APPROVAL_STATUS_META[status] || {
    label: status,
    className: "bg-stone-100 text-stone-700 border-stone-200",
  };
  return (
    <span
      className={clsx(
        "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border",
        meta.className
      )}
    >
      {meta.label}
    </span>
  );
}

export function PayoutStatusBadge({ status }: { status: PayoutStatus }) {
  const meta = PAYOUT_STATUS_META[status] || {
    label: status,
    className: "bg-stone-100 text-stone-700 border-stone-200",
  };
  return (
    <span
      className={clsx(
        "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border",
        meta.className
      )}
    >
      {meta.label}
    </span>
  );
}
