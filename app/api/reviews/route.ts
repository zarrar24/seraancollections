import { createHash } from "node:crypto";
import { getDatabaseUrl, getSql } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const productNames = new Set([
  "Atish",
  "Zaheen",
  "Ciro",
  "Vibe",
  "Nova",
  "Bloom",
  "Blush",
  "Rooh",
  "Jannat",
  "Wish",
  "Victor",
  "Atlantis",
]);

type ReviewInput = {
  product?: unknown;
  rating?: unknown;
  name?: unknown;
  city?: unknown;
  content?: unknown;
  website?: unknown;
};

let schemaReady: Promise<void> | null = null;

function normalizeText(value: unknown) {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

function getIpHash(request: Request) {
  const forwardedIp = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwardedIp || request.headers.get("x-real-ip")?.trim();
  if (!ip) return null;

  return createHash("sha256")
    .update(`${getDatabaseUrl()}:${ip}`)
    .digest("hex");
}

function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return true;

  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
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

      await sql`
        CREATE INDEX IF NOT EXISTS reviews_visible_created_idx
        ON reviews (is_visible, created_at DESC)
      `;

      await sql`
        CREATE INDEX IF NOT EXISTS reviews_ip_created_idx
        ON reviews (ip_hash, created_at DESC)
      `;
    })().catch((error) => {
      schemaReady = null;
      throw error;
    });
  }

  return schemaReady;
}

export async function GET() {
  try {
    await ensureSchema();
    const sql = getSql();
    const reviews = await sql`
      SELECT
        id::text AS id,
        product,
        rating::int AS rating,
        customer_name AS name,
        city,
        review_text AS content,
        created_at AS "createdAt"
      FROM reviews
      WHERE is_visible = TRUE
      ORDER BY created_at DESC
      LIMIT 100
    `;

    return Response.json(
      { reviews },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Unable to load reviews.", error instanceof Error ? error.message : "Unknown error");
    return Response.json({ error: "Customer reviews are temporarily unavailable." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: "This review request is not allowed." }, { status: 403 });
  }

  let body: ReviewInput;
  try {
    body = (await request.json()) as ReviewInput;
  } catch {
    return Response.json({ error: "Please submit a valid review." }, { status: 400 });
  }

  if (normalizeText(body.website)) {
    return Response.json({ error: "Your review could not be published." }, { status: 400 });
  }

  const product = normalizeText(body.product);
  const name = normalizeText(body.name);
  const city = normalizeText(body.city);
  const content = normalizeText(body.content);
  const rating = Number(body.rating);

  if (!productNames.has(product)) {
    return Response.json({ error: "Please select a valid fragrance." }, { status: 400 });
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return Response.json({ error: "Please select a rating from 1 to 5 stars." }, { status: 400 });
  }
  if (name.length < 2 || name.length > 40) {
    return Response.json({ error: "Please enter a name between 2 and 40 characters." }, { status: 400 });
  }
  if (city.length > 50) {
    return Response.json({ error: "City must be 50 characters or fewer." }, { status: 400 });
  }
  if (content.length < 20 || content.length > 500) {
    return Response.json({ error: "Your review must be between 20 and 500 characters." }, { status: 400 });
  }
  if (/(https?:\/\/|www\.|<\/?[a-z][^>]*>)/i.test(`${name} ${city} ${content}`)) {
    return Response.json({ error: "Links and HTML are not allowed in reviews." }, { status: 400 });
  }

  try {
    await ensureSchema();
    const sql = getSql();
    const ipHash = getIpHash(request);

    if (ipHash) {
      const recent = await sql`
        SELECT COUNT(*)::int AS count
        FROM reviews
        WHERE ip_hash = ${ipHash}
          AND created_at > NOW() - INTERVAL '24 hours'
      `;
      const recentCount = Number(recent[0]?.count ?? 0);
      if (recentCount >= 3) {
        return Response.json(
          { error: "You have reached the review limit for today. Please try again tomorrow." },
          { status: 429 },
        );
      }
    }

    const inserted = await sql`
      INSERT INTO reviews (product, rating, customer_name, city, review_text, ip_hash)
      VALUES (${product}, ${rating}, ${name}, ${city}, ${content}, ${ipHash})
      RETURNING
        id::text AS id,
        product,
        rating::int AS rating,
        customer_name AS name,
        city,
        review_text AS content,
        created_at AS "createdAt"
    `;

    return Response.json({ review: inserted[0] }, { status: 201 });
  } catch (error) {
    console.error("Unable to publish review.", error instanceof Error ? error.message : "Unknown error");
    return Response.json({ error: "Your review could not be published right now. Please try again." }, { status: 503 });
  }
}
