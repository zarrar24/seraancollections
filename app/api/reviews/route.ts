import { createHash } from "node:crypto";
import { getSql, isDatabaseConfigured } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const productNames = new Set(["Atish","Zaheen","Ciro","Vibe","Nova","Bloom","Blush","Rooh","Jannat","Wish","Victor","Atlantis"]);
const MAX_IMAGES = 3;
const MAX_IMAGE_DATA_URL_LENGTH = 950_000;

type ReviewInput = {
  product?: unknown; rating?: unknown; name?: unknown; city?: unknown; content?: unknown;
  images?: unknown; orderNumber?: unknown; orderPhone?: unknown; website?: unknown;
};

let schemaReady: Promise<void> | null = null;
const normalizeText = (value: unknown) => typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";

function normalizePhone(value: unknown) {
  let digits = normalizeText(value).replace(/\D/g, "");
  if (digits.startsWith("0092")) digits = digits.slice(2);
  if (digits.startsWith("0")) digits = `92${digits.slice(1)}`;
  if (digits.startsWith("3")) digits = `92${digits}`;
  return digits;
}

function getIpHash(request: Request) {
  const forwardedIp = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwardedIp || request.headers.get("x-real-ip")?.trim();
  if (!ip) return null;
  const salt = process.env.IP_HASH_SALT || "seraan-collection-reviews-v2";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex");
}

function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return true;
  try { return new URL(origin).host === host; } catch { return false; }
}

async function ensureSchema() {
  if (!schemaReady) {
    schemaReady = (async () => {
      const sql = getSql();
      await sql`
        CREATE TABLE IF NOT EXISTS reviews (
          id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
          product VARCHAR(40) NOT NULL,
          rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
          customer_name VARCHAR(40) NOT NULL,
          city VARCHAR(50) NOT NULL DEFAULT '',
          review_text VARCHAR(500) NOT NULL,
          ip_hash VARCHAR(64),
          is_visible BOOLEAN NOT NULL DEFAULT TRUE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`ALTER TABLE reviews ADD COLUMN IF NOT EXISTS images JSONB NOT NULL DEFAULT '[]'::jsonb`;
      await sql`ALTER TABLE reviews ADD COLUMN IF NOT EXISTS verified_purchase BOOLEAN NOT NULL DEFAULT FALSE`;
      await sql`ALTER TABLE reviews ADD COLUMN IF NOT EXISTS order_number VARCHAR(40)`;
      await sql`CREATE INDEX IF NOT EXISTS reviews_visible_created_idx ON reviews (is_visible, created_at DESC)`;
      await sql`CREATE INDEX IF NOT EXISTS reviews_ip_created_idx ON reviews (ip_hash, created_at DESC)`;
    })().catch((error) => { schemaReady = null; throw error; });
  }
  return schemaReady;
}

async function loadSummary() {
  const sql = getSql();
  const rows = await sql`
    SELECT COUNT(*)::int AS count,
           COALESCE(ROUND(AVG(rating)::numeric, 2), 0)::float AS average,
           COUNT(*) FILTER (WHERE verified_purchase = TRUE)::int AS verified
    FROM reviews WHERE is_visible = TRUE
  `;
  const breakdownRows = await sql`
    SELECT rating::int AS rating, COUNT(*)::int AS count
    FROM reviews WHERE is_visible = TRUE GROUP BY rating ORDER BY rating DESC
  `;
  const breakdown: Record<string, number> = { "5":0,"4":0,"3":0,"2":0,"1":0 };
  for (const row of breakdownRows) breakdown[String(row.rating)] = Number(row.count || 0);
  return { count: Number(rows[0]?.count || 0), average: Number(rows[0]?.average || 0), verified: Number(rows[0]?.verified || 0), breakdown };
}

export async function GET() {
  if (!isDatabaseConfigured()) return Response.json({ reviews: [], summary: { count:0, average:0, verified:0, breakdown:{"5":0,"4":0,"3":0,"2":0,"1":0} }, storage: "not_configured" }, { headers: { "Cache-Control": "no-store" } });
  try {
    await ensureSchema();
    const sql = getSql();
    const reviews = await sql`
      SELECT id::text AS id, product, rating::int AS rating, customer_name AS name, city,
             review_text AS content, images, verified_purchase AS verified, created_at AS "createdAt"
      FROM reviews WHERE is_visible = TRUE ORDER BY created_at DESC LIMIT 100
    `;
    const summary = await loadSummary();
    return Response.json({ reviews, summary }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Unable to load reviews.", error instanceof Error ? error.message : "Unknown error");
    return Response.json({ error: "Customer reviews are temporarily unavailable." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: "This review request is not allowed." }, { status: 403 });
  let body: ReviewInput;
  try { body = (await request.json()) as ReviewInput; } catch { return Response.json({ error: "Please submit a valid review." }, { status: 400 }); }
  if (normalizeText(body.website)) return Response.json({ error: "Your review could not be published." }, { status: 400 });
  if (!isDatabaseConfigured()) return Response.json({ error: "Review publishing is temporarily unavailable on this deployment." }, { status: 503 });

  const product = normalizeText(body.product);
  const name = normalizeText(body.name);
  const city = normalizeText(body.city);
  const content = normalizeText(body.content);
  const rating = Number(body.rating);
  const orderNumber = normalizeText(body.orderNumber).toUpperCase();
  const orderPhone = normalizePhone(body.orderPhone);
  const images = Array.isArray(body.images) ? body.images.filter((image): image is string => typeof image === "string") : [];

  if (!productNames.has(product)) return Response.json({ error: "Please select a valid fragrance." }, { status: 400 });
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return Response.json({ error: "Please select a rating from 1 to 5 stars." }, { status: 400 });
  if (name.length < 2 || name.length > 40) return Response.json({ error: "Please enter a name between 2 and 40 characters." }, { status: 400 });
  if (city.length > 50) return Response.json({ error: "City must be 50 characters or fewer." }, { status: 400 });
  if (content.length < 20 || content.length > 500) return Response.json({ error: "Your review must be between 20 and 500 characters." }, { status: 400 });
  if (/(https?:\/\/|www\.|<\/?[a-z][^>]*>)/i.test(`${name} ${city} ${content}`)) return Response.json({ error: "Links and HTML are not allowed in reviews." }, { status: 400 });
  if (images.length > MAX_IMAGES) return Response.json({ error: `You can upload up to ${MAX_IMAGES} review photos.` }, { status: 400 });
  if (images.some((image) => !/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(image) || image.length > MAX_IMAGE_DATA_URL_LENGTH)) return Response.json({ error: "One of the review images is too large or unsupported." }, { status: 400 });
  if ((orderNumber && !orderPhone) || (!orderNumber && orderPhone)) return Response.json({ error: "Enter both order number and order phone to verify your purchase, or leave both blank." }, { status: 400 });

  try {
    await ensureSchema();
    const sql = getSql();
    const ipHash = getIpHash(request);
    if (ipHash) {
      const recent = await sql`SELECT COUNT(*)::int AS count FROM reviews WHERE ip_hash = ${ipHash} AND created_at > NOW() - INTERVAL '24 hours'`;
      if (Number(recent[0]?.count ?? 0) >= 3) return Response.json({ error: "You have reached the review limit for today. Please try again tomorrow." }, { status: 429 });
    }

    let verified = false;
    if (orderNumber && orderPhone) {
      try {
        const matches = await sql`SELECT items FROM orders WHERE UPPER(order_number) = ${orderNumber} AND status = 'delivered' AND regexp_replace(phone, '[^0-9]', '', 'g') IN (${orderPhone}, ${orderPhone.replace(/^92/, "0")}) LIMIT 1`;
        const orderItems = matches[0]?.items;
        if (Array.isArray(orderItems)) verified = orderItems.some((item: unknown) => Boolean(item && typeof item === "object" && "product" in item && (item as {product?: unknown}).product === product));
      } catch (verifyError) {
        console.error("Review verification lookup failed.", verifyError instanceof Error ? verifyError.message : "Unknown error");
      }
    }

    const inserted = await sql`
      INSERT INTO reviews (product, rating, customer_name, city, review_text, images, verified_purchase, order_number, ip_hash)
      VALUES (${product}, ${rating}, ${name}, ${city}, ${content}, ${JSON.stringify(images)}::jsonb, ${verified}, ${orderNumber || null}, ${ipHash})
      RETURNING id::text AS id, product, rating::int AS rating, customer_name AS name, city, review_text AS content,
                images, verified_purchase AS verified, created_at AS "createdAt"
    `;
    const summary = await loadSummary();
    return Response.json({ review: inserted[0], summary }, { status: 201 });
  } catch (error) {
    console.error("Unable to publish review.", error instanceof Error ? error.message : "Unknown error");
    return Response.json({ error: "Your review could not be published right now. Please try again." }, { status: 503 });
  }
}
