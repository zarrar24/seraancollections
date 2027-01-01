import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

const siteUrl = "https://seraancollections.com";
const siteTitle = "Seraan Collection | Luxury Perfumes in Pakistan";
const siteDescription = "Shop Seraan Collection's long-lasting perfumes for men, women and unisex wear. Explore 40ml and 50ml fragrances with delivery across Pakistan.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: siteTitle,
  description: siteDescription,
  applicationName: "Seraan Collection",
  category: "Luxury fragrance",
  alternates: { canonical: "/" },
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-48x48.png", type: "image/png", sizes: "48x48" },
      { url: "/favicon-96x96.png", type: "image/png", sizes: "96x96" },
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
    shortcut: "/favicon.ico",
    apple: [{ url: "/apple-touch-icon.png", type: "image/png", sizes: "180x180" }],
  },
  openGraph: {
    type: "website",
    locale: "en_PK",
    url: "/",
    siteName: "Seraan Collection",
    title: siteTitle,
    description: siteDescription,
    images: [{ url: "/brand/seraan-logo.webp", width: 620, height: 640, alt: "Seraan Collection" }],
  },
  twitter: {
    card: "summary",
    title: siteTitle,
    description: siteDescription,
    images: ["/brand/seraan-logo.webp"],
  },
  robots: { index: true, follow: true },
};

const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": `${siteUrl}/#organization`,
  name: "Seraan Collection",
  url: siteUrl,
  logo: `${siteUrl}/brand/seraan-logo.webp`,
  image: `${siteUrl}/brand/seraan-logo.webp`,
  description: siteDescription,
  email: "seraancollections@gmail.com",
  telephone: "+923229553835",
  areaServed: "Pakistan",
  sameAs: [
    "https://www.instagram.com/seraancollections",
    "https://www.facebook.com/profile.php?id=61593624980150",
  ],
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f4eee5",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd).replace(/</g, "\\u003c") }}
        />
        {children}
        <Analytics />
      </body>
      <Script
        src="https://www.googletagmanager.com/gtag/js?id=G-Q74H6M4HTN"
        strategy="afterInteractive"
      />
      <Script id="google-analytics" strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', 'G-Q74H6M4HTN');`}
      </Script>
    </html>
  );
}
