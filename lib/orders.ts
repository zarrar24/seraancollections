import { getSql } from "@/lib/db";

export const DELIVERY_FEE = 149;
export const ORDER_STATUSES = ["new", "confirmed", "processing", "shipped", "delivered", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

let schemaReady: Promise<void> | null = null;

export async function ensureOrdersSchema() {
  if (!schemaReady) {
    schemaReady = (async () => {
      const sql = getSql();
      await sql`
        CREATE TABLE IF NOT EXISTS orders (
          id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
          order_number VARCHAR(40) UNIQUE NOT NULL,
          customer_name VARCHAR(110) NOT NULL,
          phone VARCHAR(30) NOT NULL,
          email VARCHAR(140) NOT NULL DEFAULT '',
          address_line1 VARCHAR(180) NOT NULL,
          address_line2 VARCHAR(140) NOT NULL DEFAULT '',
          city VARCHAR(80) NOT NULL,
          province VARCHAR(80) NOT NULL,
          postal_code VARCHAR(20) NOT NULL DEFAULT '',
          order_note VARCHAR(300) NOT NULL DEFAULT '',
          payment_method VARCHAR(20) NOT NULL DEFAULT 'cod',
          items JSONB NOT NULL,
          subtotal INTEGER NOT NULL CHECK (subtotal > 0),
          delivery_fee INTEGER NOT NULL DEFAULT 149,
          status VARCHAR(30) NOT NULL DEFAULT 'new',
          whatsapp_notified BOOLEAN NOT NULL DEFAULT FALSE,
          customer_email_notified BOOLEAN NOT NULL DEFAULT FALSE,
          inventory_committed BOOLEAN NOT NULL DEFAULT FALSE,
          ip_hash VARCHAR(64),
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          status_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS whatsapp_notified BOOLEAN NOT NULL DEFAULT FALSE`;
      await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_email_notified BOOLEAN NOT NULL DEFAULT FALSE`;
      await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS inventory_committed BOOLEAN NOT NULL DEFAULT FALSE`;
      await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS status_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`;
      await sql`ALTER TABLE orders ALTER COLUMN delivery_fee SET DEFAULT 149`;
      await sql`CREATE INDEX IF NOT EXISTS orders_created_idx ON orders (created_at DESC)`;
      await sql`CREATE INDEX IF NOT EXISTS orders_status_created_idx ON orders (status, created_at DESC)`;
      await sql`CREATE INDEX IF NOT EXISTS orders_ip_created_idx ON orders (ip_hash, created_at DESC)`;
      await sql`CREATE INDEX IF NOT EXISTS orders_phone_created_idx ON orders (phone, created_at DESC)`;
    })().catch((error) => {
      schemaReady = null;
      throw error;
    });
  }

  return schemaReady;
}
