import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Đăng ký tài khoản",
  robots: { index: false, follow: false },
};

export default function RegisterLayout({ children }: { children: React.ReactNode }) {
  return children;
}
