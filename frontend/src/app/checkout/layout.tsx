import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Thanh toán đơn đặt phòng",
  robots: { index: false, follow: false },
};

export default function CheckoutLayout({ children }: { children: React.ReactNode }) {
  return children;
}
