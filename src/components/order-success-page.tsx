"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import Link from "next/link";
import { ArrowRight, Check, Upload } from "lucide-react";
import { formatPaisa } from "@/lib/format-price";

type Order = {
  id: string;
  order_number: string;
  status: string;
  payment_method: string;
  customer_name: string;
  shipping_address: Record<string, string>;
  subtotal_paisa: number;
  discount_paisa: number;
  shipping_paisa: number;
  total_paisa: number;
  created_at: string;
  order_items: Array<{
    product_name: string;
    sku: string;
    size: string;
    colour: string;
    unit_price_paisa: number;
    quantity: number;
    line_total_paisa: number;
  }>;
  payments: Array<{ status: string; provider: string; amount_paisa: number }>;
};

export function OrderSuccessPage({ orderId }: { orderId: string }) {
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");
  const [receiptMessage, setReceiptMessage] = useState("");
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`/api/orders/${encodeURIComponent(orderId)}`, { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Order details could not be loaded.");
        if (active) setOrder(result.order);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Order details could not be loaded.");
      });
    return () => {
      active = false;
    };
  }, [orderId]);

  const uploadReceipt = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setUploading(true);
    setReceiptMessage("");
    try {
      const body = new FormData();
      body.append("receipt", file);
      const response = await fetch(`/api/orders/${encodeURIComponent(orderId)}/bank-transfer-receipt`, {
        method: "POST",
        body,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Receipt could not be submitted.");
      setReceiptMessage("Receipt submitted. The store will verify your transfer.");
    } catch (cause) {
      setReceiptMessage(cause instanceof Error ? cause.message : "Receipt could not be submitted.");
    } finally {
      setUploading(false);
    }
  };

  if (error) return <main className="order-success-page"><p className="admin-alert admin-alert--error" role="alert">{error}</p><Link className="text-link" href="/account/orders">View my orders <ArrowRight size={14} /></Link></main>;
  if (!order) return <main className="order-success-page"><p className="catalog-inline-state" role="status">Loading your order…</p></main>;
  const payment = order.payments[0];
  const address = order.shipping_address;

  return (
    <main className="order-success-page">
      <header className="order-success-heading">
        <span className="order-success-icon"><Check size={23} /></span>
        <span className="eyebrow">ORDER RECEIVED</span>
        <h1>Thank you, {order.customer_name}.</h1>
        <p>Your order <strong>{order.order_number}</strong> has been placed.</p>
      </header>
      <div className="order-success-grid">
        <section className="checkout-card">
          <span className="eyebrow">ORDER SUMMARY</span>
          <h2>Pieces selected</h2>
          {order.order_items.map((item) => (
            <div className="checkout-summary-item" key={`${item.sku}-${item.size}`}>
              <span>{item.product_name} · {item.size}{item.colour ? ` · ${item.colour}` : ""} × {item.quantity}</span>
              <strong>{formatPaisa(item.line_total_paisa)}</strong>
            </div>
          ))}
          <div className="checkout-total-row"><span>Subtotal</span><strong>{formatPaisa(order.subtotal_paisa)}</strong></div>
          <div className="checkout-total-row"><span>Discount</span><strong>{formatPaisa(order.discount_paisa)}</strong></div>
          <div className="checkout-total-row"><span>Delivery</span><strong>{formatPaisa(order.shipping_paisa)}</strong></div>
          <div className="checkout-total-row checkout-total-row--grand"><span>Order total</span><strong>{formatPaisa(order.total_paisa)}</strong></div>
        </section>
        <aside className="checkout-card order-success-details">
          <span className="eyebrow">FULFILMENT</span>
          <h2>Delivery & payment</h2>
          <p><strong>Address</strong><br />{address.address_line}, {address.area}, {address.city}, {address.province}{address.postal_code ? ` ${address.postal_code}` : ""}</p>
          <p><strong>Order status</strong><br /><span className="order-status">{order.status.replaceAll("_", " ")}</span></p>
          <p><strong>Payment method</strong><br />{order.payment_method === "manual_bank_transfer" ? "Manual transfer" : "Cash on delivery"}</p>
          <p><strong>Payment status</strong><br />{payment?.status.replaceAll("_", " ") ?? "pending"}</p>
          {order.payment_method === "manual_bank_transfer" && (
            <div className="checkout-bank-details">
              <strong>Transfer destinations</strong>
              <span>Meezan Bank · 3202 01165740464</span>
              <span>JazzCash · 03245388323</span>
              <small>Include order {order.order_number} as the payment reference.</small>
              <label className="admin-upload-button">
                <Upload size={14} /> {uploading ? "Uploading…" : "Submit transfer receipt"}
                <input accept="image/jpeg,image/png,image/webp,application/pdf" disabled={uploading} onChange={uploadReceipt} type="file" />
              </label>
              {receiptMessage && <span role="status">{receiptMessage}</span>}
            </div>
          )}
        </aside>
      </div>
      <div className="order-success-actions">
        <Link className="button button--dark" href={`/account/orders/${order.id}`}>Track this order <ArrowRight size={15} /></Link>
        <Link className="text-link" href="/shop">Continue shopping</Link>
      </div>
    </main>
  );
}
