import { clearAdminSessionCookie, createAdminSessionCookie, isAdminConfigured, isAdminSessionValid, verifyAdminPassword } from "@/lib/adminAuth";
import { isDatabaseConfigured } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return true;
  try { return new URL(origin).host === host; } catch { return false; }
}

export async function GET(request: Request) {
  return Response.json({
    adminConfigured: isAdminConfigured(),
    databaseConfigured: isDatabaseConfigured(),
    authenticated: isAdminSessionValid(request),
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: "This login request is not allowed." }, { status: 403 });
  if (!isAdminConfigured()) {
    return Response.json({ error: "Admin access is not configured. Set ADMIN_PASSWORD in Vercel first." }, { status: 503 });
  }

  let body: { password?: unknown } = {};
  try { body = await request.json() as { password?: unknown }; }
  catch { return Response.json({ error: "Please enter the admin password." }, { status: 400 }); }

  const password = typeof body.password === "string" ? body.password : "";
  if (!verifyAdminPassword(password)) {
    await new Promise((resolve) => setTimeout(resolve, 450));
    return Response.json({ error: "Incorrect admin password." }, { status: 401 });
  }

  return Response.json({ ok: true }, {
    headers: {
      "Set-Cookie": createAdminSessionCookie(),
      "Cache-Control": "no-store",
    },
  });
}

export async function DELETE(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: "This request is not allowed." }, { status: 403 });
  return Response.json({ ok: true }, {
    headers: {
      "Set-Cookie": clearAdminSessionCookie(),
      "Cache-Control": "no-store",
    },
  });
}
