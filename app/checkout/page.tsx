"use client";

import Image from "next/image";
import Link from "next/link";
import Script from "next/script";
import { useEffect, useMemo, useRef, useState } from "react";
import { money, productByName } from "@/lib/catalog";
import UiIcon from "../UiIcon";

type CartItem = { product: string; size: 40 | 50; quantity: number };

type CheckoutProfile = {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  address1: string;
  address2: string;
  city: string;
  province: string;
  postalCode: string;
};

type Confirmation = {
  orderNumber: string;
  whatsappNotified: boolean;
  customerEmailSent: boolean;
  customerEmail: string;
};

const emptyProfile: CheckoutProfile = {
  firstName: "",
  lastName: "",
  phone: "",
  email: "",
  address1: "",
  address2: "",
  city: "",
  province: "Punjab",
  postalCode: "",
};

const provinces = ["Punjab", "Sindh", "Khyber Pakhtunkhwa", "Balochistan", "Islamabad Capital Territory", "Gilgit-Baltistan", "Azad Jammu & Kashmir"];
const DELIVERY_FEE = 149;
const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";

export default function CheckoutPage() {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [profile, setProfile] = useState<CheckoutProfile>(emptyProfile);
  const [saveInfo, setSaveInfo] = useState(false);
  const [orderNote, setOrderNote] = useState("");
  const [agree, setAgree] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [turnstileReady, setTurnstileReady] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const turnstileRef = useRef<HTMLDivElement>(null);
  const turnstileWidgetId = useRef<string | null>(null);

  useEffect(() => {
    try {
      const rawCart = localStorage.getItem("seraan_cart");
      if (rawCart) {
        const parsed = JSON.parse(rawCart) as CartItem[];
        if (Array.isArray(parsed)) setCart(parsed);
      }
      const rawProfile = localStorage.getItem("seraan_checkout_profile");
      if (rawProfile) {
        const saved = JSON.parse(rawProfile) as Partial<CheckoutProfile>;
        setProfile({ ...emptyProfile, ...saved });
        setSaveInfo(true);
      }
    } catch { /* keep defaults */ }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || !turnstileReady || !turnstileRef.current || turnstileWidgetId.current) return;
    const turnstile = (window as typeof window & { turnstile?: { render: (container: HTMLElement, options: Record<string, unknown>) => string } }).turnstile;
    if (!turnstile) return;
    turnstileWidgetId.current = turnstile.render(turnstileRef.current, {
      sitekey: TURNSTILE_SITE_KEY,
      theme: "light",
      size: "flexible",
      callback: (token: string) => setTurnstileToken(token),
      "expired-callback": () => setTurnstileToken(""),
      "error-callback": () => setTurnstileToken(""),
    });
  }, [turnstileReady]);

  const details = useMemo(() => cart.flatMap((item) => {
    const product = productByName.get(item.product);
    if (!product || (item.size !== 40 && item.size !== 50) || !Number.isInteger(item.quantity) || item.quantity < 1) return [];
    const quantity = Math.min(10, item.quantity);
    const price = item.size === 40 ? product.price40 : product.price50;
    return [{ ...item, quantity, product, price, lineTotal: price * quantity }];
  }), [cart]);

  const subtotal = details.reduce((sum, item) => sum + item.lineTotal, 0);
  const deliveryFee = DELIVERY_FEE;
  const total = subtotal + deliveryFee;

  const update = (key: keyof CheckoutProfile, value: string) => setProfile((current) => ({ ...current, [key]: value }));

  const supportWhatsappUrl = "https://wa.me/923229553835?text=Assalam-o-Alaikum%2C%20I%20need%20help%20with%20the%20Seraan%20Collection%20checkout.";

  const submitOrder = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!details.length) return;
    setError("");

    if (!agree) {
      setError("Please agree to the store policies before placing your order.");
      return;
    }
    if (TURNSTILE_SITE_KEY && !turnstileToken) {
      setError("Please complete the security check before placing your order.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: details.map((item) => ({ product: item.product.name, size: item.size, quantity: item.quantity })),
          customer: profile,
          paymentMethod: "cod",
          orderNote,
          website: "",
          turnstileToken,
        }),
      });
      const responseText = await response.text();
      let result: { order?: { orderNumber: string; stored?: boolean }; whatsappNotification?: { configured?: boolean; sent?: boolean }; customerEmailNotification?: { configured?: boolean; sent?: boolean }; error?: string; warning?: string } = {};
      if (responseText.trim()) {
        try {
          result = JSON.parse(responseText) as typeof result;
        } catch {
          throw new Error("Checkout received an invalid server response. Your bag is still safe. Please try again.");
        }
      }
      if (!response.ok || !result.order?.orderNumber || result.order.stored !== true) throw new Error(result.error || "Your order could not be securely saved. Please try again.");

      if (saveInfo) localStorage.setItem("seraan_checkout_profile", JSON.stringify(profile));
      else localStorage.removeItem("seraan_checkout_profile");
      localStorage.removeItem("seraan_cart");
      localStorage.removeItem("seraan_pending_order");
      setCart([]);

      const orderNumber = result.order.orderNumber;
      setConfirmation({
        orderNumber,
        whatsappNotified: result.whatsappNotification?.sent === true,
        customerEmailSent: result.customerEmailNotification?.sent === true,
        customerEmail: profile.email.trim(),
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "The server could not save your order.";
      setError(message);
      window.scrollTo({ top: Math.max(0, document.body.scrollHeight - 900), behavior: "smooth" });
    } finally {
      setSubmitting(false);
    }
  };

  if (!loaded) return <main className="checkout-shell"><div className="checkout-loading">Preparing your checkout…</div></main>;

  if (confirmation) {
    return (
      <main className="checkout-shell">
        <header className="checkout-header"><Link className="checkout-wordmark" href="/"><span>SERAAN</span><small>COLLECTION</small></Link><span>SECURE CHECKOUT</span></header>
        <section className="checkout-success">
          <span className="checkout-success-mark">✓</span>
          <p className="kicker">ORDER RECEIVED</p>
          <h1>Thank you.</h1>
          <p>Your order <strong>{confirmation.orderNumber}</strong> has been received and saved successfully. You do not need to confirm it again on WhatsApp.</p>
          {confirmation.customerEmailSent && confirmation.customerEmail && <p className="checkout-notification-status">✓ Order confirmation sent to <strong>{confirmation.customerEmail}</strong>.</p>}
          {confirmation.whatsappNotified && <p className="checkout-notification-status">✓ Seraan Collection has also received the automatic WhatsApp order notification.</p>}
          <p className="checkout-thank-you">Thank you for choosing Seraan Collection. We’ll contact you regarding dispatch and keep you updated as your order moves forward.</p>
          <Link href="/">CONTINUE SHOPPING</Link>
        </section>
      </main>
    );
  }

  if (!details.length) {
    return (
      <main className="checkout-shell">
        <header className="checkout-header"><Link className="checkout-wordmark" href="/"><span>SERAAN</span><small>COLLECTION</small></Link><span>CHECKOUT</span></header>
        <section className="checkout-empty"><span>◇</span><h1>Your bag is empty.</h1><p>Add a fragrance before continuing to checkout.</p><Link href="/#collection">EXPLORE THE COLLECTION</Link></section>
      </main>
    );
  }

  return (
    <main className="checkout-shell">
      {TURNSTILE_SITE_KEY && <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onLoad={() => setTurnstileReady(true)} />}
      <header className="checkout-header">
        <Link className="checkout-wordmark" href="/"><span>SERAAN</span><small>COLLECTION</small></Link>
        <div className="checkout-header-meta"><span>PAKISTAN CHECKOUT</span><small>Cash on Delivery</small></div>
      </header>

      <div className="checkout-layout">
        <form className="checkout-form" onSubmit={submitOrder}>
          <div className="checkout-mobile-summary">
            <span>{details.reduce((sum, item) => sum + item.quantity, 0)} item{details.reduce((sum, item) => sum + item.quantity, 0) === 1 ? "" : "s"} · incl. delivery</span>
            <strong>{money(total)}</strong>
          </div>

          <section className="checkout-section">
            <div className="checkout-section-title"><span>01</span><div><h2>Contact</h2><p>We’ll use these details for order and delivery updates.</p></div></div>
            <div className="checkout-grid two">
              <label><span>FIRST NAME</span><input required autoComplete="given-name" value={profile.firstName} onChange={(event) => update("firstName", event.target.value)} maxLength={50} /></label>
              <label><span>LAST NAME</span><input required autoComplete="family-name" value={profile.lastName} onChange={(event) => update("lastName", event.target.value)} maxLength={50} /></label>
            </div>
            <div className="checkout-grid two">
              <label><span>PHONE</span><input required inputMode="tel" autoComplete="tel" placeholder="03XX XXXXXXX" value={profile.phone} onChange={(event) => update("phone", event.target.value)} maxLength={24} /></label>
              <label><span>EMAIL <small>RECOMMENDED</small></span><input type="email" autoComplete="email" placeholder="you@example.com" value={profile.email} onChange={(event) => update("email", event.target.value)} maxLength={120} /><small className="checkout-field-hint">Get your order confirmation and status updates by email.</small></label>
            </div>
          </section>

          <section className="checkout-section">
            <div className="checkout-section-title"><span>02</span><div><h2>Delivery</h2><p>Enter the address where the courier should deliver your order.</p></div></div>
            <label><span>COUNTRY / REGION</span><input value="Pakistan" readOnly aria-readonly="true" /></label>
            <label><span>STREET ADDRESS</span><input required autoComplete="address-line1" placeholder="House, street, area" value={profile.address1} onChange={(event) => update("address1", event.target.value)} maxLength={150} /></label>
            <label><span>APARTMENT, SUITE, LANDMARK <small>OPTIONAL</small></span><input autoComplete="address-line2" value={profile.address2} onChange={(event) => update("address2", event.target.value)} maxLength={120} /></label>
            <div className="checkout-grid three">
              <label><span>CITY</span><input required autoComplete="address-level2" value={profile.city} onChange={(event) => update("city", event.target.value)} maxLength={70} /></label>
              <label><span>PROVINCE / REGION</span><select required autoComplete="address-level1" value={profile.province} onChange={(event) => update("province", event.target.value)}>{provinces.map((province) => <option value={province} key={province}>{province}</option>)}</select></label>
              <label><span>POSTAL CODE <small>OPTIONAL</small></span><input inputMode="numeric" autoComplete="postal-code" value={profile.postalCode} onChange={(event) => update("postalCode", event.target.value)} maxLength={12} /></label>
            </div>
            <label className="checkout-save"><input type="checkbox" checked={saveInfo} onChange={(event) => setSaveInfo(event.target.checked)} /><span>Save these details on this device for a faster checkout next time.</span></label>
          </section>

          <section className="checkout-section">
            <div className="checkout-section-title"><span>03</span><div><h2>Delivery method</h2><p>Nationwide delivery through Seraan Collection’s courier partners.</p></div></div>
            <div className="checkout-choice selected"><span className="choice-dot" /><div><strong>Standard delivery</strong><small>Estimated arrival: 2–4 working days after dispatch.</small></div><strong>{money(deliveryFee)}</strong></div>
          </section>

          <section className="checkout-section">
            <div className="checkout-section-title"><span>04</span><div><h2>Payment</h2><p>Online card payment is not enabled yet, so no card details are collected.</p></div></div>
            <div className="checkout-choice selected"><span className="choice-dot" /><div><strong>Cash on Delivery</strong><small>Pay the courier when your confirmed order arrives.</small></div><strong>COD</strong></div>
          </section>

          <section className="checkout-section">
            <div className="checkout-section-title"><span>05</span><div><h2>Order note</h2><p>Optional instructions for your order or delivery.</p></div></div>
            <label><textarea value={orderNote} onChange={(event) => setOrderNote(event.target.value)} maxLength={300} placeholder="Gift note, preferred call time, landmark…" /></label>
          </section>

          <label className="checkout-policy-check"><input type="checkbox" checked={agree} onChange={(event) => setAgree(event.target.checked)} required /><span>I agree to the Seraan Collection <Link href="/#policies">store policies</Link> and confirm that the delivery details above are correct.</span></label>
          {TURNSTILE_SITE_KEY && <div className="checkout-turnstile-wrap"><div ref={turnstileRef} className="checkout-turnstile" /><small>Protected by Cloudflare Turnstile. No CAPTCHA puzzles.</small></div>}
          {error && <p className="checkout-error" role="alert">{error} <a href={supportWhatsappUrl} target="_blank" rel="noreferrer">Contact checkout support.</a></p>}
          <button className="checkout-submit" type="submit" disabled={submitting}>{submitting ? "SUBMITTING ORDER…" : `PLACE ORDER · ${money(total)}`}</button>
          <p className="checkout-submit-note">Your order is saved immediately after submission. No extra WhatsApp confirmation is required.</p>
        </form>

        <aside className="checkout-summary" aria-label="Order summary">
          <div className="checkout-summary-inner">
            <p className="kicker">YOUR ORDER</p>
            <h2>Order summary</h2>
            <div className="checkout-summary-items">
              {details.map((item) => (
                <article key={`${item.product.name}-${item.size}`}>
                  <div className="checkout-summary-image"><Image src={item.product.image} alt={`Seraan ${item.product.name}`} fill unoptimized sizes="80px" /><span>{item.quantity}</span></div>
                  <div><strong>{item.product.name}</strong><small>{item.size} ML · {item.product.category}</small></div>
                  <strong>{money(item.lineTotal)}</strong>
                </article>
              ))}
            </div>
            <div className="checkout-totals"><div><span>Subtotal</span><strong>{money(subtotal)}</strong></div><div><span>Delivery</span><strong>{money(deliveryFee)}</strong></div><div className="checkout-total"><span>Total <small>PKR</small></span><strong>{money(total)}</strong></div></div>
            <div className="checkout-assurance"><span>✓</span><p><strong>Protected checkout</strong><small>Prices and totals are verified before your order is saved.</small></p></div>
            <Link className="checkout-edit-cart" href="/"><UiIcon name="bag" /> RETURN TO BAG</Link>
          </div>
        </aside>
      </div>
    </main>
  );
}
