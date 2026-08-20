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
  paymentMethod: string;
  adminOrderUrl: string;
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
    email: {
      configured: Boolean(
        process.env.RESEND_API_KEY?.trim() &&
        process.env.ORDER_ALERT_EMAIL?.trim() &&
        process.env.ORDER_ALERT_FROM?.trim(),
      ),
    },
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

export async function sendEmailOwnerNotification(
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

export async function notifyOwnerOfNewOrder(input: NotifyOwnerInput) {
  const whatsapp = await sendWhatsAppOwnerNotification(input);
  const email = whatsapp.sent
    ? { configured: getOwnerNotificationStatus().email.configured, sent: false, mode: "email" as const }
    : await sendEmailOwnerNotification(input);

  return { whatsapp, email };
}

export function buildOwnerNotificationTestInput(adminOrderUrl: string): NotifyOwnerInput {
  return {
    orderNumber: "SRN-TEST-NOTIFY",
    customerName: "Notification Test",
    phone: "0300 0000000",
    itemsText: "• 1 × Atish 40ml — Rs. 2,090",
    subtotal: 2090,
    deliveryFee: 149,
    total: 2239,
    city: "Islamabad",
    province: "Islamabad Capital Territory",
    paymentMethod: "cod",
    adminOrderUrl,
  };
}
