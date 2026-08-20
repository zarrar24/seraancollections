import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Checkout | Seraan Collection",
  description: "Complete your Seraan Collection fragrance order for delivery in Pakistan.",
  robots: { index: false, follow: false },
};

export default function CheckoutLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
