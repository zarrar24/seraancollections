import { isAdminSessionValid } from "@/lib/adminAuth";
import { getSql, isDatabaseConfigured } from "@/lib/db";
import { ensureOrdersSchema, ORDER_STATUSES, type OrderStatus } from "@/lib/orders";
import { sendCustomerStatusEmail } from "@/lib/orderNotifications";
import { commitInventoryForOrder, releaseInventoryForOrder } from "@/lib/inventory";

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

function itemsText(items: unknown) {
  if (!Array.isArray(items)) return "";
  return items.map((item) => {
    const value = item as { quantity?: number; product?: string; size?: number };
    return `• ${Number(value.quantity || 0)} × ${String(value.product || "Perfume")} ${Number(value.size || 0)}ml`;
  }).join("\n");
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
        customer_email_notified AS "customerEmailNotified",
        inventory_committed AS "inventoryCommitted",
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
    const current = await sql`
      SELECT
        order_number AS "orderNumber",
        customer_name AS "customerName",
        email,
        items,
        subtotal,
        delivery_fee AS "deliveryFee",
        status,
        inventory_committed AS "inventoryCommitted"
      FROM orders
      WHERE order_number = ${orderNumber}
      LIMIT 1
    `;
    if (!current.length) return Response.json({ error: "Order not found." }, { status: 404 });

    if (String(current[0].status) === status) {
      return Response.json({ order: { orderNumber, status }, unchanged: true }, { headers: { "Cache-Control": "no-store" } });
    }

    const previousStatus = String(current[0].status) as OrderStatus;
    const inventoryCommitted = Boolean(current[0].inventoryCommitted);
    const activeInventoryStatuses = new Set<OrderStatus>(["confirmed", "processing", "shipped", "delivered"]);
    let nextInventoryCommitted = inventoryCommitted;

    if (activeInventoryStatuses.has(status as OrderStatus) && !inventoryCommitted) {
      const inventoryResult = await commitInventoryForOrder(current[0].items);
      if (!inventoryResult.committed) {
        return Response.json({
          error: `Cannot confirm this order because tracked stock is too low for: ${inventoryResult.shortages.join(", ")}. Update stock in Inventory & Margins first.`,
          code: "insufficient_stock",
          shortages: inventoryResult.shortages,
        }, { status: 409 });
      }
      nextInventoryCommitted = inventoryResult.tracked;
    } else if (status === "cancelled" && inventoryCommitted) {
      await releaseInventoryForOrder(current[0].items);
      nextInventoryCommitted = false;
    } else if (previousStatus === "cancelled" && activeInventoryStatuses.has(status as OrderStatus) && !inventoryCommitted) {
      const inventoryResult = await commitInventoryForOrder(current[0].items);
      if (!inventoryResult.committed) {
        return Response.json({
          error: `Cannot reactivate this order because tracked stock is too low for: ${inventoryResult.shortages.join(", ")}.`,
          code: "insufficient_stock",
          shortages: inventoryResult.shortages,
        }, { status: 409 });
      }
      nextInventoryCommitted = inventoryResult.tracked;
    }

    const updated = await sql`
      UPDATE orders
      SET status = ${status}, inventory_committed = ${nextInventoryCommitted}, status_updated_at = NOW()
      WHERE order_number = ${orderNumber}
      RETURNING
        order_number AS "orderNumber",
        status,
        inventory_committed AS "inventoryCommitted",
        status_updated_at AS "statusUpdatedAt"
    `;

    const email = String(current[0].email || "").trim();
    const customerNotification = email
      ? await sendCustomerStatusEmail({
          orderNumber,
          customerName: String(current[0].customerName || "Customer"),
          customerEmail: email,
          status,
          itemsText: itemsText(current[0].items),
          total: Number(current[0].subtotal || 0) + Number(current[0].deliveryFee || 0),
        })
      : { configured: false, sent: false };

    return Response.json({ order: updated[0], customerNotification }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Unable to update order status.", error instanceof Error ? error.message : "Unknown error");
    return Response.json({ error: "The order status could not be updated." }, { status: 500 });
  }
}
