import { products } from "@/lib/catalog";
import { getSql } from "@/lib/db";

let inventorySchemaReady: Promise<void> | null = null;

export async function ensureInventorySchema() {
  if (!inventorySchemaReady) {
    inventorySchemaReady = (async () => {
      const sql = getSql();
      await sql`
        CREATE TABLE IF NOT EXISTS inventory (
          id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
          product VARCHAR(40) NOT NULL,
          size_ml SMALLINT NOT NULL CHECK (size_ml IN (40, 50)),
          stock INTEGER,
          unit_cost INTEGER,
          low_stock_threshold INTEGER NOT NULL DEFAULT 5,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          UNIQUE(product, size_ml)
        )
      `;
      await sql`CREATE INDEX IF NOT EXISTS inventory_product_size_idx ON inventory (product, size_ml)`;
      for (const product of products) {
        await sql`
          INSERT INTO inventory (product, size_ml, stock, unit_cost)
          VALUES (${product.name}, 40, NULL, NULL), (${product.name}, 50, NULL, NULL)
          ON CONFLICT (product, size_ml) DO NOTHING
        `;
      }
    })().catch((error) => {
      inventorySchemaReady = null;
      throw error;
    });
  }
  return inventorySchemaReady;
}

export type InventoryRow = {
  product: string;
  sizeMl: 40 | 50;
  stock: number | null;
  unitCost: number | null;
  lowStockThreshold: number;
  updatedAt: string;
};

export async function getInventoryRows(): Promise<InventoryRow[]> {
  await ensureInventorySchema();
  const sql = getSql();
  const rows = await sql`
    SELECT product, size_ml::int AS "sizeMl", stock, unit_cost AS "unitCost",
           low_stock_threshold::int AS "lowStockThreshold", updated_at AS "updatedAt"
    FROM inventory
    ORDER BY product, size_ml
  `;
  return rows.map((row) => ({
    product: String(row.product),
    sizeMl: Number(row.sizeMl) as 40 | 50,
    stock: row.stock === null ? null : Number(row.stock),
    unitCost: row.unitCost === null ? null : Number(row.unitCost),
    lowStockThreshold: Number(row.lowStockThreshold ?? 5),
    updatedAt: String(row.updatedAt),
  }));
}

export async function commitInventoryForOrder(items: unknown) {
  if (!Array.isArray(items)) return { tracked: false, committed: true, shortages: [] as string[] };
  await ensureInventorySchema();
  const sql = getSql();
  const normalized = items.map((item) => {
    const value = item as { product?: unknown; size?: unknown; quantity?: unknown };
    return { product: String(value.product || ""), size: Number(value.size), quantity: Number(value.quantity || 0) };
  }).filter((item) => item.product && (item.size === 40 || item.size === 50) && Number.isInteger(item.quantity) && item.quantity > 0);

  const shortages: string[] = [];
  let tracked = false;
  for (const item of normalized) {
    const row = await sql`SELECT stock FROM inventory WHERE product = ${item.product} AND size_ml = ${item.size} LIMIT 1`;
    if (!row.length || row[0].stock === null) continue;
    tracked = true;
    if (Number(row[0].stock) < item.quantity) shortages.push(`${item.product} ${item.size}ml`);
  }
  if (shortages.length) return { tracked, committed: false, shortages };

  for (const item of normalized) {
    await sql`
      UPDATE inventory
      SET stock = CASE WHEN stock IS NULL THEN NULL ELSE stock - ${item.quantity} END,
          updated_at = NOW()
      WHERE product = ${item.product} AND size_ml = ${item.size}
    `;
  }
  return { tracked, committed: true, shortages };
}

export async function releaseInventoryForOrder(items: unknown) {
  if (!Array.isArray(items)) return;
  await ensureInventorySchema();
  const sql = getSql();
  for (const raw of items) {
    const item = raw as { product?: unknown; size?: unknown; quantity?: unknown };
    const product = String(item.product || "");
    const size = Number(item.size);
    const quantity = Number(item.quantity || 0);
    if (!product || (size !== 40 && size !== 50) || !Number.isInteger(quantity) || quantity < 1) continue;
    await sql`
      UPDATE inventory
      SET stock = CASE WHEN stock IS NULL THEN NULL ELSE stock + ${quantity} END,
          updated_at = NOW()
      WHERE product = ${product} AND size_ml = ${size}
    `;
  }
}
