import { createHash, randomBytes } from "node:crypto";
import { getSql, isDatabaseConfigured } from "@/lib/db";
import { productByName } from "@/lib/catalog";
import { DELIVERY_FEE, ensureOrdersSchema } from "@/lib/orders";
import { notifyOwnerOfNewOrder, sendCustomerOrderConfirmationEmail } from "@/lib/orderNotifications";
import { ensureInventorySchema } from "@/lib/inventory";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type OrderInput = {
  items?: unknown;
  customer?: unknown;
  paymentMethod?: unknown;
  orderNote?: unknown;
  website?: unknown;
  turnstileToken?: unknown;
};

type RawItem = { product?: unknown; size?: unknown; quantity?: unknown };
type RawCustomer = {
  firstName?: unknown; lastName?: unknown; phone?: unknown; email?: unknown;
  address1?: unknown; address2?: unknown; city?: unknown; province?: unknown; postalCode?: unknown;
};

const allowedProvinces = new Set(["Punjab", "Sindh", "Khyber Pakhtunkhwa", "Balochistan", "Islamabad Capital Territory", "Gilgit-Baltistan", "Azad Jammu & Kashmir"]);
const clean = (value: unknown) => typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";

function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return true;
  try { return new URL(origin).host === host; } catch { return false; }
}

function getIpHash(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip")?.trim();
  if (!ip) return null;
  const salt = process.env.IP_HASH_SALT || "seraan-collection-orders-v1";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex");
}

function normalizePakPhone(value: string) {
  let digits = value.replace(/\D/g, "");
  if (digits.startsWith("0092")) digits = digits.slice(2);
  if (digits.startsWith("0") && digits.length === 11) digits = `92${digits.slice(1)}`;
  else if (digits.startsWith("3") && digits.length === 10) digits = `92${digits}`;
  if (!/^923\d{9}$/.test(digits)) return "";
  return `+${digits}`;
}

function createOrderNumber(prefix = "SRN") {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${randomBytes(2).toString("hex").toUpperCase()}`;
}

async function verifyTurnstile(request: Request, token: string) {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) return { enabled: false, success: true };
  if (!token) return { enabled: true, success: false };
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip")?.trim() || "";
  try {
    const form = new URLSearchParams({ secret, response: token });
    if (ip) form.set("remoteip", ip);
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form, cache: "no-store" });
    const result = await response.json() as { success?: boolean };
    return { enabled: true, success: result.success === true };
  } catch {
    return { enabled: true, success: false };
  }
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: "This order request is not allowed." }, { status: 403 });

  let body: OrderInput;
  try { body = (await request.json()) as OrderInput; }
  catch { return Response.json({ error: "Please submit a valid order." }, { status: 400 }); }

  // Invisible honeypot field: legitimate customers never fill this.
  if (clean(body.website)) return Response.json({ error: "Your order could not be submitted." }, { status: 400 });
  const turnstile = await verifyTurnstile(request, clean(body.turnstileToken));
  if (turnstile.enabled && !turnstile.success) return Response.json({ error: "Security verification failed. Please refresh checkout and try again." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 24) return Response.json({ error: "Your shopping bag is empty or too large." }, { status: 400 });

  const safeItems = [] as Array<{ product: string; size: 40 | 50; quantity: number; unitPrice: number; lineTotal: number }>;
  for (const raw of body.items as RawItem[]) {
    const productName = clean(raw.product);
    const product = productByName.get(productName);
    const size = Number(raw.size);
    const quantity = Number(raw.quantity);
    if (!product || (size !== 40 && size !== 50) || !Number.isInteger(quantity) || quantity < 1 || quantity > 10) return Response.json({ error: "One or more cart items are invalid." }, { status: 400 });
    const unitPrice = size === 40 ? product.price40 : product.price50;
    safeItems.push({ product: product.name, size: size as 40 | 50, quantity, unitPrice, lineTotal: unitPrice * quantity });
  }

  const customer = (body.customer && typeof body.customer === "object" ? body.customer : {}) as RawCustomer;
  const firstName = clean(customer.firstName);
  const lastName = clean(customer.lastName);
  const phone = normalizePakPhone(clean(customer.phone));
  const email = clean(customer.email).toLowerCase();
  const address1 = clean(customer.address1);
  const address2 = clean(customer.address2);
  const city = clean(customer.city);
  const province = clean(customer.province);
  const postalCode = clean(customer.postalCode);
  const orderNote = clean(body.orderNote);

  if (firstName.length < 2 || firstName.length > 50 || lastName.length < 2 || lastName.length > 50) return Response.json({ error: "Please enter your first and last name." }, { status: 400 });
  if (!phone) return Response.json({ error: "Please enter a valid Pakistani mobile number." }, { status: 400 });
  if (email && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120)) return Response.json({ error: "Please enter a valid email address." }, { status: 400 });
  if (address1.length < 5 || address1.length > 150 || address2.length > 120) return Response.json({ error: "Please enter a complete delivery address." }, { status: 400 });
  if (city.length < 2 || city.length > 70) return Response.json({ error: "Please enter a valid city." }, { status: 400 });
  if (!allowedProvinces.has(province)) return Response.json({ error: "Please select a valid province or region." }, { status: 400 });
  if (postalCode.length > 12 || orderNote.length > 300) return Response.json({ error: "Some order details are too long." }, { status: 400 });
  if (clean(body.paymentMethod) !== "cod") return Response.json({ error: "Cash on Delivery is the currently available payment method." }, { status: 400 });

  const subtotal = safeItems.reduce((sum, item) => sum + item.lineTotal, 0);
  const deliveryFee = DELIVERY_FEE;
  const total = subtotal + deliveryFee;
  const ipHash = getIpHash(request);
  const orderNumber = createOrderNumber();
  const safeItemsJson = JSON.stringify(safeItems);

  if (!isDatabaseConfigured()) {
    return Response.json({
      error: "Checkout is temporarily unavailable because order storage is not connected to this deployment. Your bag has not been cleared.",
      code: "database_not_configured",
    }, { status: 503 });
  }

  try {
    await ensureOrdersSchema();
    await ensureInventorySchema();
    const sql = getSql();

    // Stock protection only applies to sizes the owner has chosen to track.
    for (const item of safeItems) {
      const inventory = await sql`SELECT stock FROM inventory WHERE product = ${item.product} AND size_ml = ${item.size} LIMIT 1`;
      if (inventory.length && inventory[0].stock !== null && Number(inventory[0].stock) < item.quantity) {
        return Response.json({ error: `${item.product} ${item.size}ml does not have enough stock for this quantity. Please reduce the quantity or choose another size.`, code: "insufficient_stock" }, { status: 409 });
      }
    }

    // Free anti-fake-order protection: rate limits + duplicate detection.
    if (ipHash) {
      const recentByIp = await sql`SELECT COUNT(*)::int AS count FROM orders WHERE ip_hash = ${ipHash} AND created_at > NOW() - INTERVAL '1 hour'`;
      if (Number(recentByIp[0]?.count ?? 0) >= 5) {
        return Response.json({ error: "Too many order attempts from this connection. Please wait or contact Seraan Collection for assistance." }, { status: 429 });
      }
    }

    const recentByPhone = await sql`SELECT COUNT(*)::int AS count FROM orders WHERE phone = ${phone} AND created_at > NOW() - INTERVAL '1 hour'`;
    if (Number(recentByPhone[0]?.count ?? 0) >= 4) {
      return Response.json({ error: "Too many recent orders were placed with this phone number. Please contact Seraan Collection if you need to place another order." }, { status: 429 });
    }

    const duplicate = await sql`
      SELECT order_number AS "orderNumber"
      FROM orders
      WHERE phone = ${phone}
        AND subtotal = ${subtotal}
        AND items = ${safeItemsJson}::jsonb
        AND status <> 'cancelled'
        AND created_at > NOW() - INTERVAL '15 minutes'
      ORDER BY created_at DESC
      LIMIT 1
    `;
    if (duplicate.length) {
      return Response.json({
        error: `This looks like a duplicate of order ${duplicate[0].orderNumber}. Your first order is already saved, so please do not submit it again.`,
        code: "duplicate_order",
        orderNumber: duplicate[0].orderNumber,
      }, { status: 409 });
    }

    const inserted = await sql`
      INSERT INTO orders (order_number, customer_name, phone, email, address_line1, address_line2, city, province, postal_code, order_note, payment_method, items, subtotal, delivery_fee, ip_hash)
      VALUES (${orderNumber}, ${`${firstName} ${lastName}`}, ${phone}, ${email}, ${address1}, ${address2}, ${city}, ${province}, ${postalCode}, ${orderNote}, 'cod', ${safeItemsJson}::jsonb, ${subtotal}, ${deliveryFee}, ${ipHash})
      RETURNING order_number AS "orderNumber", subtotal, delivery_fee AS "deliveryFee", status, created_at AS "createdAt"
    `;

    const itemsText = safeItems.map((item) => `• ${item.quantity} × ${item.product} ${item.size}ml — Rs. ${item.lineTotal.toLocaleString("en-PK")}`).join("\n");
    const requestOrigin = new URL(request.url).origin;
    const adminOrderUrl = `${requestOrigin}/admin/orders/${encodeURIComponent(orderNumber)}`;
    const notificationInput = {
      orderNumber,
      customerName: `${firstName} ${lastName}`,
      phone,
      itemsText,
      subtotal,
      deliveryFee,
      total,
      city,
      province,
      address: [address1, address2].filter(Boolean).join(", "),
      paymentMethod: "cod",
      adminOrderUrl,
    };

    const [ownerNotification, customerEmailNotification] = await Promise.all([
      notifyOwnerOfNewOrder(notificationInput),
      email ? sendCustomerOrderConfirmationEmail({ ...notificationInput, customerEmail: email }) : Promise.resolve({ configured: false, sent: false }),
    ]);

    if (ownerNotification.whatsapp.sent || customerEmailNotification.sent) {
      try {
        await sql`
          UPDATE orders
          SET
            whatsapp_notified = CASE WHEN ${ownerNotification.whatsapp.sent} THEN TRUE ELSE whatsapp_notified END,
            customer_email_notified = CASE WHEN ${customerEmailNotification.sent} THEN TRUE ELSE customer_email_notified END
          WHERE order_number = ${orderNumber}
        `;
      } catch (notificationUpdateError) {
        console.error("Order was saved, but notification status could not be recorded.", notificationUpdateError instanceof Error ? notificationUpdateError.message : "Unknown error");
      }
    }

    return Response.json({
      order: { ...inserted[0], total, stored: true },
      whatsappNotification: ownerNotification.whatsapp,
      ownerNotification,
      customerEmailNotification,
    }, { status: 201 });
  } catch (error) {
    console.error("Unable to save order.", error instanceof Error ? error.message : "Unknown error");
    return Response.json({
      error: "We could not securely save this order to the Seraan order system. Your bag is still intact. Please try again or contact Seraan Collection for assistance.",
      code: "order_storage_failed",
    }, { status: 503 });
  }
}
