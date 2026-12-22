import clsx from "clsx";
import { APPROVAL_STATUS_META, BOOKING_STATUS_META, PAYOUT_STATUS_META } from "@/lib/format";
import type { ApprovalStatus, BookingStatus, PayoutStatus } from "@/types/api";

type Meta = Record<string, { label: string; className: string }>;
const FALLBACK = "bg-stone-100 text-stone-700 border-stone-200";

const makeBadge = (metaMap: Meta) =>
  function StatusBadge({ status }: { status: string }) {
    const meta = metaMap[status] || { label: status, className: FALLBACK };
    return (
      <span
        className={clsx(
          "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border",
          meta.className,
        )}
      >
        {meta.label}
      </span>
    );
  };

const Booking = makeBadge(BOOKING_STATUS_META);
const Approval = makeBadge(APPROVAL_STATUS_META);
const Payout = makeBadge(PAYOUT_STATUS_META);

export const BookingStatusBadge = ({ status }: { status: BookingStatus }) => (
  <Booking status={status} />
);
export const ApprovalStatusBadge = ({ status }: { status: ApprovalStatus }) => (
  <Approval status={status} />
);
export const PayoutStatusBadge = ({ status }: { status: PayoutStatus }) => (
  <Payout status={status} />
);
