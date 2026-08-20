/**
 * SERAAN COLLECTION — Google Apps Script v3
 * Owner order alerts + customer order confirmation + customer status emails.
 *
 * Script Properties required:
 *   ORDER_ALERT_SECRET = same value as Vercel GOOGLE_ORDER_ALERT_SECRET
 *   ALERT_EMAIL        = owner email address (example: seraancollections@gmail.com)
 */

function doGet(e) {
  return jsonResponse({
    ok: true,
    service: "Seraan Order Alerts",
    version: 3,
    customerEmail: true,
    statusEmail: true,
    deliveryEstimate: true
  });
}

function doPost(e) {
  try {
    const props = PropertiesService.getScriptProperties();
    const EXPECTED_SECRET = props.getProperty("ORDER_ALERT_SECRET");
    const ALERT_EMAIL = props.getProperty("ALERT_EMAIL");

    if (!EXPECTED_SECRET || !ALERT_EMAIL) {
      return jsonResponse({ ok: false, error: "Server configuration missing" });
    }

    const data = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    if (data.secret !== EXPECTED_SECRET) {
      return jsonResponse({ ok: false, error: "Unauthorized" });
    }

    const eventType = String(data.eventType || "owner-order");

    if (eventType === "customer-order") {
      return sendCustomerOrderEmail(data);
    }

    if (eventType === "customer-status") {
      return sendCustomerStatusEmail(data);
    }

    return sendOwnerOrderEmail(data, ALERT_EMAIL);
  } catch (err) {
    console.error(err);
    return jsonResponse({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function sendOwnerOrderEmail(data, alertEmail) {
  const orderNumber = data.orderNumber || "Unknown";
  const customerName = data.customerName || "Customer";
  const phone = data.phone || "Not provided";
  const city = data.city || "Not provided";
  const province = data.province || "";
  const address = data.address || "Not provided";
  const items = data.items || "Not provided";
  const subtotal = Number(data.subtotal || 0);
  const delivery = Number(data.delivery || 0);
  const total = Number(data.total || subtotal + delivery);
  const adminOrderUrl = data.adminOrderUrl || "";

  const subject = "New Seraan order " + orderNumber + " — " + money(total);
  const text = [
    "NEW SERAAN ORDER",
    "Order: " + orderNumber,
    "Customer: " + customerName,
    "Phone: " + phone,
    "",
    items,
    "",
    "Subtotal: " + money(subtotal),
    "Delivery: " + money(delivery),
    "Total: " + money(total),
    "Location: " + [city, province].filter(Boolean).join(", "),
    "Address: " + address,
    "",
    adminOrderUrl ? "VIEW ORDER: " + adminOrderUrl : ""
  ].join("\n");

  const html = emailShell(
    "NEW ORDER",
    "A new Seraan order has arrived.",
    '<p style="margin:0 0 18px;color:#6d6259;font-size:14px;line-height:1.7">Order <strong style="color:#2b211b">' + escapeHtml(orderNumber) + '</strong> from ' + escapeHtml(customerName) + '.</p>' +
    detailTable([
      ["Customer", customerName],
      ["Phone", phone],
      ["Items", String(items).replace(/\n/g, " · ")],
      ["Subtotal", money(subtotal)],
      ["Delivery", money(delivery)],
      ["Total", money(total)],
      ["Location", [city, province].filter(Boolean).join(", ")],
      ["Address", address]
    ]) +
    (adminOrderUrl ? buttonHtml(adminOrderUrl, "VIEW ORDER") : "")
  );

  GmailApp.sendEmail(alertEmail, subject, text, {
    htmlBody: html,
    name: "Seraan Collection"
  });

  return jsonResponse({ ok: true, delivered: "owner" });
}

function sendCustomerOrderEmail(data) {
  const customerEmail = String(data.customerEmail || "").trim();
  if (!isValidEmail(customerEmail)) return jsonResponse({ ok: false, error: "Valid customer email required" });

  const orderNumber = data.orderNumber || "Unknown";
  const customerName = data.customerName || "Customer";
  const items = data.items || "Not provided";
  const subtotal = Number(data.subtotal || 0);
  const delivery = Number(data.delivery || 0);
  const total = Number(data.total || subtotal + delivery);
  const address = data.address || "";
  const city = data.city || "";
  const province = data.province || "";

  const subject = "We received your Seraan order " + orderNumber;
  const text = [
    "Thank you for choosing Seraan Collection.",
    "",
    "Your order " + orderNumber + " has been received successfully.",
    "",
    items,
    "",
    "Subtotal: " + money(subtotal),
    "Delivery: " + money(delivery),
    "Total: " + money(total),
    "Delivery address: " + [address, city, province].filter(Boolean).join(", "),
    "",
    "Payment: Cash on Delivery",
    "Estimated delivery: 2–4 working days after dispatch.",
    "We will contact you when your order moves toward dispatch."
  ].join("\n");

  const html = emailShell(
    "ORDER RECEIVED",
    "Thank you, " + escapeHtml(firstName(customerName)) + ".",
    '<p style="margin:0 0 18px;color:#6d6259;font-size:14px;line-height:1.75">Your order <strong style="color:#2b211b">' + escapeHtml(orderNumber) + '</strong> has been received successfully. No extra WhatsApp confirmation is required.</p>' +
    detailTable([
      ["Items", String(items).replace(/\n/g, " · ")],
      ["Subtotal", money(subtotal)],
      ["Delivery", money(delivery)],
      ["Total", money(total)],
      ["Payment", "Cash on Delivery"],
      ["Estimated delivery", "2–4 working days after dispatch"],
      ["Delivery address", [address, city, province].filter(Boolean).join(", ")]
    ]) +
    '<p style="margin:22px 0 0;color:#6d6259;font-size:13px;line-height:1.7">We’ll keep you updated as your order is confirmed, dispatched and delivered.</p>'
  );

  GmailApp.sendEmail(customerEmail, subject, text, {
    htmlBody: html,
    name: "Seraan Collection"
  });

  return jsonResponse({ ok: true, delivered: "customer-order" });
}

function sendCustomerStatusEmail(data) {
  const customerEmail = String(data.customerEmail || "").trim();
  if (!isValidEmail(customerEmail)) return jsonResponse({ ok: false, error: "Valid customer email required" });

  const orderNumber = data.orderNumber || "Unknown";
  const customerName = data.customerName || "Customer";
  const status = String(data.status || "updated").toLowerCase();
  const items = data.items || "";
  const total = Number(data.total || 0);
  const label = statusLabel(status);
  const message = statusMessage(status);

  const subject = "Seraan order " + orderNumber + " — " + label;
  const text = [
    "Hello " + firstName(customerName) + ",",
    "",
    "Your Seraan order " + orderNumber + " is now " + label + ".",
    message,
    "",
    items,
    total ? "Total: " + money(total) : ""
  ].filter(Boolean).join("\n");

  const html = emailShell(
    "ORDER UPDATE",
    label,
    '<p style="margin:0 0 18px;color:#6d6259;font-size:14px;line-height:1.75">Hello ' + escapeHtml(firstName(customerName)) + ', your order <strong style="color:#2b211b">' + escapeHtml(orderNumber) + '</strong> is now <strong style="color:#9a6d35">' + escapeHtml(label) + '</strong>.</p>' +
    '<p style="margin:0 0 20px;color:#6d6259;font-size:13px;line-height:1.7">' + escapeHtml(message) + '</p>' +
    detailTable([
      ["Order", orderNumber],
      ["Items", String(items).replace(/\n/g, " · ")],
      ["Total", total ? money(total) : "—"]
    ])
  );

  GmailApp.sendEmail(customerEmail, subject, text, {
    htmlBody: html,
    name: "Seraan Collection"
  });

  return jsonResponse({ ok: true, delivered: "customer-status" });
}

function testEmailAlert() {
  const props = PropertiesService.getScriptProperties();
  const alertEmail = props.getProperty("ALERT_EMAIL");
  if (!alertEmail || !isValidEmail(alertEmail)) throw new Error("Set a valid ALERT_EMAIL in Script Properties first.");

  GmailApp.sendEmail(alertEmail, "Seraan Order Alerts v3 test", "Your Seraan Gmail order alert system is working.", {
    htmlBody: emailShell("SYSTEM TEST", "Everything is connected.", '<p style="margin:0;color:#6d6259;font-size:14px;line-height:1.7">Owner alerts and customer email support are ready.</p>'),
    name: "Seraan Collection"
  });
}

function statusLabel(status) {
  const labels = {
    new: "Order received",
    confirmed: "Confirmed",
    processing: "Preparing your order",
    shipped: "Dispatched",
    delivered: "Delivered",
    cancelled: "Cancelled"
  };
  return labels[status] || "Updated";
}

function statusMessage(status) {
  const messages = {
    confirmed: "Your order has been confirmed and is being prepared for dispatch.",
    processing: "We are preparing your fragrances for dispatch.",
    shipped: "Your order has left Seraan Collection and is on its way to you. Estimated delivery is 2–4 working days after dispatch.",
    delivered: "Your order has been marked delivered. Thank you for choosing Seraan Collection.",
    cancelled: "Your order has been cancelled. If this was unexpected, please contact Seraan Collection.",
    new: "We have received your order successfully."
  };
  return messages[status] || "Your order status has been updated.";
}

function emailShell(kicker, title, bodyHtml) {
  return '<div style="margin:0;padding:32px 12px;background:#f4efe7;font-family:Arial,Helvetica,sans-serif;color:#2b211b">' +
    '<div style="max-width:620px;margin:0 auto;background:#fffdf9;border:1px solid #e2d9cc">' +
      '<div style="padding:30px 34px;border-bottom:1px solid #e7ded2;text-align:center">' +
        '<div style="font-family:Georgia,serif;font-size:27px;letter-spacing:8px">SERAAN</div>' +
        '<div style="margin-top:5px;font-size:9px;letter-spacing:5px;color:#8c7b6d">COLLECTION</div>' +
      '</div>' +
      '<div style="padding:36px 34px">' +
        '<div style="margin-bottom:9px;color:#a3773f;font-size:10px;font-weight:700;letter-spacing:3px">' + escapeHtml(kicker) + '</div>' +
        '<h1 style="margin:0 0 22px;font-family:Georgia,serif;font-weight:400;font-size:36px;line-height:1.08">' + title + '</h1>' +
        bodyHtml +
      '</div>' +
      '<div style="padding:20px 34px;border-top:1px solid #e7ded2;color:#918277;font-size:11px;line-height:1.6">Elegance in every drop. · seraancollections.com</div>' +
    '</div>' +
  '</div>';
}

function detailTable(rows) {
  return '<table role="presentation" style="width:100%;border-collapse:collapse">' + rows.map(function(row) {
    return '<tr>' +
      '<td style="padding:9px 0;border-bottom:1px solid #eee5da;color:#8a7d72;font-size:11px;vertical-align:top;width:34%">' + escapeHtml(row[0]) + '</td>' +
      '<td style="padding:9px 0;border-bottom:1px solid #eee5da;color:#2b211b;font-size:12px;line-height:1.55">' + escapeHtml(String(row[1] || "—")) + '</td>' +
    '</tr>';
  }).join("") + '</table>';
}

function buttonHtml(url, text) {
  return '<div style="margin-top:26px"><a href="' + escapeHtml(url) + '" style="display:inline-block;padding:14px 22px;background:#2c211b;color:#fff;text-decoration:none;font-size:10px;font-weight:700;letter-spacing:2px">' + escapeHtml(text) + '</a></div>';
}

function money(value) {
  return "Rs. " + Number(value || 0).toLocaleString("en-PK");
}

function firstName(value) {
  return String(value || "Customer").trim().split(/\s+/)[0] || "Customer";
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || ""));
}

function jsonResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

function escapeHtml(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
