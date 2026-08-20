export type NotificationDelivery = {
  configured: boolean;
  sent: boolean;
  mode?: "template" | "text" | "email";
  error?: string;
};

export type OwnerNotificationStatus = {
  whatsapp: {
    configured: boolean;
    mode: "template" | "text" | "not-configured";
    recipientConfigured: boolean;
  };
  email: {
    configured: boolean;
    provider: "google-apps-script" | "resend" | "not-configured";
  };
};

type NotifyOwnerInput = {
  orderNumber: string;
  customerName: string;
  phone: string;
  itemsText: string;
  subtotal: number;
  deliveryFee: number;
  total: number;
  city: string;
  province: string;
  address: string;
  paymentMethod: string;
  adminOrderUrl: string;
};

type CustomerOrderEmailInput = {
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  phone: string;
  itemsText: string;
  subtotal: number;
  deliveryFee: number;
  total: number;
  city: string;
  province: string;
  address: string;
  paymentMethod: string;
};

type CustomerStatusEmailInput = {
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  status: string;
  itemsText: string;
  total: number;
};

const money = (value: number) => `Rs. ${Number(value || 0).toLocaleString("en-PK")}`;

function digits(value: string | undefined) {
  return (value || "").replace(/\D/g, "");
}

export function getOwnerNotificationStatus(): OwnerNotificationStatus {
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const recipient = digits(process.env.WHATSAPP_ORDER_RECIPIENT);
  const template = process.env.WHATSAPP_ORDER_TEMPLATE?.trim();
  const whatsappConfigured = Boolean(token && phoneNumberId && recipient);

  return {
    whatsapp: {
      configured: whatsappConfigured,
      mode: whatsappConfigured ? (template ? "template" : "text") : "not-configured",
      recipientConfigured: Boolean(recipient),
    },
    email: (() => {
      const googleConfigured = Boolean(
        process.env.GOOGLE_ORDER_ALERT_URL?.trim() &&
        process.env.GOOGLE_ORDER_ALERT_SECRET?.trim(),
      );
      const resendConfigured = Boolean(
        process.env.RESEND_API_KEY?.trim() &&
        process.env.ORDER_ALERT_EMAIL?.trim() &&
        process.env.ORDER_ALERT_FROM?.trim(),
      );
      return {
        configured: googleConfigured || resendConfigured,
        provider: googleConfigured ? "google-apps-script" : resendConfigured ? "resend" : "not-configured",
      };
    })(),
  };
}

function buildPlainTextMessage(input: NotifyOwnerInput) {
  return [
    "🔔 NEW SERAAN ORDER",
    `Order: ${input.orderNumber}`,
    `Customer: ${input.customerName}`,
    `Phone: ${input.phone}`,
    "",
    input.itemsText,
    "",
    `Subtotal: ${money(input.subtotal)}`,
    `Delivery: ${money(input.deliveryFee)}`,
    `Total: ${money(input.total)}`,
    `Payment: ${input.paymentMethod === "cod" ? "Cash on Delivery" : input.paymentMethod}`,
    `Location: ${input.city}, ${input.province}`,
    `Address: ${input.address}`,
    "",
    `VIEW ORDER: ${input.adminOrderUrl}`,
  ].join("\n");
}

export async function sendWhatsAppOwnerNotification(
  input: NotifyOwnerInput,
  fetchImpl: typeof fetch = fetch,
): Promise<NotificationDelivery> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const recipient = digits(process.env.WHATSAPP_ORDER_RECIPIENT);
  const template = process.env.WHATSAPP_ORDER_TEMPLATE?.trim();
  const languageCode = process.env.WHATSAPP_ORDER_TEMPLATE_LANGUAGE?.trim() || "en_US";

  if (!token || !phoneNumberId || !recipient) return { configured: false, sent: false };

  const payload = template
    ? {
        messaging_product: "whatsapp",
        to: recipient,
        type: "template",
        template: {
          name: template,
          language: { code: languageCode },
          components: [
            {
              type: "body",
              parameters: [
                { type: "text", text: input.orderNumber },
                { type: "text", text: input.customerName },
                { type: "text", text: money(input.total) },
                { type: "text", text: input.adminOrderUrl },
              ],
            },
          ],
        },
      }
    : {
        messaging_product: "whatsapp",
        to: recipient,
        type: "text",
        text: { preview_url: true, body: buildPlainTextMessage(input) },
      };

  try {
    const response = await fetchImpl(`https://graph.facebook.com/v23.0/${phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(6000),
    });

    if (!response.ok) {
      const details = (await response.text()).slice(0, 500);
      console.error("WhatsApp owner notification failed.", response.status, details);
      return { configured: true, sent: false, mode: template ? "template" : "text", error: `WhatsApp API returned ${response.status}.` };
    }

    return { configured: true, sent: true, mode: template ? "template" : "text" };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown WhatsApp API error";
    console.error("WhatsApp owner notification failed.", message);
    return { configured: true, sent: false, mode: template ? "template" : "text", error: message };
  }
}

async function postGoogleAppsScript(
  payload: Record<string, unknown>,
  fetchImpl: typeof fetch = fetch,
): Promise<NotificationDelivery> {
  const url = process.env.GOOGLE_ORDER_ALERT_URL?.trim();
  const secret = process.env.GOOGLE_ORDER_ALERT_SECRET?.trim();
  if (!url || !secret) return { configured: false, sent: false };

  try {
    const response = await fetchImpl(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret, ...payload }),
      redirect: "follow",
      signal: AbortSignal.timeout(10000),
    });

    const text = await response.text();
    if (!response.ok) {
      console.error("Google Apps Script notification failed.", response.status, text.slice(0, 500));
      return { configured: true, sent: false, mode: "email", error: `Google Apps Script returned ${response.status}.` };
    }

    try {
      const result = JSON.parse(text) as { ok?: boolean; error?: string };
      if (result.ok !== true) {
        const error = result.error || "Google Apps Script did not confirm delivery.";
        console.error("Google Apps Script notification failed.", error);
        return { configured: true, sent: false, mode: "email", error };
      }
    } catch {
      console.error("Google Apps Script notification returned an unexpected response.", text.slice(0, 500));
      return { configured: true, sent: false, mode: "email", error: "Google Apps Script returned an unexpected response." };
    }

    return { configured: true, sent: true, mode: "email" };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown Google Apps Script error";
    console.error("Google Apps Script notification failed.", message);
    return { configured: true, sent: false, mode: "email", error: message };
  }
}

export async function sendGoogleAppsScriptOwnerNotification(
  input: NotifyOwnerInput,
  fetchImpl: typeof fetch = fetch,
): Promise<NotificationDelivery> {
  return postGoogleAppsScript({
    eventType: "owner-order",
    orderNumber: input.orderNumber,
    customerName: input.customerName,
    phone: input.phone,
    city: input.city,
    province: input.province,
    address: input.address,
    items: input.itemsText,
    subtotal: input.subtotal,
    delivery: input.deliveryFee,
    total: input.total,
    paymentMethod: input.paymentMethod,
    adminOrderUrl: input.adminOrderUrl,
  }, fetchImpl);
}

async function googleAppsScriptSupportsCustomerEmail(fetchImpl: typeof fetch = fetch) {
  const url = process.env.GOOGLE_ORDER_ALERT_URL?.trim();
  if (!url) return false;
  try {
    const separator = url.includes("?") ? "&" : "?";
    const response = await fetchImpl(`${url}${separator}capabilities=1`, {
      method: "GET",
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return false;
    const text = await response.text();
    const result = JSON.parse(text) as { version?: number; customerEmail?: boolean };
    return result.customerEmail === true || Number(result.version || 0) >= 2;
  } catch {
    return false;
  }
}

export async function sendCustomerOrderConfirmationEmail(
  input: CustomerOrderEmailInput,
  fetchImpl: typeof fetch = fetch,
): Promise<NotificationDelivery> {
  if (!input.customerEmail) return { configured: false, sent: false };
  const googleConfigured = Boolean(process.env.GOOGLE_ORDER_ALERT_URL?.trim() && process.env.GOOGLE_ORDER_ALERT_SECRET?.trim());
  if (!googleConfigured) return { configured: false, sent: false };
  const supported = await googleAppsScriptSupportsCustomerEmail(fetchImpl);
  if (!supported) return { configured: false, sent: false, mode: "email", error: "Apps Script v2 customer email support is not deployed yet." };

  return postGoogleAppsScript({
    eventType: "customer-order",
    orderNumber: input.orderNumber,
    customerName: input.customerName,
    customerEmail: input.customerEmail,
    phone: input.phone,
    city: input.city,
    province: input.province,
    address: input.address,
    items: input.itemsText,
    subtotal: input.subtotal,
    delivery: input.deliveryFee,
    total: input.total,
    paymentMethod: input.paymentMethod,
  }, fetchImpl);
}

export async function sendCustomerStatusEmail(
  input: CustomerStatusEmailInput,
  fetchImpl: typeof fetch = fetch,
): Promise<NotificationDelivery> {
  if (!input.customerEmail) return { configured: false, sent: false };
  const googleConfigured = Boolean(process.env.GOOGLE_ORDER_ALERT_URL?.trim() && process.env.GOOGLE_ORDER_ALERT_SECRET?.trim());
  if (!googleConfigured) return { configured: false, sent: false };
  const supported = await googleAppsScriptSupportsCustomerEmail(fetchImpl);
  if (!supported) return { configured: false, sent: false, mode: "email", error: "Apps Script v2 customer email support is not deployed yet." };

  return postGoogleAppsScript({
    eventType: "customer-status",
    orderNumber: input.orderNumber,
    customerName: input.customerName,
    customerEmail: input.customerEmail,
    status: input.status,
    items: input.itemsText,
    total: input.total,
  }, fetchImpl);
}

async function sendResendOwnerNotification(
  input: NotifyOwnerInput,
  fetchImpl: typeof fetch = fetch,
): Promise<NotificationDelivery> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const to = process.env.ORDER_ALERT_EMAIL?.trim();
  const from = process.env.ORDER_ALERT_FROM?.trim();
  if (!apiKey || !to || !from) return { configured: false, sent: false };

  const subject = `New Seraan order ${input.orderNumber} — ${money(input.total)}`;
  const text = buildPlainTextMessage(input);
  try {
    const response = await fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to: [to], subject, text }),
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) {
      const details = (await response.text()).slice(0, 500);
      console.error("Email owner notification failed.", response.status, details);
      return { configured: true, sent: false, mode: "email", error: `Email API returned ${response.status}.` };
    }
    return { configured: true, sent: true, mode: "email" };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown email API error";
    console.error("Email owner notification failed.", message);
    return { configured: true, sent: false, mode: "email", error: message };
  }
}

export async function sendEmailOwnerNotification(
  input: NotifyOwnerInput,
  fetchImpl: typeof fetch = fetch,
): Promise<NotificationDelivery> {
  const google = await sendGoogleAppsScriptOwnerNotification(input, fetchImpl);
  if (google.configured) return google;
  return sendResendOwnerNotification(input, fetchImpl);
}

export async function notifyOwnerOfNewOrder(input: NotifyOwnerInput) {
  const [whatsapp, email] = await Promise.all([
    sendWhatsAppOwnerNotification(input),
    sendEmailOwnerNotification(input),
  ]);
  return { whatsapp, email };
}

export function buildOwnerNotificationTestInput(adminOrderUrl: string): NotifyOwnerInput {
  return {
    orderNumber: "SRN-TEST-NOTIFY",
    customerName: "Notification Test",
    phone: "+923000000000",
    itemsText: "• 1 × Atish 40ml — Rs. 2,190",
    subtotal: 2190,
    deliveryFee: 149,
    total: 2339,
    city: "Islamabad",
    province: "Islamabad Capital Territory",
    address: "Blue Area, Islamabad",
    paymentMethod: "cod",
    adminOrderUrl,
  };
}
