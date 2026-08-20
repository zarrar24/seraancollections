import { createHash, randomBytes } from "node:crypto";
import { getSql, isDatabaseConfigured } from "@/lib/db";
import { productByName } from "@/lib/catalog";
import { DELIVERY_FEE, ensureOrdersSchema } from "@/lib/orders";
import { notifyOwnerOfNewOrder } from "@/lib/orderNotifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";


type OrderInput = {
  items?: unknown;
  customer?: unknown;
  paymentMethod?: unknown;
  orderNote?: unknown;
  website?: unknown;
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


function createOrderNumber(prefix = "SRN") {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${randomBytes(2).toString("hex").toUpperCase()}`;
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: "This order request is not allowed." }, { status: 403 });

  let body: OrderInput;
  try { body = (await request.json()) as OrderInput; }
  catch { return Response.json({ error: "Please submit a valid order." }, { status: 400 }); }

  if (clean(body.website)) return Response.json({ error: "Your order could not be submitted." }, { status: 400 });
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
  const phone = clean(customer.phone);
  const email = clean(customer.email).toLowerCase();
  const address1 = clean(customer.address1);
  const address2 = clean(customer.address2);
  const city = clean(customer.city);
  const province = clean(customer.province);
  const postalCode = clean(customer.postalCode);
  const orderNote = clean(body.orderNote);

  if (firstName.length < 2 || firstName.length > 50 || lastName.length < 2 || lastName.length > 50) return Response.json({ error: "Please enter your first and last name." }, { status: 400 });
  if (!/^(?:\+92|0092|92|0)?3\d{9}$/.test(phone.replace(/[\s()-]/g, ""))) return Response.json({ error: "Please enter a valid Pakistani mobile number." }, { status: 400 });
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

  if (!isDatabaseConfigured()) {
    return Response.json({
      error: "Checkout is temporarily unavailable because order storage is not connected to this deployment. Your bag has not been cleared.",
      code: "database_not_configured",
    }, { status: 503 });
  }

  try {
    await ensureOrdersSchema();
    const sql = getSql();
    if (ipHash) {
      const recent = await sql`SELECT COUNT(*)::int AS count FROM orders WHERE ip_hash = ${ipHash} AND created_at > NOW() - INTERVAL '1 hour'`;
      if (Number(recent[0]?.count ?? 0) >= 5) return Response.json({ error: "Too many order attempts. Please contact us on WhatsApp for assistance." }, { status: 429 });
    }

    const inserted = await sql`
      INSERT INTO orders (order_number, customer_name, phone, email, address_line1, address_line2, city, province, postal_code, order_note, payment_method, items, subtotal, delivery_fee, ip_hash)
      VALUES (${orderNumber}, ${`${firstName} ${lastName}`}, ${phone}, ${email}, ${address1}, ${address2}, ${city}, ${province}, ${postalCode}, ${orderNote}, 'cod', ${JSON.stringify(safeItems)}::jsonb, ${subtotal}, ${deliveryFee}, ${ipHash})
      RETURNING order_number AS "orderNumber", subtotal, delivery_fee AS "deliveryFee", status, created_at AS "createdAt"
    `;

    const itemsText = safeItems.map((item) => `• ${item.quantity} × ${item.product} ${item.size}ml — Rs. ${item.lineTotal.toLocaleString("en-PK")}`).join("\n");
    const requestOrigin = new URL(request.url).origin;
    const adminOrderUrl = `${requestOrigin}/admin/orders/${encodeURIComponent(orderNumber)}`;
    const ownerNotification = await notifyOwnerOfNewOrder({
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
    });
    if (ownerNotification.whatsapp.sent) {
      try {
        await sql`UPDATE orders SET whatsapp_notified = TRUE WHERE order_number = ${orderNumber}`;
      } catch (notificationUpdateError) {
        console.error("Order was saved, but WhatsApp notification status could not be recorded.", notificationUpdateError instanceof Error ? notificationUpdateError.message : "Unknown error");
      }
    }

    return Response.json({ order: { ...inserted[0], total, stored: true }, whatsappNotification: ownerNotification.whatsapp, ownerNotification }, { status: 201 });
  } catch (error) {
    console.error("Unable to save order.", error instanceof Error ? error.message : "Unknown error");
    return Response.json({
      error: "We could not securely save this order to the Seraan order system. Your bag is still intact. Please try again or contact Seraan Collection for assistance.",
      code: "order_storage_failed",
    }, { status: 503 });
  }
}
