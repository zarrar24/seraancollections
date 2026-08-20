"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { products } from "@/lib/catalog";
import UiIcon from "../../UiIcon";

type OrderStatus = "new" | "confirmed" | "processing" | "shipped" | "delivered" | "cancelled";
type OrderItem = { product: string; size: 40 | 50; quantity: number; unitPrice: number; lineTotal: number };
type Order = { orderNumber: string; items: OrderItem[]; subtotal: number; deliveryFee: number; status: OrderStatus; city: string; createdAt: string };
type InventoryRow = { product: string; sizeMl: 40 | 50; stock: number | null; unitCost: number | null; lowStockThreshold: number; updatedAt: string };

const money = (value: number) => `Rs. ${Math.round(Number(value || 0)).toLocaleString("en-PK")}`;

export default function InventoryPage() {
  const [ready, setReady] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [inventory, setInventory] = useState<InventoryRow[]>([]);
  const [saving, setSaving] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = async () => {
    setError("");
    const session = await fetch("/api/admin/session", { cache: "no-store" });
    const sessionResult = await session.json() as { authenticated?: boolean };
    if (!sessionResult.authenticated) { window.location.href = "/admin/orders"; return; }
    const [ordersResponse, inventoryResponse] = await Promise.all([
      fetch("/api/admin/orders", { cache: "no-store" }),
      fetch("/api/admin/inventory", { cache: "no-store" }),
    ]);
    const ordersResult = await ordersResponse.json() as { orders?: Order[]; error?: string };
    const inventoryResult = await inventoryResponse.json() as { inventory?: InventoryRow[]; error?: string };
    if (!ordersResponse.ok) throw new Error(ordersResult.error || "Orders could not be loaded.");
    if (!inventoryResponse.ok) throw new Error(inventoryResult.error || "Inventory could not be loaded.");
    setOrders((ordersResult.orders || []).map((order) => ({ ...order, subtotal: Number(order.subtotal), deliveryFee: Number(order.deliveryFee), items: Array.isArray(order.items) ? order.items : [] })));
    setInventory((inventoryResult.inventory || []).map((row) => ({ ...row, stock: row.stock === null ? null : Number(row.stock), unitCost: row.unitCost === null ? null : Number(row.unitCost) })));
    setReady(true);
  };

  useEffect(() => { void load().catch((caught) => setError(caught instanceof Error ? caught.message : "The dashboard could not be loaded.")); }, []);

  const metrics = useMemo(() => {
    const activeOrders = orders.filter((order) => order.status !== "cancelled");
    const delivered = orders.filter((order) => order.status === "delivered");
    const todayKey = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" });
    const now = new Date();
    const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const todaySales = activeOrders.filter((order) => new Date(order.createdAt).toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" }) === todayKey).reduce((sum, order) => sum + order.subtotal + order.deliveryFee, 0);
    const monthRevenue = activeOrders.filter((order) => { const d = new Date(order.createdAt); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}` === monthKey; }).reduce((sum, order) => sum + order.subtotal + order.deliveryFee, 0);
    const deliveredRevenue = delivered.reduce((sum, order) => sum + order.subtotal + order.deliveryFee, 0);
    const deliveryExpense = delivered.reduce((sum, order) => sum + order.deliveryFee, 0);
    const costMap = new Map(inventory.map((row) => [`${row.product}-${row.sizeMl}`, row.unitCost]));
    let cogs = 0; let missingCostLines = 0;
    for (const order of delivered) for (const item of order.items) {
      const cost = costMap.get(`${item.product}-${item.size}`);
      if (cost === null || typeof cost === "undefined") missingCostLines += 1;
      else cogs += Number(cost) * Number(item.quantity || 0);
    }
    const grossProfit = delivered.reduce((sum, order) => sum + order.subtotal, 0) - cogs;
    const productUnits = new Map<string, number>();
    const citySales = new Map<string, number>();
    for (const order of activeOrders) {
      citySales.set(order.city || "Unknown", (citySales.get(order.city || "Unknown") || 0) + order.subtotal + order.deliveryFee);
      for (const item of order.items) productUnits.set(item.product, (productUnits.get(item.product) || 0) + Number(item.quantity || 0));
    }
    const topProduct = [...productUnits.entries()].sort((a, b) => b[1] - a[1])[0] || ["—", 0];
    const topCity = [...citySales.entries()].sort((a, b) => b[1] - a[1])[0] || ["—", 0];
    return {
      todaySales, monthRevenue, deliveredRevenue, deliveryExpense, cogs, grossProfit, missingCostLines,
      cancelled: orders.filter((order) => order.status === "cancelled").length,
      cancellationRate: orders.length ? Math.round((orders.filter((order) => order.status === "cancelled").length / orders.length) * 100) : 0,
      topProduct: String(topProduct[0]), topProductUnits: Number(topProduct[1]), topCity: String(topCity[0]), topCitySales: Number(topCity[1]),
    };
  }, [orders, inventory]);

  const updateLocal = (product: string, sizeMl: 40 | 50, key: "stock" | "unitCost" | "lowStockThreshold", value: string) => {
    setInventory((rows) => rows.map((row) => row.product === product && row.sizeMl === sizeMl ? { ...row, [key]: value === "" ? null : Number(value) } : row));
  };

  const saveRow = async (row: InventoryRow) => {
    const id = `${row.product}-${row.sizeMl}`;
    setSaving(id); setMessage(""); setError("");
    try {
      const response = await fetch("/api/admin/inventory", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(row) });
      const result = await response.json() as { inventory?: InventoryRow; error?: string };
      if (!response.ok || !result.inventory) throw new Error(result.error || "Inventory could not be saved.");
      setInventory((rows) => rows.map((candidate) => candidate.product === row.product && candidate.sizeMl === row.sizeMl ? { ...candidate, ...result.inventory } : candidate));
      setMessage(`${row.product} ${row.sizeMl}ml updated.`);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Inventory could not be saved."); }
    finally { setSaving(""); }
  };

  if (!ready && !error) return <main className="admin-shell"><div className="admin-loading">Preparing Inventory &amp; Profit…</div></main>;

  return (
    <main className="admin-shell admin-dashboard profit-dashboard">
      <header className="admin-header"><Link className="admin-wordmark" href="/"><span>SERAAN</span><small>COLLECTION</small></Link><div className="admin-header-status"><i /><span>BUSINESS CONTROL</span><small>Inventory · margin · sales</small></div><div className="admin-header-actions"><Link href="/admin/orders">ORDER DESK</Link><Link href="/" target="_blank">VIEW STORE</Link></div></header>
      <section className="admin-content">
        <div className="admin-title-row"><div><p className="admin-kicker">SERAAN INTELLIGENCE</p><h1>Profit &amp; inventory</h1><p>Set your real bottle costs and stock here. Confirming an order automatically reduces tracked stock; cancelling restores it.</p></div><button className="admin-refresh" onClick={() => void load()} disabled={!ready}><UiIcon name="pulse" /> REFRESH</button></div>
        {error && <div className="admin-alert error"><strong>Dashboard needs attention.</strong><span>{error}</span></div>}
        {message && <div className="admin-alert"><strong>Saved.</strong><span>{message}</span></div>}

        <div className="profit-metric-grid">
          <article><span>TODAY'S SALES</span><strong>{money(metrics.todaySales)}</strong><small>Non-cancelled orders</small></article>
          <article><span>MONTH REVENUE</span><strong>{money(metrics.monthRevenue)}</strong><small>Current month</small></article>
          <article><span>DELIVERED REVENUE</span><strong>{money(metrics.deliveredRevenue)}</strong><small>Completed orders</small></article>
          <article className={metrics.missingCostLines ? "needs-data" : "profit-highlight"}><span>GROSS PROFIT</span><strong>{metrics.missingCostLines ? "SET COSTS" : money(metrics.grossProfit)}</strong><small>{metrics.missingCostLines ? `${metrics.missingCostLines} delivered item line(s) have no cost` : `Revenue before overhead · COGS ${money(metrics.cogs)}`}</small></article>
          <article><span>DELIVERY EXPENSE</span><strong>{money(metrics.deliveryExpense)}</strong><small>Using stored delivery fee per delivered order</small></article>
          <article><span>TOP PERFUME</span><strong>{metrics.topProduct}</strong><small>{metrics.topProductUnits} unit{metrics.topProductUnits === 1 ? "" : "s"} ordered</small></article>
          <article><span>TOP CITY</span><strong>{metrics.topCity}</strong><small>{money(metrics.topCitySales)} order value</small></article>
          <article><span>CANCELLATION RATE</span><strong>{metrics.cancellationRate}%</strong><small>{metrics.cancelled} cancelled order{metrics.cancelled === 1 ? "" : "s"}</small></article>
        </div>

        <section className="inventory-card">
          <div className="admin-insight-heading"><div><p className="admin-kicker">INVENTORY &amp; MARGINS</p><h2>Control every bottle.</h2></div><small>Blank stock = not tracked · Blank cost = excluded from profit</small></div>
          <div className="inventory-table-wrap"><table className="inventory-table"><thead><tr><th>SCENT</th><th>SIZE</th><th>SELLING PRICE</th><th>UNIT COST</th><th>STOCK</th><th>LOW AT</th><th>MARGIN</th><th /></tr></thead><tbody>
            {inventory.map((row) => {
              const product = products.find((item) => item.name === row.product);
              const sell = row.sizeMl === 40 ? product?.price40 || 0 : product?.price50 || 0;
              const margin = row.unitCost === null ? null : sell - row.unitCost;
              const low = row.stock !== null && row.stock <= row.lowStockThreshold;
              return <tr key={`${row.product}-${row.sizeMl}`} className={low ? "low-stock-row" : ""}><td><strong>{row.product}</strong><small>{product?.category}</small></td><td>{row.sizeMl} ML</td><td><strong>{money(sell)}</strong></td><td><input inputMode="numeric" value={row.unitCost ?? ""} placeholder="Not set" onChange={(event) => updateLocal(row.product, row.sizeMl, "unitCost", event.target.value)} /></td><td><input inputMode="numeric" value={row.stock ?? ""} placeholder="Not tracked" onChange={(event) => updateLocal(row.product, row.sizeMl, "stock", event.target.value)} />{low && <small className="low-stock-badge">LOW STOCK</small>}</td><td><input inputMode="numeric" value={row.lowStockThreshold ?? 5} onChange={(event) => updateLocal(row.product, row.sizeMl, "lowStockThreshold", event.target.value)} /></td><td><strong>{margin === null ? "—" : money(margin)}</strong><small>{margin === null || !sell ? "Set cost" : `${Math.round((margin / sell) * 100)}%`}</small></td><td><button disabled={saving === `${row.product}-${row.sizeMl}`} onClick={() => void saveRow(row)}>{saving === `${row.product}-${row.sizeMl}` ? "SAVING…" : "SAVE"}</button></td></tr>;
            })}
          </tbody></table></div>
        </section>
      </section>
    </main>
  );
}
