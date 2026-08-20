import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Order Desk | Seraan Collection",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
