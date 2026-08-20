import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { money, productBySlug, products } from "@/lib/catalog";
import { getSql, isDatabaseConfigured } from "@/lib/db";
import { getInventoryRows } from "@/lib/inventory";
import PerfumePurchase from "./PerfumePurchase";

const siteUrl = "https://seraancollections.com";
export const dynamic = "force-dynamic";

export function generateStaticParams() {
  return products.map((product) => ({ slug: product.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = productBySlug.get(slug);
  if (!product) return {};
  const title = `${product.name} Perfume Pakistan | Seraan Collection`;
  const description = `Shop Seraan ${product.name}, a ${product.family.toLowerCase()} ${product.category.toLowerCase()} Eau de Parfum in Pakistan. 40ml ${money(product.price40)} and 50ml ${money(product.price50)} with nationwide delivery.`;
  return {
    title,
    description,
    alternates: { canonical: `/perfumes/${product.slug}` },
    openGraph: { title, description, type: "website", url: `/perfumes/${product.slug}`, images: [{ url: product.image, alt: `Seraan ${product.name} perfume` }] },
  };
}

export default async function PerfumePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const found = productBySlug.get(slug);
  if (!found) return notFound();
  const product = found;

  let reviewStats: { count: number; average: number } | null = null;
  let reviewSamples: Array<{ name: string; rating: number; content: string }> = [];
  let stock40: number | null = null;
  let stock50: number | null = null;
  if (isDatabaseConfigured()) {
    try {
      const sql = getSql();
      const stats = await sql`SELECT COUNT(*)::int AS count, COALESCE(ROUND(AVG(rating)::numeric, 2), 0)::float AS average FROM reviews WHERE is_visible = TRUE AND product = ${product.name}`;
      if (Number(stats[0]?.count || 0) > 0) reviewStats = { count: Number(stats[0].count), average: Number(stats[0].average) };
      const samples = await sql`SELECT customer_name AS name, rating::int AS rating, review_text AS content FROM reviews WHERE is_visible = TRUE AND product = ${product.name} ORDER BY verified_purchase DESC, created_at DESC LIMIT 3`;
      reviewSamples = samples.map((row) => ({ name: String(row.name), rating: Number(row.rating), content: String(row.content) }));
    } catch {
      reviewStats = null;
      reviewSamples = [];
    }
    try {
      const inventory = await getInventoryRows();
      stock40 = inventory.find((row) => row.product === product.name && row.sizeMl === 40)?.stock ?? null;
      stock50 = inventory.find((row) => row.product === product.name && row.sizeMl === 50)?.stock ?? null;
    } catch {
      stock40 = null;
      stock50 = null;
    }
  }

  const productJsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${siteUrl}/perfumes/${product.slug}#product`,
    name: `Seraan ${product.name}`,
    description: product.description,
    image: [`${siteUrl}${product.image}`],
    brand: { "@type": "Brand", name: "Seraan Collection" },
    category: `${product.category} perfume`,
    offers: [
      { "@type": "Offer", url: `${siteUrl}/perfumes/${product.slug}`, priceCurrency: "PKR", price: product.price40, availability: stock40 === 0 ? "https://schema.org/OutOfStock" : "https://schema.org/InStock", itemCondition: "https://schema.org/NewCondition", name: "40ml" },
      { "@type": "Offer", url: `${siteUrl}/perfumes/${product.slug}`, priceCurrency: "PKR", price: product.price50, availability: stock50 === 0 ? "https://schema.org/OutOfStock" : "https://schema.org/InStock", itemCondition: "https://schema.org/NewCondition", name: "50ml" },
    ],
  };
  if (reviewStats) {
    productJsonLd.aggregateRating = { "@type": "AggregateRating", ratingValue: reviewStats.average, reviewCount: reviewStats.count, bestRating: 5, worstRating: 1 };
    if (reviewSamples.length) productJsonLd.review = reviewSamples.map((review) => ({ "@type": "Review", author: { "@type": "Person", name: review.name }, reviewRating: { "@type": "Rating", ratingValue: review.rating, bestRating: 5 }, reviewBody: review.content }));
  }
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
      { "@type": "ListItem", position: 2, name: "Perfumes", item: `${siteUrl}/#collection` },
      { "@type": "ListItem", position: 3, name: product.name, item: `${siteUrl}/perfumes/${product.slug}` },
    ],
  };

  return (
    <main className="seo-product-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd).replace(/</g, "\\u003c") }} />
      <header className="seo-product-header"><Link className="wordmark" href="/"><span>SERAAN</span><small>COLLECTION</small></Link><Link href="/#collection">THE COLLECTION</Link></header>
      <section className="seo-product-hero">
        <div className="seo-product-image"><div className="seo-orbit" aria-hidden="true" /><Image src={product.image} alt={`Seraan ${product.name} Eau de Parfum`} fill priority unoptimized sizes="(max-width: 800px) 100vw, 48vw" /></div>
        <div className="seo-product-copy">
          <p className="kicker">{product.category.toUpperCase()} · {product.family.toUpperCase()} EAU DE PARFUM</p>
          <h1>{product.name}</h1>
          <p className="seo-character">{product.character}</p>
          <p>{product.description}</p>
          <div className="seo-profile-chips"><span>{product.longevity}</span><span>{product.projection} projection</span><span>{product.bestFor}</span></div>
          <PerfumePurchase product={product} stock40={stock40} stock50={stock50} />
        </div>
      </section>
      <section className="seo-notes-section">
        <div className="seo-notes-heading"><p className="kicker">SCENT ARCHITECTURE</p><h2>Three acts.<br />One signature.</h2></div>
        <div className="seo-notes-grid">
          <article><span>01</span><h3>Top notes</h3><p>{product.topNotes.join(" · ")}</p></article>
          <article><span>02</span><h3>Heart notes</h3><p>{product.heartNotes.join(" · ")}</p></article>
          <article><span>03</span><h3>Base notes</h3><p>{product.baseNotes.join(" · ")}</p></article>
        </div>
      </section>
      <section className="seo-wear-section">
        <p className="kicker">HOW TO WEAR IT</p>
        <div><h2>{product.bestFor}</h2><p>Best seasons: {product.seasons.join(" · ")}<br />Occasions: {product.occasions.join(" · ")}<br />Ideal time: {product.dayparts.join(" & ")}</p></div>
        <Link className="line-button" href="/#scent-finder">FIND YOUR SCENT</Link>
      </section>
      {reviewStats && <section className="seo-rating-section"><p className="kicker">CUSTOMER NOTES</p><h2>{reviewStats.average.toFixed(1)} / 5</h2><p>Based on {reviewStats.count} live customer review{reviewStats.count === 1 ? "" : "s"}.</p><Link href="/#reviews">READ REVIEWS</Link></section>}
      <footer className="seo-product-footer"><span>© 2026 Seraan Collection</span><Link href="/">Elegance in every drop.</Link></footer>
    </main>
  );
}
