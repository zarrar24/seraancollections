import { isDatabaseConfigured } from "@/lib/db";
import { getInventoryRows } from "@/lib/inventory";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isDatabaseConfigured()) return Response.json({ inventory: [] }, { headers: { "Cache-Control": "no-store" } });
  try {
    const rows = await getInventoryRows();
    return Response.json({ inventory: rows.map((row) => ({ product: row.product, sizeMl: row.sizeMl, tracked: row.stock !== null, stock: row.stock, lowStockThreshold: row.lowStockThreshold })) }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ inventory: [] }, { headers: { "Cache-Control": "no-store" } });
  }
}
