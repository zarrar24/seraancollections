# Seraan Collection — Vercel Ready v30

v30 keeps the working v29 Neon checkout, photo reviews and private Order Desk, and adds an owner notification system so new orders do not depend on manually checking `/admin/orders`.

## New in v30 — automatic owner alerts

When an order is successfully stored in Neon, the server can automatically notify the store owner.

### Primary: WhatsApp Business Cloud API

A new-order alert contains:

- order number,
- customer name and phone,
- purchased items,
- subtotal,
- Rs. 149 delivery,
- final total,
- city/province,
- a direct **View Order** URL such as `/admin/orders/SRN-...`.

For reliable business-initiated WhatsApp notifications, template mode is recommended.

Required Vercel variables:

- `WHATSAPP_ACCESS_TOKEN`
- `WHATSAPP_PHONE_NUMBER_ID`
- `WHATSAPP_ORDER_RECIPIENT`

Recommended template variables:

- `WHATSAPP_ORDER_TEMPLATE` — approved Meta template name
- `WHATSAPP_ORDER_TEMPLATE_LANGUAGE` — defaults to `en_US`

The expected template body has four variables in this order:

1. order number
2. customer name
3. final total
4. direct admin order URL

Example template wording:

`New Seraan order {{1}} from {{2}}. Total: {{3}}. View order: {{4}}`

Without `WHATSAPP_ORDER_TEMPLATE`, v30 uses a normal text message. WhatsApp may restrict business-initiated free-form text outside an active customer-service window, which is why an approved template is recommended.

### Optional backup: Email via Resend

If WhatsApp fails and email backup is configured, v30 attempts an email alert.

- `RESEND_API_KEY`
- `ORDER_ALERT_EMAIL`
- `ORDER_ALERT_FROM`

Email is optional. Checkout continues to work even when notification providers are not configured.

## New in the Order Desk

Admin URL:

`/admin/orders`

New features:

- notification-health panel,
- WhatsApp test button,
- optional email test button,
- desktop notification opt-in while the Order Desk is open,
- live **New Orders** badge,
- browser-tab title shows the number of new orders,
- direct order URLs: `/admin/orders/<order-number>`,
- a notification link opens the exact order after admin login.

All v29 functions remain:

- password-protected admin session,
- live order refresh every 20 seconds,
- New / Confirmed / Processing / Shipped / Delivered / Cancelled statuses,
- customer and delivery details,
- COD totals,
- Rs. 149 delivery,
- customer Call/WhatsApp shortcuts,
- search, filters and CSV export,
- database health checks.

## Core required Vercel variables

- `DATABASE_URL`
- `ADMIN_PASSWORD`
- `ADMIN_SESSION_SECRET` (strongly recommended)

After adding or changing Vercel environment variables, redeploy the project.

## Reviews retained from v28/v29

- live average rating and count,
- photo reviews,
- up to 3 images,
- star filtering,
- Neon persistence,
- verified-purchase matching against order number + checkout phone.


## v31 — Google Apps Script Gmail order alerts

Set `GOOGLE_ORDER_ALERT_URL` and `GOOGLE_ORDER_ALERT_SECRET` in Vercel. When WhatsApp is not configured/sent, new orders are POSTed to the Google Apps Script Web App and your script sends the owner email. The admin Order Desk detects this configuration and its TEST EMAIL button uses the same production path.
