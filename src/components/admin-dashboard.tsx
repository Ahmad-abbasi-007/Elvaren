"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Boxes, ClipboardList, LayoutDashboard, LogOut, RefreshCw, Settings2, Users, type LucideIcon } from "lucide-react";
import { formatPaisa } from "@/lib/format-price";

type AdminSection = "overview" | "orders" | "products" | "customers" | "settings";
type OrderStatus = "pending" | "confirmed" | "processing" | "shipped" | "delivered" | "cancelled" | "returned";
type Report = {
  total_customers: number;
  total_orders: number;
  paid_revenue_paisa: number;
  pending_payments: number;
  orders_by_status: Record<string, number>;
};
type InventorySummary = { quantity_on_hand: number; reserved_quantity: number };
type ProductVariant = {
  id: string;
  sku: string;
  size: string;
  colour: string;
  price_paisa: number | null;
  is_active: boolean;
  inventory: InventorySummary | InventorySummary[] | null;
};
type AdminProduct = {
  id: string;
  category_id: string | null;
  name: string;
  slug: string;
  description: string;
  status: "draft" | "active" | "archived";
  price_paisa: number;
  product_variants: ProductVariant[];
};
type AdminOrder = {
  id: string;
  order_number: string;
  status: OrderStatus;
  payment_method: string;
  customer_name: string;
  customer_email: string;
  total_paisa: number;
  created_at: string;
};
type AdminCustomer = {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  created_at: string;
};
type Category = { id: string; name: string; audience: string };
type ShippingSettings = {
  shipping_fee_paisa: number;
  free_shipping_threshold_paisa: number | null;
};
type ApiFailure = { error?: string };
type ProductDraft = { name: string; slug: string; description: string; price: string; categoryId: string };
type VariantDraft = { sku: string; size: string; colour: string; price: string };

const orderStatuses: OrderStatus[] = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "returned",
];
const sections: { id: AdminSection; label: string; icon: LucideIcon }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "orders", label: "Orders", icon: ClipboardList },
  { id: "products", label: "Products & stock", icon: Boxes },
  { id: "customers", label: "Customers", icon: Users },
  { id: "settings", label: "Shipping settings", icon: Settings2 },
];
const emptyProductDraft: ProductDraft = {
  name: "",
  slug: "",
  description: "",
  price: "",
  categoryId: "",
};

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    cache: "no-store",
    ...init,
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  let result: ApiFailure & T;
  try {
    result = await response.json() as ApiFailure & T;
  } catch {
    throw new Error("The server returned an unreadable response. Please try again.");
  }
  if (!response.ok) throw new Error(result.error ?? "The request could not be completed.");
  return result;
}

function toPaisa(value: string) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0 || !Number.isSafeInteger(Math.round(amount * 100))) {
    throw new Error("Enter a valid non-negative PKR amount.");
  }
  return Math.round(amount * 100);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-PK", { dateStyle: "medium" }).format(new Date(value));
}

function getInventory(variant: ProductVariant) {
  return Array.isArray(variant.inventory) ? variant.inventory[0] ?? null : variant.inventory;
}

function titleCase(value: string) {
  return value.replaceAll("_", " ");
}

export function AdminDashboard({ email }: { email: string }) {
  const router = useRouter();
  const [section, setSection] = useState<AdminSection>("overview");
  const [report, setReport] = useState<Report | null>(null);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [shipping, setShipping] = useState<ShippingSettings | null>(null);
  const [shippingFee, setShippingFee] = useState("");
  const [freeShippingThreshold, setFreeShippingThreshold] = useState("");
  const [productDraft, setProductDraft] = useState<ProductDraft>(emptyProductDraft);
  const [variantDrafts, setVariantDrafts] = useState<Record<string, VariantDraft>>({});
  const [stockInputs, setStockInputs] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");

  const loadDashboard = useCallback(async () => {
    try {
      const [reportResult, productResult, orderResult, customerResult, categoryResult, shippingResult] =
        await Promise.all([
          requestJson<{ report: Report }>("/api/admin/reports"),
          requestJson<{ products: AdminProduct[] }>("/api/admin/products?limit=100"),
          requestJson<{ orders: AdminOrder[] }>("/api/admin/orders?limit=50"),
          requestJson<{ customers: AdminCustomer[] }>("/api/admin/customers?limit=50"),
          requestJson<{ categories: Category[] }>("/api/categories"),
          requestJson<{ shipping: ShippingSettings }>("/api/admin/settings/shipping"),
        ]);
      setErrorMessage("");
      setReport(reportResult.report);
      setProducts(productResult.products);
      setOrders(orderResult.orders);
      setCustomers(customerResult.customers);
      setCategories(categoryResult.categories);
      setShipping(shippingResult.shipping);
      setShippingFee((shippingResult.shipping.shipping_fee_paisa / 100).toFixed(2));
      setFreeShippingThreshold(
        shippingResult.shipping.free_shipping_threshold_paisa === null
          ? ""
          : (shippingResult.shipping.free_shipping_threshold_paisa / 100).toFixed(2),
      );
      setStockInputs((current) => {
        const next = { ...current };
        for (const product of productResult.products) {
          for (const variant of product.product_variants ?? []) {
            if (next[variant.id] === undefined) {
              next[variant.id] = String(getInventory(variant)?.quantity_on_hand ?? 0);
            }
          }
        }
        return next;
      });
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "The admin data could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadDashboard();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadDashboard]);

  const withAction = async (actionId: string, action: () => Promise<void>) => {
    setBusyAction(actionId);
    setErrorMessage("");
    setNotice("");
    try {
      await action();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "The change could not be saved.");
    } finally {
      setBusyAction("");
    }
  };

  const changeOrderStatus = (order: AdminOrder, status: OrderStatus) => {
    if (status === order.status) return;
    if (
      (status === "cancelled" || status === "returned") &&
      !window.confirm(`Change order ${order.order_number} to ${status}?`)
    ) return;
    void withAction(order.id, async () => {
      await requestJson(`/api/admin/orders/${order.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setNotice(`Order ${order.order_number} updated.`);
      await loadDashboard();
    });
  };

  const changeProductStatus = (product: AdminProduct, status: AdminProduct["status"]) => {
    if (status === "active" && product.product_variants.length === 0) {
      setErrorMessage("Add at least one size/colour variant before activating this product.");
      return;
    }
    void withAction(product.id, async () => {
      await requestJson(`/api/admin/products/${product.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setNotice(`${product.name} updated.`);
      await loadDashboard();
    });
  };

  const createProduct = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void withAction("create-product", async () => {
      await requestJson("/api/admin/products", {
        method: "POST",
        body: JSON.stringify({
          name: productDraft.name.trim(),
          slug: productDraft.slug.trim(),
          description: productDraft.description.trim(),
          category_id: productDraft.categoryId || null,
          status: "draft",
          price_paisa: toPaisa(productDraft.price),
        }),
      });
      setProductDraft(emptyProductDraft);
      setNotice("Product saved as a draft. Add a variant and stock before publishing.");
      await loadDashboard();
    });
  };

  const createVariant = (event: FormEvent<HTMLFormElement>, product: AdminProduct) => {
    event.preventDefault();
    const draft = variantDrafts[product.id] ?? { sku: "", size: "", colour: "", price: "" };
    void withAction(`variant-${product.id}`, async () => {
      await requestJson(`/api/admin/products/${product.id}/variants`, {
        method: "POST",
        body: JSON.stringify({
          sku: draft.sku.trim(),
          size: draft.size.trim(),
          colour: draft.colour.trim(),
          price_paisa: draft.price.trim() ? toPaisa(draft.price) : null,
          is_active: true,
        }),
      });
      setVariantDrafts((current) => ({
        ...current,
        [product.id]: { sku: "", size: "", colour: "", price: "" },
      }));
      setNotice(`Variant added to ${product.name}. Set its stock below.`);
      await loadDashboard();
    });
  };

  const updateStock = (variant: ProductVariant) => {
    const quantity = Number(stockInputs[variant.id]);
    if (!Number.isInteger(quantity) || quantity < 0) {
      setErrorMessage("Stock quantity must be a whole number greater than or equal to zero.");
      return;
    }
    void withAction(`stock-${variant.id}`, async () => {
      await requestJson(`/api/admin/inventory/${variant.id}`, {
        method: "PATCH",
        body: JSON.stringify({ quantity_on_hand: quantity, note: "Updated from admin dashboard" }),
      });
      setNotice(`Stock updated for ${variant.sku}.`);
      await loadDashboard();
    });
  };

  const saveShipping = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void withAction("shipping", async () => {
      const updated = await requestJson<{ shipping: ShippingSettings }>("/api/admin/settings/shipping", {
        method: "PATCH",
        body: JSON.stringify({
          shipping_fee_paisa: toPaisa(shippingFee),
          free_shipping_threshold_paisa: freeShippingThreshold.trim()
            ? toPaisa(freeShippingThreshold)
            : null,
        }),
      });
      setShipping(updated.shipping);
      setNotice("Backend shipping settings saved.");
      await loadDashboard();
    });
  };

  const signOut = async () => {
    await withAction("sign-out", async () => {
      await requestJson("/api/auth/logout", { method: "POST" });
      router.replace("/");
      router.refresh();
    });
  };

  const updateProductDraft = (field: keyof ProductDraft, value: string) => {
    setProductDraft((current) => ({ ...current, [field]: value }));
  };

  const updateVariantDraft = (productId: string, field: keyof VariantDraft, value: string) => {
    setVariantDrafts((current) => ({
      ...current,
      [productId]: {
        ...(current[productId] ?? { sku: "", size: "", colour: "", price: "" }),
        [field]: value,
      },
    }));
  };

  const currentSection = sections.find((item) => item.id === section);

  return (
    <main className="admin-shell">
      <header className="admin-header">
        <div>
          <Link className="admin-brand" href="/" aria-label="ELVAREN home">ELVAREN</Link>
          <span className="admin-header__eyebrow">PRIVATE STORE ADMIN</span>
          <h1>{currentSection?.label ?? "Overview"}</h1>
          <p>Signed in as {email}</p>
        </div>
        <div className="admin-header__actions">
          <Link className="admin-outline-button" href="/">View storefront <ArrowRight size={14} /></Link>
          <button className="admin-outline-button" disabled={busyAction === "sign-out"} onClick={signOut} type="button">
            <LogOut size={14} /> Sign out
          </button>
        </div>
      </header>

      <nav aria-label="Admin sections" className="admin-nav">
        {sections.map(({ id, label, icon: Icon }) => (
          <button
            aria-current={section === id ? "page" : undefined}
            className={section === id ? "is-active" : ""}
            key={id}
            onClick={() => setSection(id)}
            type="button"
          >
            <Icon aria-hidden="true" size={16} />
            {label}
          </button>
        ))}
      </nav>

      {errorMessage && <p className="admin-alert admin-alert--error" role="alert">{errorMessage}</p>}
      {notice && <p className="admin-alert admin-alert--success" role="status">{notice}</p>}

      <div className="admin-toolbar">
        <p>Manage your Supabase store data. Changes are checked again by the server on every request.</p>
        <button
          className="admin-refresh"
          disabled={loading}
          onClick={() => {
            setLoading(true);
            void loadDashboard();
          }}
          type="button"
        >
          <RefreshCw aria-hidden="true" size={14} /> {loading ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      <aside className="admin-preview-note">
        The public storefront still uses its mock catalogue and local cart. Supabase products and checkout are not connected to it yet.
      </aside>

      {loading ? (
        <div className="admin-loading" role="status">Loading store data…</div>
      ) : (
        <>
          {section === "overview" && (
            <section aria-label="Store overview" className="admin-content">
              <div className="admin-stat-grid">
                <article className="admin-stat">
                  <span>Total orders</span><strong>{report?.total_orders ?? 0}</strong>
                </article>
                <article className="admin-stat">
                  <span>Customers</span><strong>{report?.total_customers ?? 0}</strong>
                </article>
                <article className="admin-stat">
                  <span>Paid revenue</span><strong>{formatPaisa(report?.paid_revenue_paisa ?? 0)}</strong>
                </article>
                <article className="admin-stat">
                  <span>Payments to review</span><strong>{report?.pending_payments ?? 0}</strong>
                </article>
              </div>
              <div className="admin-panel">
                <div className="admin-panel__heading">
                  <div><span className="eyebrow">LATEST ACTIVITY</span><h2>Recent orders</h2></div>
                  <button className="text-button" onClick={() => setSection("orders")} type="button">View all orders</button>
                </div>
                <OrderTable orders={orders.slice(0, 6)} onStatusChange={changeOrderStatus} busyAction={busyAction} />
                {!orders.length && <p className="admin-empty">No orders have been placed yet.</p>}
              </div>
            </section>
          )}

          {section === "orders" && (
            <section aria-label="Orders" className="admin-content admin-panel">
              <div className="admin-panel__heading">
                <div><span className="eyebrow">FULFILMENT</span><h2>Orders</h2></div>
                <span className="admin-count">{orders.length} recent</span>
              </div>
              <OrderTable orders={orders} onStatusChange={changeOrderStatus} busyAction={busyAction} />
              {!orders.length && <p className="admin-empty">Orders will appear here after the Supabase checkout is connected.</p>}
            </section>
          )}

          {section === "products" && (
            <section aria-label="Products and stock" className="admin-content">
              <div className="admin-panel">
                <div className="admin-panel__heading">
                  <div><span className="eyebrow">CATALOGUE</span><h2>Add a product</h2></div>
                  <span className="admin-count">{products.length} products</span>
                </div>
                <form className="admin-form-grid" onSubmit={createProduct}>
                  <label>
                    Product name
                    <input maxLength={180} onChange={(event) => updateProductDraft("name", event.target.value)} required value={productDraft.name} />
                  </label>
                  <label>
                    URL slug
                    <input maxLength={180} onChange={(event) => updateProductDraft("slug", event.target.value)} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" placeholder="e.g. ivory-formal-suit" required value={productDraft.slug} />
                  </label>
                  <label>
                    Price (Rs.)
                    <input min="0" onChange={(event) => updateProductDraft("price", event.target.value)} required step="0.01" type="number" value={productDraft.price} />
                  </label>
                  <label>
                    Category
                    <select onChange={(event) => updateProductDraft("categoryId", event.target.value)} value={productDraft.categoryId}>
                      <option value="">Choose later</option>
                      {categories.map((category) => <option key={category.id} value={category.id}>{category.name} · {category.audience}</option>)}
                    </select>
                  </label>
                  <label className="admin-form-grid__wide">
                    Description
                    <textarea maxLength={10000} onChange={(event) => updateProductDraft("description", event.target.value)} rows={3} value={productDraft.description} />
                  </label>
                  <div className="admin-form-grid__wide">
                    <button className="admin-primary-button" disabled={busyAction === "create-product"} type="submit">
                      {busyAction === "create-product" ? "Saving…" : "Save as draft"}
                    </button>
                  </div>
                </form>
              </div>

              <div className="admin-product-list">
                {products.map((product) => (
                  <article className="admin-panel admin-product-card" key={product.id}>
                    <div className="admin-panel__heading">
                      <div>
                        <span className="eyebrow">{product.slug}</span>
                        <h2>{product.name}</h2>
                        <span className="admin-muted">{formatPaisa(product.price_paisa)} · {product.product_variants.length} variants</span>
                      </div>
                      <label className="admin-status-control">
                        <span>Status</span>
                        <select
                          disabled={busyAction === product.id}
                          onChange={(event) => changeProductStatus(product, event.target.value as AdminProduct["status"])}
                          value={product.status}
                        >
                          <option value="draft">Draft</option>
                          <option disabled={product.product_variants.length === 0} value="active">Active</option>
                          <option value="archived">Archived</option>
                        </select>
                      </label>
                    </div>
                    {product.product_variants.length > 0 ? (
                      <div className="admin-variant-list">
                        {product.product_variants.map((variant) => {
                          const inventory = getInventory(variant);
                          return (
                            <div className="admin-variant-row" key={variant.id}>
                              <div>
                                <strong>{variant.sku}</strong>
                                <span>{variant.size}{variant.colour ? ` · ${variant.colour}` : ""}</span>
                                <small>{inventory?.reserved_quantity ?? 0} reserved</small>
                              </div>
                              <form
                                className="admin-stock-form"
                                onSubmit={(event) => {
                                  event.preventDefault();
                                  updateStock(variant);
                                }}
                              >
                                <label>
                                  <span>On hand</span>
                                  <input
                                    min="0"
                                    onChange={(event) => setStockInputs((current) => ({ ...current, [variant.id]: event.target.value }))}
                                    required
                                    step="1"
                                    type="number"
                                    value={stockInputs[variant.id] ?? String(inventory?.quantity_on_hand ?? 0)}
                                  />
                                </label>
                                <button className="admin-small-button" disabled={busyAction === `stock-${variant.id}`} type="submit">
                                  Save stock
                                </button>
                              </form>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="admin-empty admin-empty--compact">Add a size/colour variant before activating this product.</p>
                    )}
                    <details className="admin-add-variant">
                      <summary>Add size/colour variant</summary>
                      <form className="admin-form-grid admin-form-grid--compact" onSubmit={(event) => createVariant(event, product)}>
                        <label>SKU<input maxLength={100} onChange={(event) => updateVariantDraft(product.id, "sku", event.target.value)} required value={variantDrafts[product.id]?.sku ?? ""} /></label>
                        <label>Size<input maxLength={40} onChange={(event) => updateVariantDraft(product.id, "size", event.target.value)} placeholder="S, M, L, 3-piece…" required value={variantDrafts[product.id]?.size ?? ""} /></label>
                        <label>Colour<input maxLength={80} onChange={(event) => updateVariantDraft(product.id, "colour", event.target.value)} value={variantDrafts[product.id]?.colour ?? ""} /></label>
                        <label>Variant price (optional)<input min="0" onChange={(event) => updateVariantDraft(product.id, "price", event.target.value)} step="0.01" type="number" value={variantDrafts[product.id]?.price ?? ""} /></label>
                        <div className="admin-form-grid__wide">
                          <button className="admin-small-button" disabled={busyAction === `variant-${product.id}`} type="submit">
                            {busyAction === `variant-${product.id}` ? "Adding…" : "Add variant"}
                          </button>
                        </div>
                      </form>
                    </details>
                  </article>
                ))}
                {!products.length && <p className="admin-empty admin-panel">No products yet. Create your first draft above.</p>}
              </div>
            </section>
          )}

          {section === "customers" && (
            <section aria-label="Customers" className="admin-content admin-panel">
              <div className="admin-panel__heading">
                <div><span className="eyebrow">CLIENTS</span><h2>Customers</h2></div>
                <span className="admin-count">{customers.length} recent</span>
              </div>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Joined</th></tr></thead>
                  <tbody>
                    {customers.map((customer) => (
                      <tr key={customer.id}>
                        <td>{customer.full_name}</td><td>{customer.email}</td><td>{customer.phone}</td><td>{formatDate(customer.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!customers.length && <p className="admin-empty">Customer profiles will appear here after signup.</p>}
            </section>
          )}

          {section === "settings" && (
            <section aria-label="Shipping settings" className="admin-content admin-panel">
              <div className="admin-panel__heading">
                <div><span className="eyebrow">DELIVERY</span><h2>Shipping settings</h2></div>
              </div>
              <p className="admin-muted">
                These settings are saved for the Supabase order system. Leave the free-shipping threshold blank to disable that offer in backend orders.
              </p>
              <form className="admin-settings-form" onSubmit={saveShipping}>
                <label>
                  Nationwide delivery charge (Rs.)
                  <input min="0" onChange={(event) => setShippingFee(event.target.value)} required step="0.01" type="number" value={shippingFee} />
                </label>
                <label>
                  Free shipping threshold (Rs.; optional)
                  <input min="0" onChange={(event) => setFreeShippingThreshold(event.target.value)} step="0.01" type="number" value={freeShippingThreshold} />
                </label>
                <button className="admin-primary-button" disabled={busyAction === "shipping" || !shipping} type="submit">
                  {busyAction === "shipping" ? "Saving…" : "Save shipping settings"}
                </button>
              </form>
              <p className="admin-muted admin-settings-note">
                The customer-facing preview still uses mock settings until the storefront checkout is connected to Supabase.
              </p>
            </section>
          )}
        </>
      )}
    </main>
  );
}

function OrderTable({
  orders,
  onStatusChange,
  busyAction,
}: {
  orders: AdminOrder[];
  onStatusChange: (order: AdminOrder, status: OrderStatus) => void;
  busyAction: string;
}) {
  return (
    <div className="admin-table-wrap">
      <table className="admin-table">
        <thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Payment</th><th>Placed</th><th>Status</th></tr></thead>
        <tbody>
          {orders.map((order) => (
            <tr key={order.id}>
              <td><strong>{order.order_number}</strong></td>
              <td>{order.customer_name}<small>{order.customer_email}</small></td>
              <td>{formatPaisa(order.total_paisa)}</td>
              <td>{titleCase(order.payment_method)}</td>
              <td>{formatDate(order.created_at)}</td>
              <td>
                <select
                  aria-label={`Update status for order ${order.order_number}`}
                  disabled={busyAction === order.id}
                  onChange={(event) => onStatusChange(order, event.target.value as OrderStatus)}
                  value={order.status}
                >
                  {orderStatuses.map((status) => <option key={status} value={status}>{titleCase(status)}</option>)}
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
