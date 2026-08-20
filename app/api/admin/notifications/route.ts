import { isAdminSessionValid } from "@/lib/adminAuth";
import {
  buildOwnerNotificationTestInput,
  getOwnerNotificationStatus,
  sendEmailOwnerNotification,
  sendWhatsAppOwnerNotification,
} from "@/lib/orderNotifications";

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
  return Response.json({ notifications: getOwnerNotificationStatus() }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: "This notification test is not allowed." }, { status: 403 });
  if (!isAdminSessionValid(request)) return unauthorized();

  let body: { channel?: unknown } = {};
  try { body = await request.json() as { channel?: unknown }; }
  catch { return Response.json({ error: "Invalid notification test request." }, { status: 400 }); }

  const channel = body.channel === "email" ? "email" : body.channel === "whatsapp" ? "whatsapp" : "";
  if (!channel) return Response.json({ error: "Choose WhatsApp or email." }, { status: 400 });

  const origin = new URL(request.url).origin;
  const input = buildOwnerNotificationTestInput(`${origin}/admin/orders`);
  const result = channel === "whatsapp"
    ? await sendWhatsAppOwnerNotification(input)
    : await sendEmailOwnerNotification(input);

  if (!result.configured) {
    return Response.json({ error: `${channel === "whatsapp" ? "WhatsApp" : "Email"} alerts are not configured in Vercel yet.`, result }, { status: 503 });
  }
  if (!result.sent) {
    return Response.json({ error: `${channel === "whatsapp" ? "WhatsApp" : "Email"} accepted the configuration but the test message was not delivered. Check the provider credentials and Vercel logs.`, result }, { status: 502 });
  }

  return Response.json({ ok: true, result }, { headers: { "Cache-Control": "no-store" } });
}
