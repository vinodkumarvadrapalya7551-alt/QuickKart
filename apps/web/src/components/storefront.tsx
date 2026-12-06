"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import type { CatalogProduct } from "@/lib/demo-products";
import { calculateOrderFees, formatPaise, MAX_CART_LINES, MAX_ITEM_QUANTITY } from "@/lib/orders/pricing";
import CatalogAssistant from "@/components/catalog-assistant";

const categories = ["All", "Fruits & Vegetables", "Dairy & Eggs", "Staples", "Snacks", "Health & Nutrition"];
const emojiByCategory: Record<string, string> = {
  "Fruits & Vegetables": "🥦",
  "Dairy & Eggs": "🥛",
  Staples: "🌾",
  Snacks: "🍪",
  "Health & Nutrition": "🌿",
};

type Account = { name: string; phone: string; email: string };
type OrderPayment = {
  orderId: string;
  gatewayOrderId: string;
  amountPaise: number;
  currency: string;
  razorpayKeyId: string;
};
type RazorpayResult = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};
type PaymentStatus = "CONFIRMED" | "PAYMENT_AUTHORIZED" | "REFUND_PENDING" | "FAILED";
type PendingPaymentVerification = { result: RazorpayResult; orderId: string };
type CompletedPayment = { orderId: string; status: PaymentStatus };
type RazorpayOptions = {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill: { name: string; contact: string };
  method: { upi: boolean; card: boolean };
  handler: (result: RazorpayResult) => void;
  modal: { ondismiss: () => void };
};
type ApiFailure = { error?: { message?: string } };

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => { open: () => void; on: (event: string, handler: (result: { error?: { description?: string } }) => void) => void };
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, cache: "no-store" });
  const payload = await response.json() as T & ApiFailure;
  if (!response.ok) throw new Error(payload.error?.message || "Request could not be completed");
  return payload;
}

function loadRazorpay(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Could not load the hosted payment form"));
    document.body.appendChild(script);
  });
}

export default function Storefront({ products: initialProducts }: { products: CatalogProduct[] }) {
  const [products, setProducts] = useState(initialProducts);
  const [catalogMode, setCatalogMode] = useState<"loading" | "live" | "demo">("loading");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [account, setAccount] = useState<Account | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [accountMode, setAccountMode] = useState<"register" | "login">("register");
  const [accountName, setAccountName] = useState("");
  const [phone, setPhone] = useState("");
  const [accountEmail, setAccountEmail] = useState("");
  const [accountPassword, setAccountPassword] = useState("");
  const [address, setAddress] = useState({ recipient: "", phone: "", street: "", locality: "", landmark: "", pincode: "" });
  const [paymentMethod, setPaymentMethod] = useState<"upi" | "card" | "">("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [pendingPaymentVerification, setPendingPaymentVerification] = useState<PendingPaymentVerification | null>(null);
  const [completedPayment, setCompletedPayment] = useState<CompletedPayment | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/catalog/products?limit=48", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Catalog service is unavailable");
        return response.json() as Promise<{ items: Array<{ sku: string; name: string; category: { name: string }; unit: string; pricePaise: number; mrpPaise: number; tags: string[] }> }>;
      })
      .then((data) => {
        if (!active) return;
        const apiProducts = data.items.map((item) => ({
          sku: item.sku,
          name: item.name,
          category: item.category.name,
          unit: item.unit,
          priceRupees: item.pricePaise / 100,
          mrpRupees: item.mrpPaise / 100,
          emoji: emojiByCategory[item.category.name] || "🛍️",
          tags: item.tags,
        }));
        setProducts(apiProducts);
        setCatalogMode("live");
      })
      .catch(() => {
        if (active) setCatalogMode("demo");
      });

    fetch("/api/me", { cache: "no-store" })
      .then(async (response) => response.ok ? response.json() as Promise<{ user: { name: string | null; phone: string; email: string | null } }> : null)
      .then((data) => {
        if (active && data?.user) {
          const user = {
            name: data.user.name || "",
            phone: data.user.phone,
            email: data.user.email || "",
          };
          setAccount(user);
          setAccountName(user.name);
          setPhone(data.user.phone.replace(/^\+91/, ""));
          setAccountEmail(user.email);
        }
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  const visibleProducts = useMemo(() => {
    const search = query.trim().toLowerCase();
    return products.filter((product) => {
      const inCategory = category === "All" || product.category === category;
      const matchesQuery = !search || `${product.name} ${product.category} ${product.tags.join(" ")}`.toLowerCase().includes(search);
      return inCategory && matchesQuery;
    });
  }, [category, products, query]);

  const totalItems = Object.values(cart).reduce((sum, quantity) => sum + quantity, 0);
  const subtotalPaise = products.reduce(
    (sum, product) => sum + Math.round(product.priceRupees * 100) * (cart[product.sku] || 0),
    0,
  );
  const { deliveryPaise, handlingPaise } = calculateOrderFees(subtotalPaise);
  const totalPaise = subtotalPaise + deliveryPaise + handlingPaise;

  function changeQuantity(sku: string, delta: number) {
    setCart((current) => {
      const quantity = (current[sku] || 0) + delta;
      if (delta > 0 && quantity > MAX_ITEM_QUANTITY) return current;
      if (delta > 0 && !current[sku] && Object.keys(current).length >= MAX_CART_LINES) return current;
      const next = { ...current };
      if (quantity <= 0) delete next[sku];
      else next[sku] = quantity;
      return next;
    });
  }

  function addAssistantProduct(item: {
    sku: string;
    name: string;
    unit: string;
    pricePaise: number;
    mrpPaise: number;
    tags: string[];
    category: { name: string };
  }) {
    if ((cart[item.sku] || 0) >= MAX_ITEM_QUANTITY || (!cart[item.sku] && Object.keys(cart).length >= MAX_CART_LINES)) {
      setMessage("Your cart has reached its item limit.");
      return;
    }
    setMessage("");
    setProducts((current) => current.some((product) => product.sku === item.sku) ? current : [
      ...current,
      {
        sku: item.sku,
        name: item.name,
        category: item.category.name,
        unit: item.unit,
        priceRupees: item.pricePaise / 100,
        mrpRupees: item.mrpPaise / 100,
        emoji: emojiByCategory[item.category.name] || "🛍️",
        tags: item.tags,
      },
    ]);
    changeQuantity(item.sku, 1);
  }

  function beginCheckout() {
    setMessage("");
    setCompletedPayment(null);
    if (!account) {
      setAccountMode("register");
      setAccountOpen(true);
      return;
    }
    setAddress((current) => ({
      ...current,
      recipient: current.recipient || account.name,
      phone: current.phone || account.phone.replace(/^\+91/, ""),
    }));
    setCheckoutOpen(true);
  }

  async function verifyPayment(result: RazorpayResult, orderId: string) {
    setBusy(true);
    setMessage("");
    setPendingPaymentVerification({ result, orderId });
    try {
      const verified = await requestJson<{ status: PaymentStatus; orderId: string }>("/api/payments/razorpay/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(result),
      });
      setCompletedPayment(verified);
      if (verified.status === "CONFIRMED") {
        setCart({});
        setPendingPaymentVerification(null);
      } else if (verified.status === "REFUND_PENDING" || verified.status === "FAILED") {
        setPendingPaymentVerification(null);
      }
      setCheckoutOpen(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Payment verification failed");
    } finally {
      setBusy(false);
    }
  }

  async function authenticate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const registering = accountMode === "register";
      const result = await requestJson<{ user: Account }>(registering ? "/api/auth/register" : "/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(registering
          ? { name: accountName, phone, email: accountEmail, password: accountPassword }
          : { email: accountEmail, password: accountPassword }),
      });
      const nextAccount = result.user;
      setAccount(nextAccount);
      setAddress((current) => ({
        ...current,
        recipient: current.recipient || nextAccount.name,
        phone: current.phone || nextAccount.phone.replace(/^\+91/, ""),
      }));
      setAccountName(nextAccount.name);
      setPhone(nextAccount.phone.replace(/^\+91/, ""));
      setAccountEmail(nextAccount.email);
      setAccountPassword("");
      setAccountOpen(false);
      setCheckoutOpen(true);
      setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not sign in");
    } finally {
      setBusy(false);
    }
  }

  async function submitPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!paymentMethod) {
      setMessage("Choose UPI or card to continue.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const paymentOrder = await requestJson<OrderPayment>("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          address,
          items: Object.entries(cart).map(([sku, quantity]) => ({ sku, quantity })),
        }),
      });
      await loadRazorpay();
      if (!window.Razorpay) throw new Error("Hosted payment form did not initialize");
      const gateway = new window.Razorpay({
        key: paymentOrder.razorpayKeyId,
        amount: paymentOrder.amountPaise,
        currency: paymentOrder.currency,
        name: "QuickKart",
        description: `Order ${paymentOrder.orderId}`,
        order_id: paymentOrder.gatewayOrderId,
        prefill: { name: address.recipient, contact: `+91${address.phone}` },
        method: { upi: paymentMethod === "upi", card: paymentMethod === "card" },
        handler: (result) => { void verifyPayment(result, paymentOrder.orderId); },
        modal: { ondismiss: () => setBusy(false) },
      });
      gateway.on("payment.failed", (result) => {
        setBusy(false);
        setMessage(result.error?.description || "Payment did not complete. Try another method.");
      });
      gateway.open();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not start payment");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    try {
      await requestJson("/api/auth/logout", { method: "POST" });
      setAccount(null);
      setAccountName("");
      setPhone("");
      setAccountEmail("");
      setAccountPassword("");
      setAddress({ recipient: "", phone: "", street: "", locality: "", landmark: "", pincode: "" });
      setCart({});
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not sign out");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="storefront">
      <header className="site-header">
        <Link className="brand" href="/" aria-label="QuickKart home">
          <span className="brand-mark">Q</span> QuickKart
        </Link>
        <div className="delivery-location"><span>⌖</span><div><small>Delivering in 8 minutes</small><strong>HSR Layout, Bengaluru</strong></div></div>
        <label className="search-field">
          <span aria-hidden="true">⌕</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search groceries and wellness" />
        </label>
        <div className="header-actions">
          <button className="account-button" type="button" onClick={account ? signOut : () => { setMessage(""); setAccountMode("login"); setAccountOpen(true); }}>
            {account ? "Sign out" : "Sign in"}
          </button>
          <button className="cart-summary" type="button" onClick={() => document.getElementById("cart")?.scrollIntoView({ behavior: "smooth" })}>
            My Cart <span>{totalItems}</span>
          </button>
        </div>
      </header>

      <section className="hero-banner">
        <p>FRESHNESS, DELIVERED</p>
        <h1>Groceries at your doorstep in 8 minutes</h1>
        <span className="hero-note">Fresh picks, fair prices, quick delivery.</span>
      </section>
      {catalogMode === "demo" && <p className="service-status" role="status">Showing demo catalog. Connect PostgreSQL and Redis for live catalog and account services.</p>}

      <section className="shop-section" aria-labelledby="shop-heading">
        <div className="section-title">
          <div><p className="eyebrow">YOUR EVERYDAY STORE</p><h2 id="shop-heading">Shop the essentials</h2></div>
          <span className="product-count">{visibleProducts.length} products{catalogMode === "live" ? " · live" : ""}</span>
        </div>
        <nav className="category-list" aria-label="Product categories">
          {categories.map((item) => (
            <button className={category === item ? "category-pill active" : "category-pill"} key={item} type="button" onClick={() => setCategory(item)} aria-pressed={category === item}>
              {item}
            </button>
          ))}
        </nav>
        <div className="product-grid">
          {visibleProducts.map((product) => (
            <article className="product-card" key={product.sku}>
              <div className="product-art" aria-hidden="true">{product.emoji}</div>
              <p className="product-category">{product.category}</p>
              <h3>{product.name}</h3>
              <p className="product-unit">{product.unit}</p>
              <div className="product-purchase">
                <div><strong>{formatPaise(Math.round(product.priceRupees * 100))}</strong><del>{formatPaise(Math.round(product.mrpRupees * 100))}</del></div>
                {cart[product.sku] ? (
                  <div className="quantity-picker">
                    <button type="button" aria-label={`Remove one ${product.name}`} onClick={() => changeQuantity(product.sku, -1)}>−</button>
                    <span>{cart[product.sku]}</span>
                    <button type="button" aria-label={`Add one ${product.name}`} disabled={cart[product.sku] >= MAX_ITEM_QUANTITY} onClick={() => changeQuantity(product.sku, 1)}>+</button>
                  </div>
                ) : (
                  <button className="add-button" type="button" disabled={Object.keys(cart).length >= MAX_CART_LINES} onClick={() => changeQuantity(product.sku, 1)}>ADD</button>
                )}
              </div>
            </article>
          ))}
        </div>
        {visibleProducts.length === 0 && <p className="empty-results">No matching products found. Try another search or category.</p>}
      </section>

      <aside className="cart-panel" id="cart" aria-live="polite">
        <div><div><p className="eyebrow">YOUR CART</p><h2>{totalItems ? `${totalItems} item${totalItems === 1 ? "" : "s"} added` : "Ready when you are"}</h2></div><strong>{formatPaise(totalPaise)}</strong></div>
        <p>{totalItems ? `Includes ${formatPaise(deliveryPaise)} delivery and ${formatPaise(handlingPaise)} handling. ${account ? "Delivery address and hosted payment are next." : "Create or sign in to your account to continue."}` : "Add a few fresh picks to start your order."}</p>
        <button className="checkout-button" type="button" disabled={!totalItems || busy || Boolean(pendingPaymentVerification) || completedPayment?.status === "PAYMENT_AUTHORIZED" || completedPayment?.status === "REFUND_PENDING"} onClick={beginCheckout}>
          {pendingPaymentVerification || completedPayment?.status === "PAYMENT_AUTHORIZED" || completedPayment?.status === "REFUND_PENDING"
            ? "Resolve payment status first"
            : totalItems ? `Continue · ${formatPaise(totalPaise)}` : "Add products to continue"}
        </button>
      </aside>
      {message && !accountOpen && !checkoutOpen && <p className="global-message" role="alert">{message}</p>}
      {(completedPayment || pendingPaymentVerification) && (
        <section className="order-success" role="status">
          <strong>{pendingPaymentVerification ? "Payment verification pending" : completedPayment?.status === "CONFIRMED" ? "Order confirmed" : "Payment needs attention"}</strong>
          <p>
            {pendingPaymentVerification
              ? `Order ${pendingPaymentVerification.orderId} · check payment status`
              : `Order ${completedPayment?.orderId} · ${completedPayment?.status.replaceAll("_", " ").toLowerCase()}`}
          </p>
          <small>
            {pendingPaymentVerification
              ? "Do not start another payment. Retry verification to check the latest payment status."
              : completedPayment?.status === "CONFIRMED"
                ? "Payment was captured and the order is confirmed."
                : completedPayment?.status === "PAYMENT_AUTHORIZED"
                  ? "Payment is authorized but not yet captured. Do not retry; check the status again shortly."
                  : completedPayment?.status === "REFUND_PENDING"
                    ? "Payment was captured but the order was not confirmed. A refund is pending; do not retry payment."
                    : "Payment failed and the order was cancelled. Your cart is unchanged, so you can try again."}
          </small>
          {pendingPaymentVerification ? (
            <button type="button" disabled={busy} onClick={() => void verifyPayment(pendingPaymentVerification.result, pendingPaymentVerification.orderId)}>
              {busy ? "Checking…" : "Check payment status"}
            </button>
          ) : (
            <button type="button" onClick={() => setCompletedPayment(null)}>{completedPayment?.status === "CONFIRMED" ? "Dismiss" : "I understand"}</button>
          )}
        </section>
      )}

      {(accountOpen || checkoutOpen) && <div className="modal-backdrop" onClick={() => { setAccountOpen(false); setCheckoutOpen(false); setAccountPassword(""); setMessage(""); }} />}
      {accountOpen && (
        <section className="flow-modal" role="dialog" aria-modal="true" aria-labelledby="account-heading">
          <button className="flow-close" type="button" aria-label="Close sign in" onClick={() => { setAccountOpen(false); setAccountPassword(""); setMessage(""); }}>×</button>
          <p className="eyebrow">QUICKKART ACCOUNT</p>
          <h2 id="account-heading">{accountMode === "register" ? "Create your account" : "Sign in to QuickKart"}</h2>
          <p>Sign in or create an account to continue to checkout.</p>
          <div className="account-tabs" role="group" aria-label="Account options">
            <button type="button" className={accountMode === "login" ? "active" : ""} aria-pressed={accountMode === "login"} onClick={() => { setAccountMode("login"); setMessage(""); }}>Sign in</button>
            <button type="button" className={accountMode === "register" ? "active" : ""} aria-pressed={accountMode === "register"} onClick={() => { setAccountMode("register"); setMessage(""); }}>Create account</button>
          </div>
          <form className="flow-form" onSubmit={authenticate}>
            {accountMode === "register" && <>
              <label className="field-wide">Full name<input value={accountName} onChange={(event) => setAccountName(event.target.value)} minLength={2} maxLength={120} required autoComplete="name" /></label>
              <label className="field-wide">Mobile number<input value={phone} onChange={(event) => setPhone(event.target.value)} type="tel" inputMode="numeric" pattern="[0-9]{10}" maxLength={10} required autoComplete="tel-national" placeholder="10-digit number" /></label>
            </>}
            <label className="field-wide">Email<input value={accountEmail} onChange={(event) => setAccountEmail(event.target.value)} type="email" maxLength={254} required autoComplete="email" /></label>
            <label className="field-wide">Password<input value={accountPassword} onChange={(event) => setAccountPassword(event.target.value)} type="password" minLength={8} maxLength={128} required autoComplete={accountMode === "register" ? "new-password" : "current-password"} /></label>
            {message && <p className="form-message field-wide" role="alert">{message}</p>}
            <button className="checkout-button" disabled={busy}>{busy ? "Please wait…" : accountMode === "register" ? "Create account and continue" : "Sign in and continue"}</button>
          </form>
          <small className="demo-caption">Use a password with at least 8 characters. Your password is stored as a salted hash.</small>
        </section>
      )}
      {checkoutOpen && (
        <section className="flow-modal checkout-flow" role="dialog" aria-modal="true" aria-labelledby="checkout-heading">
          <button className="flow-close" type="button" aria-label="Close checkout" onClick={() => { setCheckoutOpen(false); setMessage(""); }}>×</button>
          <p className="eyebrow">DELIVERY & PAYMENT</p>
          <h2 id="checkout-heading">Where should we deliver?</h2>
          <p>Payment is processed by Razorpay hosted checkout. QuickKart never receives your card details.</p>
          <form className="flow-form" onSubmit={submitPayment}>
            <label>Full name<input value={address.recipient} onChange={(event) => setAddress({ ...address, recipient: event.target.value })} minLength={2} maxLength={120} required /></label>
            <label>Mobile number<input value={address.phone} onChange={(event) => setAddress({ ...address, phone: event.target.value })} type="tel" inputMode="numeric" pattern="[0-9]{10}" maxLength={10} required /></label>
            <label className="field-wide">House, flat and street<input value={address.street} onChange={(event) => setAddress({ ...address, street: event.target.value })} minLength={4} maxLength={240} required autoComplete="street-address" /></label>
            <label>Area / locality<input value={address.locality} onChange={(event) => setAddress({ ...address, locality: event.target.value })} minLength={2} maxLength={120} required /></label>
            <label>Pincode<input value={address.pincode} onChange={(event) => setAddress({ ...address, pincode: event.target.value })} inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required autoComplete="postal-code" /></label>
            <label className="field-wide">Landmark (optional)<input value={address.landmark} onChange={(event) => setAddress({ ...address, landmark: event.target.value })} maxLength={160} /></label>
            <fieldset className="payment-choice">
              <legend>Choose payment method</legend>
              <label><input type="radio" name="payment-method" checked={paymentMethod === "upi"} onChange={() => setPaymentMethod("upi")} required /> UPI</label>
              <label><input type="radio" name="payment-method" checked={paymentMethod === "card"} onChange={() => setPaymentMethod("card")} required /> Credit / debit card</label>
            </fieldset>
            <div className="payment-breakdown">
              <p><span>Items</span><strong>{formatPaise(subtotalPaise)}</strong></p>
              <p><span>Delivery</span><strong>{deliveryPaise ? formatPaise(deliveryPaise) : "Free"}</strong></p>
              <p><span>Handling</span><strong>{formatPaise(handlingPaise)}</strong></p>
              <p className="payment-total"><span>Order total</span><strong>{formatPaise(totalPaise)}</strong></p>
            </div>
            {message && <p className="form-message field-wide" role="alert">{message}</p>}
            <button className="checkout-button field-wide" disabled={busy || Boolean(pendingPaymentVerification)}>{busy ? "Connecting to payment…" : `Pay ${formatPaise(totalPaise)} securely`}</button>
          </form>
          <small className="demo-caption">Requires Razorpay test/live credentials and configured webhook. The app does not simulate or claim a successful charge.</small>
        </section>
      )}
      <CatalogAssistant onAdd={addAssistantProduct} />
      <footer className="site-footer">QuickKart · Razorpay hosted checkout · Payment verification is server-side</footer>
    </main>
  );
}
