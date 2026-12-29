import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Kênh Chủ Homestay",
  robots: { index: false, follow: false },
};

export default function HostLayout({ children }: { children: React.ReactNode }) {
  return children;
}
