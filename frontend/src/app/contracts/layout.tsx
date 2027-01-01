import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Xác thực hợp đồng điện tử",
  robots: { index: false, follow: false },
};

export default function ContractsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
