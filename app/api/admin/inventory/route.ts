import { isAdminSessionValid } from "@/lib/adminAuth";
import { isDatabaseConfigured, getSql } from "@/lib/db";
import { ensureInventorySchema, getInventoryRows } from "@/lib/inventory";
import { productByName } from "@/lib/catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function unauthorized() {
  return Response.json({ error: "Admin login required." }, { status: 401, headers: { "Cache-Control": "no-store" } });
}

function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return true;
  try { return new URL(origin).host === host; } catch { return false; }
}

export async function GET(request: Request) {
  if (!isAdminSessionValid(request)) return unauthorized();
  if (!isDatabaseConfigured()) return Response.json({ error: "Neon is not connected to this deployment." }, { status: 503 });
  try {
    const inventory = await getInventoryRows();
    return Response.json({ inventory }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Unable to load inventory.", error instanceof Error ? error.message : "Unknown error");
    return Response.json({ error: "Inventory could not be loaded." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: "This request is not allowed." }, { status: 403 });
  if (!isAdminSessionValid(request)) return unauthorized();
  if (!isDatabaseConfigured()) return Response.json({ error: "Neon is not connected to this deployment." }, { status: 503 });

  let body: { product?: unknown; sizeMl?: unknown; stock?: unknown; unitCost?: unknown; lowStockThreshold?: unknown } = {};
  try { body = await request.json() as typeof body; }
  catch { return Response.json({ error: "Invalid inventory update." }, { status: 400 }); }

  const product = typeof body.product === "string" ? body.product.trim() : "";
  const sizeMl = Number(body.sizeMl);
  const parseNullableInt = (value: unknown) => value === null || value === "" || typeof value === "undefined" ? null : Number(value);
  const stock = parseNullableInt(body.stock);
  const unitCost = parseNullableInt(body.unitCost);
  const lowStockThreshold = Number(body.lowStockThreshold ?? 5);

  if (!productByName.has(product) || (sizeMl !== 40 && sizeMl !== 50)) return Response.json({ error: "Invalid product or size." }, { status: 400 });
  if (stock !== null && (!Number.isInteger(stock) || stock < 0 || stock > 100000)) return Response.json({ error: "Stock must be a non-negative whole number, or left blank to disable tracking." }, { status: 400 });
  if (unitCost !== null && (!Number.isInteger(unitCost) || unitCost < 0 || unitCost > 1000000)) return Response.json({ error: "Unit cost must be a non-negative whole number, or left blank if unknown." }, { status: 400 });
  if (!Number.isInteger(lowStockThreshold) || lowStockThreshold < 0 || lowStockThreshold > 10000) return Response.json({ error: "Low-stock threshold is invalid." }, { status: 400 });

  try {
    await ensureInventorySchema();
    const sql = getSql();
    const updated = await sql`
      UPDATE inventory
      SET stock = ${stock}, unit_cost = ${unitCost}, low_stock_threshold = ${lowStockThreshold}, updated_at = NOW()
      WHERE product = ${product} AND size_ml = ${sizeMl}
      RETURNING product, size_ml::int AS "sizeMl", stock, unit_cost AS "unitCost", low_stock_threshold::int AS "lowStockThreshold", updated_at AS "updatedAt"
    `;
    return Response.json({ inventory: updated[0] }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Unable to update inventory.", error instanceof Error ? error.message : "Unknown error");
    return Response.json({ error: "Inventory could not be updated." }, { status: 500 });
  }
}
