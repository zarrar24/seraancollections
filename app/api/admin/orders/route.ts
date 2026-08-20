import { isAdminSessionValid } from "@/lib/adminAuth";
import { getSql, isDatabaseConfigured } from "@/lib/db";
import { ensureOrdersSchema, ORDER_STATUSES, type OrderStatus } from "@/lib/orders";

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
  if (!isDatabaseConfigured()) {
    return Response.json({ error: "Neon is not connected to this Vercel deployment.", code: "database_not_configured" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }

  try {
    await ensureOrdersSchema();
    const sql = getSql();
    const rows = await sql`
      SELECT
        order_number AS "orderNumber",
        customer_name AS "customerName",
        phone,
        email,
        address_line1 AS "addressLine1",
        address_line2 AS "addressLine2",
        city,
        province,
        postal_code AS "postalCode",
        order_note AS "orderNote",
        payment_method AS "paymentMethod",
        items,
        subtotal,
        delivery_fee AS "deliveryFee",
        status,
        whatsapp_notified AS "whatsappNotified",
        created_at AS "createdAt",
        status_updated_at AS "statusUpdatedAt"
      FROM orders
      ORDER BY created_at DESC
      LIMIT 300
    `;

    return Response.json({ orders: rows, statuses: ORDER_STATUSES }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Unable to load admin orders.", error instanceof Error ? error.message : "Unknown error");
    return Response.json({ error: "Orders could not be loaded from Neon." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}

export async function PATCH(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: "This request is not allowed." }, { status: 403 });
  if (!isAdminSessionValid(request)) return unauthorized();
  if (!isDatabaseConfigured()) return Response.json({ error: "Neon is not connected to this deployment." }, { status: 503 });

  let body: { orderNumber?: unknown; status?: unknown } = {};
  try { body = await request.json() as { orderNumber?: unknown; status?: unknown }; }
  catch { return Response.json({ error: "Invalid order update." }, { status: 400 }); }

  const orderNumber = typeof body.orderNumber === "string" ? body.orderNumber.trim() : "";
  const status = typeof body.status === "string" ? body.status.trim().toLowerCase() : "";
  if (!orderNumber || !ORDER_STATUSES.includes(status as OrderStatus)) {
    return Response.json({ error: "Invalid order number or status." }, { status: 400 });
  }

  try {
    await ensureOrdersSchema();
    const sql = getSql();
    const updated = await sql`
      UPDATE orders
      SET status = ${status}, status_updated_at = NOW()
      WHERE order_number = ${orderNumber}
      RETURNING
        order_number AS "orderNumber",
        status,
        status_updated_at AS "statusUpdatedAt"
    `;
    if (!updated.length) return Response.json({ error: "Order not found." }, { status: 404 });
    return Response.json({ order: updated[0] }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Unable to update order status.", error instanceof Error ? error.message : "Unknown error");
    return Response.json({ error: "The order status could not be updated." }, { status: 500 });
  }
}
