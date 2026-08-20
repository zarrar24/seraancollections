"use client";

import { useState } from "react";
import Link from "next/link";
import { money, type Product } from "@/lib/catalog";

type CartItem = { product: string; size: 40 | 50; quantity: number };

export default function PerfumePurchase({ product, stock40 = null, stock50 = null }: { product: Product; stock40?: number | null; stock50?: number | null }) {
  const [size, setSize] = useState<40 | 50>(40);
  const [added, setAdded] = useState(false);
  const price = size === 40 ? product.price40 : product.price50;
  const stock = size === 40 ? stock40 : stock50;
  const outOfStock = stock === 0;

  const add = () => {
    let cart: CartItem[] = [];
    try {
      const raw = localStorage.getItem("seraan_cart");
      if (raw) cart = JSON.parse(raw) as CartItem[];
    } catch { cart = []; }
    const existing = cart.find((item) => item.product === product.name && item.size === size);
    if (existing) existing.quantity = Math.min(10, existing.quantity + 1);
    else cart.push({ product: product.name, size, quantity: 1 });
    localStorage.setItem("seraan_cart", JSON.stringify(cart));
    setAdded(true);
    window.setTimeout(() => setAdded(false), 2200);
  };

  return (
    <div className="seo-purchase">
      <p className="kicker">CHOOSE YOUR BOTTLE</p>
      <div className="seo-size-options">
        {([40, 50] as const).map((option) => (
          <button key={option} type="button" className={size === option ? "selected" : ""} onClick={() => setSize(option)}>
            <span>{option} ML</span><strong>{money(option === 40 ? product.price40 : product.price50)}</strong><small>{option === 40 ? "RECOMMENDED" : "SIGNATURE SIZE"}</small>
          </button>
        ))}
      </div>
      {stock !== null && <p className={`seo-stock ${outOfStock ? "out" : stock <= 5 ? "low" : ""}`}>{outOfStock ? "OUT OF STOCK" : stock <= 5 ? `LOW STOCK · ${stock} LEFT` : `IN STOCK · ${stock} AVAILABLE`}</p>}
      <button className="seo-add" type="button" disabled={outOfStock} onClick={add}>{outOfStock ? "OUT OF STOCK" : added ? "ADDED TO BAG ✓" : `ADD TO BAG · ${money(price)}`}</button>
      <Link className="seo-checkout" href="/checkout">GO TO CHECKOUT</Link>
    </div>
  );
}
