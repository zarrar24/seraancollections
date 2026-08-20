"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import UiIcon from "../../UiIcon";

type OrderStatus = "new" | "confirmed" | "processing" | "shipped" | "delivered" | "cancelled";
type OrderItem = { product: string; size: 40 | 50; quantity: number; unitPrice: number; lineTotal: number };
type AdminOrder = {
  orderNumber: string;
  customerName: string;
  phone: string;
  email: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  province: string;
  postalCode: string;
  orderNote: string;
  paymentMethod: string;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  status: OrderStatus;
  whatsappNotified: boolean;
  customerEmailNotified: boolean;
  inventoryCommitted?: boolean;
  createdAt: string;
  statusUpdatedAt: string;
};

type SessionState = "checking" | "setup" | "login" | "ready";
type NotificationStatus = {
  whatsapp: { configured: boolean; mode: "template" | "text" | "not-configured"; recipientConfigured: boolean };
  email: { configured: boolean; provider: "google-apps-script" | "resend" | "not-configured" };
};

const statusLabels: Record<OrderStatus, string> = {
  new: "New",
  confirmed: "Confirmed",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

const statusFlow: OrderStatus[] = ["new", "confirmed", "processing", "shipped", "delivered", "cancelled"];
const money = (value: number) => `Rs. ${Number(value || 0).toLocaleString("en-PK")}`;
const dateTime = (value: string) => new Intl.DateTimeFormat("en-PK", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));

function whatsappPhone(phone: string) {
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `92${digits.slice(1)}`;
  if (digits.startsWith("3") && digits.length === 10) digits = `92${digits}`;
  return digits;
}

function itemsText(order: AdminOrder) {
  return order.items.map((item) => `${item.quantity} × ${item.product} ${item.size}ml`).join(", ");
}

export function AdminOrdersPage({ initialOrderNumber = "" }: { initialOrderNumber?: string } = {}) {
  const [session, setSession] = useState<SessionState>("checking");
  const [databaseConfigured, setDatabaseConfigured] = useState(true);
  const [password, setPassword] = useState("");
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [selected, setSelected] = useState<AdminOrder | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | OrderStatus>("all");
  const [loading, setLoading] = useState(false);
  const [loggingIn, setLoggingIn] = useState(false);
  const [updating, setUpdating] = useState("");
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [notificationStatus, setNotificationStatus] = useState<NotificationStatus | null>(null);
  const [notificationTest, setNotificationTest] = useState<"" | "whatsapp" | "email">("");
  const [notificationMessage, setNotificationMessage] = useState("");
  const [desktopPermission, setDesktopPermission] = useState<NotificationPermission | "unsupported">("unsupported");
  const directOrderPending = useRef(Boolean(initialOrderNumber));
  const knownOrders = useRef<Set<string> | null>(null);

  const checkSession = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/session", { cache: "no-store" });
      const result = await response.json() as { adminConfigured?: boolean; databaseConfigured?: boolean; authenticated?: boolean };
      setDatabaseConfigured(result.databaseConfigured !== false);
      if (!result.adminConfigured) setSession("setup");
      else if (!result.authenticated) setSession("login");
      else setSession("ready");
    } catch {
      setError("The admin session could not be checked. Refresh the page and try again.");
      setSession("login");
    }
  }, []);

  const loadNotificationStatus = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/notifications", { cache: "no-store" });
      if (response.status === 401) return;
      const result = await response.json() as { notifications?: NotificationStatus };
      if (response.ok && result.notifications) setNotificationStatus(result.notifications);
    } catch {
      // Orders remain usable even if notification health cannot be checked.
    }
  }, []);

  const loadOrders = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/orders", { cache: "no-store" });
      const text = await response.text();
      let result: { orders?: AdminOrder[]; error?: string; code?: string } = {};
      if (text.trim()) result = JSON.parse(text) as typeof result;
      if (response.status === 401) {
        setSession("login");
        return;
      }
      if (!response.ok) {
        if (result.code === "database_not_configured") setDatabaseConfigured(false);
        throw new Error(result.error || "Orders could not be loaded.");
      }
      const normalized = (result.orders ?? []).map((order) => ({
        ...order,
        subtotal: Number(order.subtotal),
        deliveryFee: Number(order.deliveryFee),
        items: Array.isArray(order.items) ? order.items : [],
      }));
      setOrders(normalized);
      setLastUpdated(new Date());
      if (directOrderPending.current && initialOrderNumber) {
        const directOrder = normalized.find((order) => order.orderNumber.toLowerCase() === initialOrderNumber.toLowerCase());
        if (directOrder) setSelected(directOrder);
        else setError(`Order ${initialOrderNumber} was not found in the latest 300 orders.`);
        directOrderPending.current = false;
      } else {
        setSelected((current) => current ? normalized.find((order) => order.orderNumber === current.orderNumber) ?? null : null);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Orders could not be loaded.");
    } finally {
      if (!quiet) setLoading(false);
    }
  }, [initialOrderNumber]);

  useEffect(() => { void checkSession(); }, [checkSession]);
  useEffect(() => {
    if (session !== "ready") return;
    void loadOrders();
    void loadNotificationStatus();
    const orderTimer = window.setInterval(() => { void loadOrders(true); }, 20000);
    const notificationTimer = window.setInterval(() => { void loadNotificationStatus(); }, 60000);
    return () => { window.clearInterval(orderTimer); window.clearInterval(notificationTimer); };
  }, [session, loadOrders, loadNotificationStatus]);

  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setDesktopPermission("unsupported");
      return;
    }
    setDesktopPermission(Notification.permission);
  }, []);

  const login = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoggingIn(true);
    setError("");
    try {
      const response = await fetch("/api/admin/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Login failed.");
      setPassword("");
      setSession("ready");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Login failed.");
    } finally {
      setLoggingIn(false);
    }
  };

  const logout = async () => {
    await fetch("/api/admin/session", { method: "DELETE" }).catch(() => undefined);
    setOrders([]);
    setSelected(null);
    setSession("login");
  };

  const updateStatus = async (orderNumber: string, status: OrderStatus) => {
    setUpdating(orderNumber);
    setError("");
    try {
      const response = await fetch("/api/admin/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderNumber, status }),
      });
      const result = await response.json() as { error?: string; customerNotification?: { configured?: boolean; sent?: boolean; error?: string } };
      if (!response.ok) throw new Error(result.error || "Status could not be updated.");
      if (result.customerNotification?.sent) setNotificationMessage("Order status updated and the customer email was sent successfully.");
      else if (result.customerNotification?.configured && result.customerNotification.error) setNotificationMessage(`Order status updated, but the customer email could not be sent: ${result.customerNotification.error}`);
      else setNotificationMessage("Order status updated.");
      await loadOrders(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Status could not be updated.");
    } finally {
      setUpdating("");
    }
  };

  const testOwnerNotification = async (channel: "whatsapp" | "email") => {
    setNotificationTest(channel);
    setNotificationMessage("");
    try {
      const response = await fetch("/api/admin/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Test notification failed.");
      setNotificationMessage(`${channel === "whatsapp" ? "WhatsApp" : "Email"} test sent successfully.`);
      await loadNotificationStatus();
    } catch (caught) {
      setNotificationMessage(caught instanceof Error ? caught.message : "Test notification failed.");
    } finally {
      setNotificationTest("");
    }
  };

  const enableDesktopAlerts = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setDesktopPermission("unsupported");
      return;
    }
    const permission = await Notification.requestPermission();
    setDesktopPermission(permission);
  };

  const filteredOrders = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== "all" && order.status !== statusFilter) return false;
      if (!needle) return true;
      return [order.orderNumber, order.customerName, order.phone, order.email, order.city, order.province, itemsText(order)]
        .some((value) => value.toLowerCase().includes(needle));
    });
  }, [orders, query, statusFilter]);

  const stats = useMemo(() => {
    const nonCancelled = orders.filter((order) => order.status !== "cancelled");
    const active = orders.filter((order) => ["confirmed", "processing", "shipped"].includes(order.status)).length;
    const deliveredOrders = orders.filter((order) => order.status === "delivered");
    const delivered = deliveredOrders.length;
    const orderValue = nonCancelled.reduce((sum, order) => sum + order.subtotal + order.deliveryFee, 0);
    const deliveredRevenue = deliveredOrders.reduce((sum, order) => sum + order.subtotal + order.deliveryFee, 0);
    const averageOrder = nonCancelled.length ? Math.round(orderValue / nonCancelled.length) : 0;
    const cancelled = orders.filter((order) => order.status === "cancelled").length;
    const cancellationRate = orders.length ? Math.round((cancelled / orders.length) * 100) : 0;
    const productUnits = new Map<string, number>();
    nonCancelled.forEach((order) => order.items.forEach((item) => productUnits.set(item.product, (productUnits.get(item.product) || 0) + item.quantity)));
    const topProduct = [...productUnits.entries()].sort((a, b) => b[1] - a[1])[0];
    return {
      newOrders: orders.filter((order) => order.status === "new").length,
      active,
      delivered,
      orderValue,
      deliveredRevenue,
      averageOrder,
      cancellationRate,
      topProductName: topProduct?.[0] || "—",
      topProductUnits: topProduct?.[1] || 0,
    };
  }, [orders]);

  useEffect(() => {
    if (session !== "ready") return;
    document.title = stats.newOrders > 0 ? `(${stats.newOrders}) New Orders | Seraan` : "Order Desk | Seraan Collection";
    return () => { document.title = "Order Desk | Seraan Collection"; };
  }, [session, stats.newOrders]);

  useEffect(() => {
    if (session !== "ready") return;
    const current = new Set(orders.map((order) => order.orderNumber));
    if (!knownOrders.current) {
      knownOrders.current = current;
      return;
    }
    const newlySeen = orders.filter((order) => order.status === "new" && !knownOrders.current?.has(order.orderNumber));
    knownOrders.current = current;
    if (!newlySeen.length || desktopPermission !== "granted" || typeof Notification === "undefined") return;
    const latest = newlySeen[0];
    const notification = new Notification("New Seraan order", {
      body: `${latest.orderNumber} · ${latest.customerName} · ${money(latest.subtotal + latest.deliveryFee)}`,
      tag: latest.orderNumber,
    });
    notification.onclick = () => { window.focus(); window.location.href = `/admin/orders/${encodeURIComponent(latest.orderNumber)}`; };
  }, [orders, session, desktopPermission]);

  const exportCsv = () => {
    const quote = (value: string | number | boolean) => `"${String(value).replaceAll('"', '""')}"`;
    const rows = [
      ["Order", "Date", "Status", "Customer", "Phone", "Email", "Items", "Subtotal", "Delivery", "Total", "City", "Province", "Address", "Note"],
      ...filteredOrders.map((order) => [
        order.orderNumber,
        dateTime(order.createdAt),
        statusLabels[order.status],
        order.customerName,
        order.phone,
        order.email,
        itemsText(order),
        order.subtotal,
        order.deliveryFee,
        order.subtotal + order.deliveryFee,
        order.city,
        order.province,
        [order.addressLine1, order.addressLine2, order.city, order.province, order.postalCode].filter(Boolean).join(", "),
        order.orderNote,
      ]),
    ];
    const csv = rows.map((row) => row.map(quote).join(",")).join("\n");
    const blob = new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `seraan-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (session === "checking") {
    return <main className="admin-shell admin-center"><div className="admin-loader" /><p>Opening Seraan Order Desk…</p></main>;
  }

  if (session === "setup") {
    return (
      <main className="admin-shell admin-center">
        <section className="admin-setup-card">
          <Link className="admin-wordmark" href="/"><span>SERAAN</span><small>COLLECTION</small></Link>
          <p className="admin-kicker">PRIVATE ORDER DESK</p>
          <h1>One security setting is required.</h1>
          <p>Set <strong>ADMIN_PASSWORD</strong> in this Vercel project’s Environment Variables, then redeploy. Use a strong password with at least 10 characters. You can optionally also set <strong>ADMIN_SESSION_SECRET</strong>.</p>
          {!databaseConfigured && <p className="admin-warning">Neon is also not visible to this deployment. Make sure <strong>DATABASE_URL</strong> is attached to this same Vercel project.</p>}
          <button onClick={() => void checkSession()}>CHECK AGAIN</button>
          <Link href="/">RETURN TO STORE</Link>
        </section>
      </main>
    );
  }

  if (session === "login") {
    return (
      <main className="admin-shell admin-login-shell">
        <section className="admin-login-panel">
          <Link className="admin-wordmark" href="/"><span>SERAAN</span><small>COLLECTION</small></Link>
          <div>
            <p className="admin-kicker">PRIVATE ORDER DESK</p>
            <h1>Welcome back.</h1>
            <p>Sign in to review customer orders and manage dispatch status.</p>
          </div>
          <form onSubmit={login}>
            <label><span>ADMIN PASSWORD</span><input autoFocus type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={10} required /></label>
            {error && <p className="admin-form-error">{error}</p>}
            <button type="submit" disabled={loggingIn}>{loggingIn ? "SIGNING IN…" : "OPEN ORDER DESK"}</button>
          </form>
          <small>Protected by a secure, HTTP-only admin session.</small>
        </section>
        <aside className="admin-login-visual"><div><p>SERAAN COLLECTION</p><h2>Orders.<br />Customers.<br /><em>Dispatch.</em></h2><span>Everything important in one private workspace.</span></div></aside>
      </main>
    );
  }

  return (
    <main className="admin-shell admin-dashboard">
      <header className="admin-header">
        <Link className="admin-wordmark" href="/"><span>SERAAN</span><small>COLLECTION</small></Link>
        <div className="admin-header-status"><i /><span>ORDER DESK</span><small>{lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString("en-PK", { hour: "2-digit", minute: "2-digit" })}` : "Connecting…"}</small></div>
        <div className="admin-header-actions"><Link href="/admin/inventory">INVENTORY &amp; PROFIT</Link><Link href="/" target="_blank">VIEW STORE</Link><button onClick={() => void logout()}>LOG OUT</button></div>
      </header>

      <section className="admin-content">
        <div className="admin-title-row">
          <div><p className="admin-kicker">SERAAN OPERATIONS</p><h1>Customer orders</h1><p>New orders refresh automatically every 20 seconds.</p></div>
          <button className="admin-refresh" onClick={() => void loadOrders()} disabled={loading}>{loading ? "REFRESHING…" : <><UiIcon name="pulse" /> REFRESH NOW</>}</button>
        </div>

        <section className="admin-notification-card">
          <div className="admin-notification-intro">
            <div><p className="admin-kicker">AUTOMATIC ORDER ALERTS</p><h2>Know about new orders without checking this page.</h2></div>
            <span className={`admin-live-order-badge ${stats.newOrders ? "has-new" : ""}`}>{stats.newOrders ? `${stats.newOrders} NEW` : "NO NEW ORDERS"}</span>
          </div>
          <div className="admin-notification-grid">
            <article>
              <div><span>WHATSAPP OWNER ALERT</span><strong>{notificationStatus?.whatsapp.configured ? `Ready · ${notificationStatus.whatsapp.mode === "template" ? "template mode" : "text mode"}` : "Setup required"}</strong><small>Every saved order includes a direct View Order link.</small></div>
              <button disabled={!notificationStatus?.whatsapp.configured || notificationTest === "whatsapp"} onClick={() => void testOwnerNotification("whatsapp")}>{notificationTest === "whatsapp" ? "SENDING…" : "TEST WHATSAPP"}</button>
            </article>
            <article>
              <div><span>EMAIL ORDER ALERT</span><strong>{notificationStatus?.email.configured ? `Ready · ${notificationStatus.email.provider === "google-apps-script" ? "Gmail via Apps Script" : "Resend"}` : "Setup required"}</strong><small>{notificationStatus?.email.provider === "google-apps-script" ? "Primary Gmail owner alert for every saved order." : "Automatic owner email alert."}</small></div>
              <button disabled={!notificationStatus?.email.configured || notificationTest === "email"} onClick={() => void testOwnerNotification("email")}>{notificationTest === "email" ? "SENDING…" : "TEST EMAIL"}</button>
            </article>
            <article>
              <div><span>DESKTOP ALERTS</span><strong>{desktopPermission === "granted" ? "Enabled" : desktopPermission === "denied" ? "Blocked in browser" : desktopPermission === "unsupported" ? "Not supported" : "Available"}</strong><small>Works while the Order Desk is open in this browser.</small></div>
              <button disabled={desktopPermission === "granted" || desktopPermission === "denied" || desktopPermission === "unsupported"} onClick={() => void enableDesktopAlerts()}>{desktopPermission === "granted" ? "ENABLED" : "ENABLE"}</button>
            </article>
          </div>
          {!notificationStatus?.email.configured && <p className="admin-notification-setup">For automatic Gmail order alerts, add <strong>GOOGLE_ORDER_ALERT_URL</strong> and <strong>GOOGLE_ORDER_ALERT_SECRET</strong> in this Vercel project, then redeploy.</p>}
          {notificationMessage && <p className="admin-notification-message">{notificationMessage}</p>}
        </section>

        {!databaseConfigured && <div className="admin-alert"><strong>Neon database is not connected to this deployment.</strong><span>Attach DATABASE_URL to this Vercel project before accepting orders.</span></div>}
        {error && <div className="admin-alert error"><strong>Order Desk needs attention.</strong><span>{error}</span></div>}

        <div className="admin-stat-grid">
          <article><span>NEW ORDERS</span><strong>{stats.newOrders}</strong><small>Waiting for confirmation</small></article>
          <article><span>ACTIVE</span><strong>{stats.active}</strong><small>Confirmed to shipped</small></article>
          <article><span>DELIVERED</span><strong>{stats.delivered}</strong><small>Completed orders</small></article>
          <article><span>ORDER VALUE</span><strong>{money(stats.orderValue)}</strong><small>Non-cancelled orders shown</small></article>
        </div>


        <section className="admin-insight-card">
          <div className="admin-insight-heading"><div><p className="admin-kicker">BUSINESS SNAPSHOT</p><h2>See what is selling at a glance.</h2></div><small>Based on the latest {orders.length} order{orders.length === 1 ? "" : "s"} loaded</small></div>
          <div className="admin-insight-grid">
            <article><span>DELIVERED REVENUE</span><strong>{money(stats.deliveredRevenue)}</strong><small>Completed order value</small></article>
            <article><span>AVERAGE ORDER</span><strong>{money(stats.averageOrder)}</strong><small>Non-cancelled orders</small></article>
            <article><span>TOP PERFUME</span><strong>{stats.topProductName}</strong><small>{stats.topProductUnits} unit{stats.topProductUnits === 1 ? "" : "s"} ordered</small></article>
            <article><span>CANCELLATION RATE</span><strong>{stats.cancellationRate}%</strong><small>Across loaded orders</small></article>
          </div>
        </section>

        <section className="admin-orders-card">
          <div className="admin-toolbar">
            <label className="admin-search"><UiIcon name="search" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search order, customer, phone, city or perfume…" /></label>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as "all" | OrderStatus)}>
              <option value="all">All statuses</option>
              {statusFlow.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}
            </select>
            <button onClick={exportCsv} disabled={!filteredOrders.length}>EXPORT CSV</button>
          </div>

          <div className="admin-table-wrap">
            <table className="admin-order-table">
              <thead><tr><th>ORDER</th><th>CUSTOMER</th><th>ITEMS</th><th>TOTAL</th><th>LOCATION</th><th>STATUS</th><th>PLACED</th><th /></tr></thead>
              <tbody>
                {!filteredOrders.length && <tr><td className="admin-no-orders" colSpan={8}>{loading ? "Loading orders…" : "No orders match this view."}</td></tr>}
                {filteredOrders.map((order) => (
                  <tr key={order.orderNumber} className={order.status === "new" ? "is-new" : ""}>
                    <td><button className="admin-order-link" onClick={() => setSelected(order)}>{order.orderNumber}</button>{order.whatsappNotified && <small className="admin-wa-sent">WA notified</small>}</td>
                    <td><strong>{order.customerName}</strong><a href={`tel:${order.phone}`}>{order.phone}</a></td>
                    <td><span className="admin-items-summary">{itemsText(order)}</span><small>{order.items.reduce((sum, item) => sum + item.quantity, 0)} unit{order.items.reduce((sum, item) => sum + item.quantity, 0) === 1 ? "" : "s"}</small></td>
                    <td><strong>{money(order.subtotal + order.deliveryFee)}</strong><small>incl. {money(order.deliveryFee)} delivery</small></td>
                    <td><strong>{order.city}</strong><small>{order.province}</small></td>
                    <td><span className={`admin-status status-${order.status}`}>{statusLabels[order.status]}</span></td>
                    <td><strong>{new Date(order.createdAt).toLocaleDateString("en-PK", { day: "2-digit", month: "short" })}</strong><small>{new Date(order.createdAt).toLocaleTimeString("en-PK", { hour: "2-digit", minute: "2-digit" })}</small></td>
                    <td><button className="admin-view-button" onClick={() => setSelected(order)}>VIEW</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </section>

      {selected && (
        <div className="admin-drawer-backdrop" onMouseDown={(event) => { if (event.currentTarget === event.target) setSelected(null); }}>
          <aside className="admin-drawer" aria-label={`Order ${selected.orderNumber}`}>
            <div className="admin-drawer-head"><div><p className="admin-kicker">ORDER DETAILS</p><h2>{selected.orderNumber}</h2><span>{dateTime(selected.createdAt)}</span></div><button aria-label="Close order details" onClick={() => setSelected(null)}>×</button></div>

            <div className="admin-drawer-status">
              <span className={`admin-status status-${selected.status}`}>{statusLabels[selected.status]}</span>
              <select value={selected.status} disabled={updating === selected.orderNumber} onChange={(event) => void updateStatus(selected.orderNumber, event.target.value as OrderStatus)}>
                {statusFlow.map((status) => <option key={status} value={status}>Set {statusLabels[status]}</option>)}
              </select>
            </div>

            {selected.status === "new" && <button className="admin-confirm-button" disabled={updating === selected.orderNumber} onClick={() => void updateStatus(selected.orderNumber, "confirmed")}>{updating === selected.orderNumber ? "UPDATING…" : "✓ CONFIRM ORDER"}</button>}

            <section className="admin-drawer-section"><h3>Products</h3>{selected.items.map((item, index) => <div className="admin-drawer-item" key={`${item.product}-${item.size}-${index}`}><div><strong>{item.product}</strong><small>{item.size} ML · Qty {item.quantity}</small></div><strong>{money(item.lineTotal)}</strong></div>)}</section>
            <section className="admin-drawer-section admin-price-breakdown"><div><span>Subtotal</span><strong>{money(selected.subtotal)}</strong></div><div><span>Delivery</span><strong>{money(selected.deliveryFee)}</strong></div><div><span>Total</span><strong>{money(selected.subtotal + selected.deliveryFee)}</strong></div><small>Payment: Cash on Delivery</small></section>

            <section className="admin-drawer-section"><h3>Customer</h3><strong>{selected.customerName}</strong><a href={`tel:${selected.phone}`}>{selected.phone}</a>{selected.email && <a href={`mailto:${selected.email}`}>{selected.email}</a>}<div className="admin-contact-actions"><a href={`tel:${selected.phone}`}>CALL CUSTOMER</a><a target="_blank" rel="noreferrer" href={`https://wa.me/${whatsappPhone(selected.phone)}?text=${encodeURIComponent(`Assalam-o-Alaikum ${selected.customerName}, this is Seraan Collection regarding order ${selected.orderNumber}.`)}`}>WHATSAPP</a></div></section>
            <section className="admin-drawer-section"><h3>Delivery address</h3><address>{selected.addressLine1}{selected.addressLine2 && <><br />{selected.addressLine2}</>}<br />{selected.city}, {selected.province}{selected.postalCode && <> {selected.postalCode}</>}</address></section>
            {selected.orderNote && <section className="admin-drawer-section"><h3>Order note</h3><p>{selected.orderNote}</p></section>}
            <section className="admin-drawer-section admin-system-info"><h3>Order system</h3><div><span>Website order stored</span><strong>✓ Yes</strong></div><div><span>Customer confirmation email</span><strong>{selected.customerEmailNotified ? "✓ Sent" : selected.email ? "Not sent / Apps Script v2 required" : "No customer email"}</strong></div><div><span>WhatsApp owner notification</span><strong>{selected.whatsappNotified ? "✓ Sent" : "Not sent / not configured"}</strong></div><div><span>Direct order link</span><Link href={`/admin/orders/${encodeURIComponent(selected.orderNumber)}`}>OPEN DIRECT PAGE</Link></div><div><span>Last status change</span><strong>{dateTime(selected.statusUpdatedAt || selected.createdAt)}</strong></div></section>
          </aside>
        </div>
      )}
    </main>
  );
}


export default function Page() {
  return <AdminOrdersPage />;
}
