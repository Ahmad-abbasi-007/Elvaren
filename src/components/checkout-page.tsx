"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useStorefront } from "@/components/storefront-provider";
import { formatPrice } from "@/lib/format-price";

type CheckoutProfile = { full_name: string; email: string; phone: string };
type PaymentMethod = "cod" | "manual_bank_transfer" | "jazzcash" | "easypaisa" | "card";

const provinces = [
  "Punjab",
  "Sindh",
  "Khyber Pakhtunkhwa",
  "Balochistan",
  "Islamabad Capital Territory",
  "Gilgit-Baltistan",
  "Azad Jammu and Kashmir",
];

export function CheckoutPage() {
  const router = useRouter();
  const { backendCart, setPanel, refreshBackendCart, shippingSettings, shippingSettingsError } = useStorefront();
  const idempotencyAttempt = useRef<{ fingerprint: string; key: string } | null>(null);
  const [profile, setProfile] = useState<CheckoutProfile | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cod");
  const [couponCode, setCouponCode] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [province, setProvince] = useState("");
  const [city, setCity] = useState("");
  const [area, setArea] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/account/profile", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (response.status === 401) return;
        if (!response.ok) throw new Error(result.error ?? "Your account could not be loaded.");
        if (!active) return;
        setProfile(result.profile);
        setName(result.profile.full_name ?? "");
        setEmail(result.profile.email ?? "");
        setPhone(result.profile.phone ?? "");
        setSignedIn(true);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Your account could not be loaded.");
      });
    return () => {
      active = false;
    };
  }, []);

  const subtotalPaisa = useMemo(
    () => backendCart.reduce((total, item) => total + item.unit_price_paisa * item.quantity, 0),
    [backendCart],
  );
  const subtotal = subtotalPaisa / 100;
  const shippingPaisa = !backendCart.length
    ? 0
    : !shippingSettings
      ? null
      : shippingSettings.free_shipping_threshold_paisa !== null &&
          subtotalPaisa >= shippingSettings.free_shipping_threshold_paisa
        ? 0
        : shippingSettings.shipping_fee_paisa;
  const shipping = shippingPaisa === null ? null : shippingPaisa / 100;
  const estimate = shipping === null ? null : subtotal + shipping;

  const placeOrder = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!signedIn) {
      setPanel("account");
      setError("Sign in or create an account before placing your order.");
      return;
    }
    if (!backendCart.length) {
      setError("Your live bag is empty. Add a published product before checkout.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const payload = {
        customer: { name, email, phone },
        shippingAddress: {
          province,
          city,
          area,
          address_line: addressLine,
          postal_code: postalCode || undefined,
        },
        paymentMethod,
        couponCode: couponCode.trim() || undefined,
      };
      const fingerprint = JSON.stringify({
        payload,
        cart: backendCart.map((item) => [item.variant_id, item.quantity, item.unit_price_paisa]),
      });
      if (idempotencyAttempt.current?.fingerprint !== fingerprint) {
        idempotencyAttempt.current = { fingerprint, key: crypto.randomUUID() };
      }
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyAttempt.current.key,
        },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Your order could not be placed.");
      if (typeof result.order?.id !== "string") throw new Error("Order confirmation could not be loaded.");
      idempotencyAttempt.current = null;
      await refreshBackendCart().catch((cause: unknown) => {
        console.error("Could not refresh the cart after a completed order.", cause);
      });
      router.push(`/order-success/${result.order.id}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Your order could not be placed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="checkout-page">
      <header className="checkout-heading">
        <span className="eyebrow">THE FINAL FITTING</span>
        <h1>Checkout</h1>
        <p>Delivery details and payment are confirmed securely with your order.</p>
      </header>
      {!signedIn && (
        <aside className="checkout-signin-note">
          <p>Sign in is required to submit an order and view order history.</p>
          <button className="button button--dark" onClick={() => setPanel("account")} type="button">Sign in <ArrowRight size={14} /></button>
        </aside>
      )}
      {error && <p className="admin-alert admin-alert--error" role="alert">{error}</p>}
      <form className="checkout-layout" onSubmit={placeOrder}>
        <div className="checkout-fields">
          <section className="checkout-card">
            <span className="eyebrow">01 · CONTACT</span>
            <h2>Your details</h2>
            <label>Full name<input autoComplete="name" minLength={2} onChange={(event) => setName(event.target.value)} required value={name} /></label>
            <div className="checkout-field-row">
              <label>Email<input autoComplete="email" onChange={(event) => setEmail(event.target.value)} required type="email" value={email} /></label>
              <label>Pakistani mobile<input autoComplete="tel" onChange={(event) => setPhone(event.target.value)} placeholder="03XXXXXXXXX" required type="tel" value={phone} /></label>
            </div>
          </section>
          <section className="checkout-card">
            <span className="eyebrow">02 · DELIVERY</span>
            <h2>Where should we deliver?</h2>
            <label>Province
              <select onChange={(event) => setProvince(event.target.value)} required value={province}>
                <option value="">Select province / region</option>
                {provinces.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            <div className="checkout-field-row">
              <label>City<input autoComplete="address-level2" minLength={2} onChange={(event) => setCity(event.target.value)} required value={city} /></label>
              <label>Area / neighbourhood<input autoComplete="address-level3" minLength={2} onChange={(event) => setArea(event.target.value)} required value={area} /></label>
            </div>
            <label>Complete address<textarea autoComplete="street-address" minLength={5} onChange={(event) => setAddressLine(event.target.value)} required rows={3} value={addressLine} /></label>
            <label>Postal code <span>(optional)</span><input autoComplete="postal-code" onChange={(event) => setPostalCode(event.target.value)} value={postalCode} /></label>
          </section>
          <section className="checkout-card">
            <span className="eyebrow">03 · PAYMENT</span>
            <h2>Choose how to pay</h2>
            <label className="checkout-payment-choice">
              <input checked={paymentMethod === "cod"} name="payment" onChange={() => setPaymentMethod("cod")} type="radio" value="cod" />
              <span><strong>Cash on delivery</strong><small>Pay when your order arrives.</small></span>
            </label>
            <label className="checkout-payment-choice">
              <input checked={paymentMethod === "manual_bank_transfer"} name="payment" onChange={() => setPaymentMethod("manual_bank_transfer")} type="radio" value="manual_bank_transfer" />
              <span><strong>Manual bank / JazzCash transfer</strong><small>Transfer to Meezan Bank or JazzCash wallet; submit a receipt after the order.</small></span>
            </label>
            {paymentMethod === "manual_bank_transfer" && (
              <div className="checkout-bank-details">
                <strong>Bank / wallet transfer details</strong>
                <span>Meezan Bank · 3202 01165740464</span>
                <span>JazzCash · 03245388323</span>
                <small>Transfer using the order number as reference. Receipt upload will be available after order confirmation.</small>
              </div>
            )}
            <div className="checkout-unavailable-methods">
              <strong>Automated gateways not available yet</strong>
              <span>Automated JazzCash, Easypaisa and card checkout require verified merchant setup. Manual JazzCash wallet transfer is available above.</span>
            </div>
          </section>
        </div>
        <aside className="checkout-summary">
          <span className="eyebrow">YOUR ORDER</span>
          <h2>Order summary</h2>
          {backendCart.length ? backendCart.map((item) => (
            <div className="checkout-summary-item" key={item.variant_id}>
              <span>{item.product_name} · {item.size}{item.colour ? ` · ${item.colour}` : ""} × {item.quantity}</span>
              <strong>{formatPrice(item.unit_price_paisa * item.quantity / 100)}</strong>
            </div>
          )) : <p className="admin-empty">Your live bag is empty.</p>}
          <label className="checkout-coupon">Coupon code
            <input maxLength={64} onChange={(event) => setCouponCode(event.target.value)} value={couponCode} />
          </label>
          <div className="checkout-total-row"><span>Subtotal estimate</span><strong>{formatPrice(subtotal)}</strong></div>
          <div className="checkout-total-row"><span>Shipping estimate</span><strong>{shipping === null ? "Unavailable" : shipping ? formatPrice(shipping) : "Complimentary"}</strong></div>
          <div className="checkout-total-row checkout-total-row--grand"><span>Estimated total</span><strong>{estimate === null ? "Unavailable" : formatPrice(estimate)}</strong></div>
          {shippingSettingsError && <p className="checkout-recalculation" role="status">Shipping could not be estimated just now; the server will confirm the exact charge before placing the order.</p>}
          <p className="checkout-recalculation">Final prices, stock, coupon and shipping are recalculated by the server before the order is created.</p>
          <button className="button button--dark button--full" disabled={submitting || !backendCart.length} type="submit">
            {submitting ? "Placing order…" : "Place order"} <ArrowRight size={15} />
          </button>
          <p className="checkout-secure-note"><ShieldCheck size={14} /> Your payment details are never stored on this website.</p>
        </aside>
      </form>
      {profile && <span className="visually-hidden">Signed in as {profile.email}</span>}
    </main>
  );
}
