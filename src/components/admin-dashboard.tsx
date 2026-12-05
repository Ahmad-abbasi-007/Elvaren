"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Boxes, ClipboardList, LayoutDashboard, LogOut, RefreshCw, Settings2, Users, type LucideIcon } from "lucide-react";
import { formatPaisa } from "@/lib/format-price";

type AdminSection = "overview" | "orders" | "products" | "categories" | "coupons" | "customers" | "settings";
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
  compare_at_price_paisa: number | null;
  product_variants: ProductVariant[];
  product_images: ProductImage[];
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
  shipping_address: Record<string, string>;
  order_items: Array<{ product_name: string; sku: string; size: string; colour: string; unit_price_paisa: number; quantity: number }>;
  payments: Array<{ id: string; status: string; provider: string; amount_paisa: number; receipt_path: string | null }>;
};
type AdminCustomer = {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  created_at: string;
};
type Category = { id: string; name: string; audience: string };
type Coupon = {
  id: string;
  code: string;
  discount_type: "percentage" | "fixed";
  discount_value: number;
  minimum_subtotal_paisa: number;
  usage_count: number;
  usage_limit: number | null;
  expires_at: string | null;
  is_active: boolean;
};
type ProductImage = { id: string; storage_path: string; url: string; alt_text: string; is_primary: boolean };
type ShippingSettings = {
  shipping_fee_paisa: number;
  free_shipping_threshold_paisa: number | null;
};
type PromotionSettings = {
  promotion_title: string | null;
  promotion_discount_percent: number | null;
  promotion_starts_at: string | null;
  promotion_ends_at: string | null;
};
type ApiFailure = { error?: string };
type ProductDraft = {
  name: string;
  slug: string;
  description: string;
  price: string;
  compareAtPrice: string;
  categoryId: string;
};
type ProductEditDraft = ProductDraft;
type VariantDraft = { sku: string; size: string; colour: string; price: string };
type CategoryDraft = { name: string; slug: string; audience: "men" | "women" | "kids" };
type CouponDraft = { code: string; discountType: "percentage" | "fixed"; value: string; minimum: string };

const orderStatuses: OrderStatus[] = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "returned",
];
const paymentStatuses = ["pending", "awaiting_verification", "paid", "failed", "refunded"] as const;
const sections: { id: AdminSection; label: string; icon: LucideIcon }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "orders", label: "Orders", icon: ClipboardList },
  { id: "products", label: "Products & stock", icon: Boxes },
  { id: "categories", label: "Categories", icon: Boxes },
  { id: "coupons", label: "Coupons", icon: Settings2 },
  { id: "customers", label: "Customers", icon: Users },
  { id: "settings", label: "Store settings", icon: Settings2 },
];
const emptyProductDraft: ProductDraft = {
  name: "",
  slug: "",
  description: "",
  price: "",
  compareAtPrice: "",
  categoryId: "",
};
const emptyProductEditDraft: ProductEditDraft = {
  ...emptyProductDraft,
};
const emptyCategoryDraft: CategoryDraft = { name: "", slug: "", audience: "women" };
const emptyCouponDraft: CouponDraft = { code: "", discountType: "percentage", value: "", minimum: "" };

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

function getProductReadiness(product: AdminProduct, categories: Category[]) {
  const missing: string[] = [];
  if (!product.category_id || !categories.some((category) => category.id === product.category_id)) {
    missing.push("choose an active category");
  }
  if (product.product_images.length === 0) missing.push("upload a product image");
  const hasAvailableStock = product.product_variants.some((variant) => {
    const inventory = getInventory(variant);
    return variant.is_active && Boolean(
      inventory && inventory.quantity_on_hand > inventory.reserved_quantity,
    );
  });
  if (!hasAvailableStock) missing.push("add an active size/colour variant and positive stock");
  return { canPublish: missing.length === 0, missing };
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
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [categoryDraft, setCategoryDraft] = useState<CategoryDraft>(emptyCategoryDraft);
  const [couponDraft, setCouponDraft] = useState<CouponDraft>(emptyCouponDraft);
  const [receiptUrls, setReceiptUrls] = useState<Record<string, string>>({});
  const [shipping, setShipping] = useState<ShippingSettings | null>(null);
  const [shippingFee, setShippingFee] = useState("");
  const [freeShippingThreshold, setFreeShippingThreshold] = useState("");
  const [promotionSettings, setPromotionSettings] = useState<PromotionSettings | null>(null);
  const [promotionActive, setPromotionActive] = useState(false);
  const [promotionTitle, setPromotionTitle] = useState("");
  const [promotionPercent, setPromotionPercent] = useState("10");
  const [promotionDurationDays, setPromotionDurationDays] = useState("7");
  const [productDraft, setProductDraft] = useState<ProductDraft>(emptyProductDraft);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [productEditDraft, setProductEditDraft] = useState<ProductEditDraft>(emptyProductEditDraft);
  const [confirmingProductDeleteId, setConfirmingProductDeleteId] = useState<string | null>(null);
  const [variantDrafts, setVariantDrafts] = useState<Record<string, VariantDraft>>({});
  const [stockInputs, setStockInputs] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");

  const loadDashboard = useCallback(async () => {
    try {
      const results = await Promise.allSettled([
        requestJson<{ report: Report }>("/api/admin/reports"),
        requestJson<{ products: AdminProduct[] }>("/api/admin/products?limit=100"),
        requestJson<{ orders: AdminOrder[] }>("/api/admin/orders?limit=50"),
        requestJson<{ customers: AdminCustomer[] }>("/api/admin/customers?limit=50"),
        requestJson<{ categories: Category[] }>("/api/categories"),
        requestJson<{ shipping: ShippingSettings }>("/api/admin/settings/shipping"),
        requestJson<{ promotion: PromotionSettings }>("/api/admin/settings/promotion"),
        requestJson<{ coupons: Coupon[] }>("/api/admin/coupons"),
      ]);
      const errors: string[] = [];
      const [reportResult, productResult, orderResult, customerResult, categoryResult, shippingResult, promotionResult, couponResult] = results;
      if (reportResult.status === "fulfilled") setReport(reportResult.value.report);
      else errors.push(`Overview: ${reportResult.reason instanceof Error ? reportResult.reason.message : "unavailable"}`);
      if (productResult.status === "fulfilled") {
        const loadedProducts = productResult.value.products.map((product) => ({
          ...product,
          product_variants: product.product_variants ?? [],
          product_images: product.product_images ?? [],
        }));
        setProducts(loadedProducts);
        setStockInputs((current) => {
          const next = { ...current };
          for (const product of loadedProducts) {
            for (const variant of product.product_variants) {
              if (next[variant.id] === undefined) {
                next[variant.id] = String(getInventory(variant)?.quantity_on_hand ?? 0);
              }
            }
          }
          return next;
        });
      } else {
        errors.push(`Products: ${productResult.reason instanceof Error ? productResult.reason.message : "unavailable"}`);
      }
      if (orderResult.status === "fulfilled") setOrders(orderResult.value.orders);
      else errors.push(`Orders: ${orderResult.reason instanceof Error ? orderResult.reason.message : "unavailable"}`);
      if (customerResult.status === "fulfilled") setCustomers(customerResult.value.customers);
      else errors.push(`Customers: ${customerResult.reason instanceof Error ? customerResult.reason.message : "unavailable"}`);
      if (categoryResult.status === "fulfilled") setCategories(categoryResult.value.categories);
      else errors.push(`Categories: ${categoryResult.reason instanceof Error ? categoryResult.reason.message : "unavailable"}`);
      if (shippingResult.status === "fulfilled") {
        setShipping(shippingResult.value.shipping);
        setShippingFee((shippingResult.value.shipping.shipping_fee_paisa / 100).toFixed(2));
        setFreeShippingThreshold(
          shippingResult.value.shipping.free_shipping_threshold_paisa === null
            ? ""
            : (shippingResult.value.shipping.free_shipping_threshold_paisa / 100).toFixed(2),
        );
      } else {
        errors.push(`Shipping settings: ${shippingResult.reason instanceof Error ? shippingResult.reason.message : "unavailable"}`);
      }
      if (promotionResult.status === "fulfilled") {
        const promotion = promotionResult.value.promotion;
        setPromotionSettings(promotion);
        const now = Date.now();
        setPromotionActive(Boolean(
          promotion.promotion_starts_at &&
          promotion.promotion_ends_at &&
          new Date(promotion.promotion_starts_at).getTime() <= now &&
          new Date(promotion.promotion_ends_at).getTime() > now,
        ));
        setPromotionTitle(promotion.promotion_title ?? "");
        setPromotionPercent(String(promotion.promotion_discount_percent ?? 10));
        const remainingDays = promotion.promotion_ends_at
          ? Math.ceil((new Date(promotion.promotion_ends_at).getTime() - Date.now()) / 86_400_000)
          : 0;
        setPromotionDurationDays(String(remainingDays > 0 ? remainingDays : 7));
      } else {
        errors.push(`Promotion settings: ${promotionResult.reason instanceof Error ? promotionResult.reason.message : "unavailable"}`);
      }
      if (couponResult.status === "fulfilled") setCoupons(couponResult.value.coupons);
      else errors.push(`Coupons: ${couponResult.reason instanceof Error ? couponResult.reason.message : "unavailable"}`);
      setErrorMessage(errors.join(" · "));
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

  const deleteOrder = (order: AdminOrder) => {
    if (
      order.status !== "cancelled" ||
      order.payment_method !== "manual_bank_transfer" ||
      order.payments[0]?.provider !== "manual_bank_transfer" ||
      order.payments[0]?.status !== "failed"
    ) return;
    if (!window.confirm(
      `Permanently delete cancelled order ${order.order_number} and its bank-transfer receipt? This cannot be undone.`,
    )) return;
    void withAction(`delete-order-${order.id}`, async () => {
      const result = await requestJson<{ message: string; cleanupWarning?: boolean }>(
        `/api/admin/orders/${order.id}`,
        { method: "DELETE" },
      );
      setReceiptUrls((current) => {
        const next = { ...current };
        delete next[order.id];
        return next;
      });
      setNotice(result.message);
      await loadDashboard();
      if (result.cleanupWarning) {
        setErrorMessage("The order was deleted, but its receipt file may need manual cleanup.");
      }
    });
  };

  const changePaymentStatus = (order: AdminOrder, status: typeof paymentStatuses[number]) => {
    const payment = order.payments?.[0];
    if (!payment || payment.status === status) return;
    if (status === "paid" && !window.confirm(`Confirm payment for order ${order.order_number}?`)) return;
    void withAction(`payment-${payment.id}`, async () => {
      await requestJson(`/api/admin/payments/${payment.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setNotice(`Payment for ${order.order_number} updated.`);
      await loadDashboard();
    });
  };

  const loadReceipt = (order: AdminOrder) => {
    void withAction(`receipt-${order.id}`, async () => {
      const result = await requestJson<{ url: string }>(`/api/orders/${order.id}/bank-transfer-receipt`);
      setReceiptUrls((current) => ({ ...current, [order.id]: result.url }));
    });
  };

  const changeProductStatus = (product: AdminProduct, status: AdminProduct["status"]) => {
    if (status === "active" && !getProductReadiness(product, categories).canPublish) {
      setErrorMessage("This product needs an active category, an image, and positive stock on an active variant before it can be published.");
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
          compare_at_price_paisa: productDraft.compareAtPrice.trim()
            ? toPaisa(productDraft.compareAtPrice)
            : null,
        }),
      });
      setProductDraft(emptyProductDraft);
      setNotice("Product saved as a draft. Add a variant and stock before publishing.");
      await loadDashboard();
    });
  };

  const startProductEdit = (product: AdminProduct) => {
    setEditingProductId(product.id);
    setProductEditDraft({
      name: product.name,
      slug: product.slug,
      description: product.description,
      price: (product.price_paisa / 100).toFixed(2),
      compareAtPrice: product.compare_at_price_paisa === null
        ? ""
        : (product.compare_at_price_paisa / 100).toFixed(2),
      categoryId: product.category_id ?? "",
    });
  };

  const saveProductEdit = (event: FormEvent<HTMLFormElement>, product: AdminProduct) => {
    event.preventDefault();
    void withAction(`edit-product-${product.id}`, async () => {
      await requestJson(`/api/admin/products/${product.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: productEditDraft.name.trim(),
          slug: productEditDraft.slug.trim(),
          description: productEditDraft.description.trim(),
          category_id: productEditDraft.categoryId,
          price_paisa: toPaisa(productEditDraft.price),
          compare_at_price_paisa: productEditDraft.compareAtPrice.trim()
            ? toPaisa(productEditDraft.compareAtPrice)
            : null,
        }),
      });
      setEditingProductId(null);
      setProductEditDraft(emptyProductEditDraft);
      setNotice(`${product.name} updated.`);
      await loadDashboard();
    });
  };

  const deleteProduct = (product: AdminProduct) => {
    if (confirmingProductDeleteId !== product.id) {
      setConfirmingProductDeleteId(product.id);
      return;
    }
    setConfirmingProductDeleteId(null);
    void withAction(`delete-product-${product.id}`, async () => {
      const result = await requestJson<{ message: string; cleanupWarning?: boolean }>(
        `/api/admin/products/${product.id}`,
        { method: "DELETE" },
      );
      if (editingProductId === product.id) {
        setEditingProductId(null);
        setProductEditDraft(emptyProductEditDraft);
      }
      setNotice(result.message);
      await loadDashboard();
      if (result.cleanupWarning) {
        setErrorMessage("The product was deleted, but one or more image files may need manual cleanup.");
      }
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

  const savePromotion = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void withAction("promotion", async () => {
      const updated = await requestJson<{ promotion: PromotionSettings }>("/api/admin/settings/promotion", {
        method: "PATCH",
        body: JSON.stringify({
          title: promotionTitle.trim(),
          discount_percent: Number(promotionPercent),
          duration_days: Number(promotionDurationDays),
        }),
      });
      setPromotionSettings(updated.promotion);
      setNotice("Seasonal promotion saved. Its discount is applied in the catalog, cart and checkout.");
      await loadDashboard();
    });
  };

  const endPromotion = () => {
    void withAction("promotion", async () => {
      const updated = await requestJson<{ promotion: PromotionSettings }>("/api/admin/settings/promotion", {
        method: "DELETE",
      });
      setPromotionSettings(updated.promotion);
      setNotice("Seasonal promotion ended.");
      await loadDashboard();
    });
  };

  const createCategory = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void withAction("create-category", async () => {
      await requestJson("/api/categories", {
        method: "POST",
        body: JSON.stringify({
          name: categoryDraft.name.trim(),
          slug: categoryDraft.slug.trim(),
          audience: categoryDraft.audience,
          is_active: true,
        }),
      });
      setCategoryDraft(emptyCategoryDraft);
      setNotice("Category created.");
      await loadDashboard();
    });
  };

  const setCategoryActive = (category: Category, isActive: boolean) => {
    void withAction(`category-${category.id}`, async () => {
      await requestJson(`/api/admin/categories/${category.id}`, {
        method: isActive ? "PATCH" : "DELETE",
        ...(isActive ? { body: JSON.stringify({ is_active: true }) } : {}),
      });
      setNotice(`${category.name} ${isActive ? "restored" : "deactivated"}.`);
      await loadDashboard();
    });
  };

  const createCoupon = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void withAction("create-coupon", async () => {
      const value = couponDraft.discountType === "percentage"
        ? Number(couponDraft.value)
        : toPaisa(couponDraft.value);
      if (!Number.isSafeInteger(value) || value <= 0 || (couponDraft.discountType === "percentage" && value > 100)) {
        throw new Error("Enter a percentage from 1–100 or a valid positive fixed discount.");
      }
      await requestJson("/api/admin/coupons", {
        method: "POST",
        body: JSON.stringify({
          code: couponDraft.code.trim(),
          discount_type: couponDraft.discountType,
          discount_value: value,
          minimum_subtotal_paisa: couponDraft.minimum.trim() ? toPaisa(couponDraft.minimum) : 0,
          is_active: true,
        }),
      });
      setCouponDraft(emptyCouponDraft);
      setNotice("Coupon created and activated.");
      await loadDashboard();
    });
  };

  const setCouponActive = (coupon: Coupon, isActive: boolean) => {
    void withAction(`coupon-${coupon.id}`, async () => {
      await requestJson(`/api/admin/coupons/${coupon.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: isActive }),
      });
      setNotice(`${coupon.code} ${isActive ? "activated" : "deactivated"}.`);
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

  const uploadProductImage = async (product: AdminProduct, file: File | undefined) => {
    if (!file) return;
    await withAction(`image-${product.id}`, async () => {
      const form = new FormData();
      form.append("image", file);
      form.append("altText", product.name);
      form.append("isPrimary", String(product.product_images.length === 0));
      const response = await fetch(`/api/admin/products/${product.id}/images`, {
        method: "POST",
        body: form,
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "The product image could not be uploaded.");
      setNotice(`Image uploaded for ${product.name}.`);
      await loadDashboard();
    });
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
        Upload products, sizes and images here. Active products are delivered by the Supabase catalogue; keep at least one variant and stock before publishing.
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
                <OrderTable orders={orders.slice(0, 6)} onStatusChange={changeOrderStatus} onPaymentStatusChange={changePaymentStatus} onReceiptRequest={loadReceipt} onDeleteOrder={deleteOrder} receiptUrls={receiptUrls} busyAction={busyAction} />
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
              <OrderTable orders={orders} onStatusChange={changeOrderStatus} onPaymentStatusChange={changePaymentStatus} onReceiptRequest={loadReceipt} onDeleteOrder={deleteOrder} receiptUrls={receiptUrls} busyAction={busyAction} />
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
                    Selling price (Rs.)
                    <input min="0" onChange={(event) => updateProductDraft("price", event.target.value)} required step="0.01" type="number" value={productDraft.price} />
                  </label>
                  <label>
                    Original price (Rs.; optional)
                    <input min={productDraft.price || "0"} onChange={(event) => updateProductDraft("compareAtPrice", event.target.value)} step="0.01" type="number" value={productDraft.compareAtPrice} />
                  </label>
                  <label>
                    Category
                    <select onChange={(event) => updateProductDraft("categoryId", event.target.value)} required value={productDraft.categoryId}>
                      <option value="">Choose a category</option>
                      {categories.map((category) => <option key={category.id} value={category.id}>{category.name} · {category.audience}</option>)}
                    </select>
                  </label>
                  <label className="admin-form-grid__wide">
                    Description
                    <textarea maxLength={10000} onChange={(event) => updateProductDraft("description", event.target.value)} rows={3} value={productDraft.description} />
                  </label>
                  <div className="admin-form-grid__wide">
                    {!categories.length && (
                      <p className="admin-product-readiness">
                        Create an active category before adding a product.{" "}
                        <button className="text-button" onClick={() => setSection("categories")} type="button">Open categories</button>
                      </p>
                    )}
                    <button className="admin-primary-button" disabled={busyAction === "create-product" || !categories.length} type="submit">
                      {busyAction === "create-product" ? "Saving…" : categories.length ? "Save as draft" : "Create a category first"}
                    </button>
                  </div>
                </form>
              </div>

              <div className="admin-product-list">
                {products.map((product) => {
                  const readiness = getProductReadiness(product, categories);
                  const productBusy = busyAction === product.id
                    || busyAction === `edit-product-${product.id}`
                    || busyAction === `delete-product-${product.id}`
                    || busyAction === `image-${product.id}`
                    || busyAction === `variant-${product.id}`
                    || product.product_variants.some((variant) => busyAction === `stock-${variant.id}`);
                  return (
                  <article className="admin-panel admin-product-card" key={product.id}>
                    <div className="admin-panel__heading">
                      <div>
                        <span className="eyebrow">{product.slug}</span>
                        <h2>{product.name}</h2>
                        <span className="admin-muted">{formatPaisa(product.price_paisa)} · {product.product_variants.length} variants</span>
                      </div>
                      <div className="admin-product-header-actions">
                        <button
                          className="admin-small-button"
                          disabled={productBusy}
                          onClick={() => editingProductId === product.id
                            ? setEditingProductId(null)
                            : startProductEdit(product)}
                          type="button"
                        >
                          {editingProductId === product.id ? "Cancel edit" : "Edit details"}
                        </button>
                        <button
                          className="admin-danger-button"
                          disabled={productBusy}
                          onClick={() => deleteProduct(product)}
                          type="button"
                        >
                          {confirmingProductDeleteId === product.id ? "Confirm delete" : "Delete product"}
                        </button>
                        {confirmingProductDeleteId === product.id && (
                          <button
                            className="admin-small-button"
                            onClick={() => setConfirmingProductDeleteId(null)}
                            type="button"
                          >
                            Cancel
                          </button>
                        )}
                        <label className="admin-status-control">
                          <span>Status</span>
                          <select
                            disabled={productBusy}
                            onChange={(event) => changeProductStatus(product, event.target.value as AdminProduct["status"])}
                            value={product.status}
                          >
                            <option value="draft">Draft</option>
                            <option disabled={!readiness.canPublish} value="active">Active</option>
                            <option value="archived">Archived</option>
                          </select>
                        </label>
                      </div>
                    </div>
                    {editingProductId === product.id && (
                      <form className="admin-form-grid admin-product-edit" onSubmit={(event) => saveProductEdit(event, product)}>
                        <label>
                          Product name
                          <input maxLength={180} onChange={(event) => setProductEditDraft((current) => ({ ...current, name: event.target.value }))} required value={productEditDraft.name} />
                        </label>
                        <label>
                          URL slug
                          <input maxLength={180} onChange={(event) => setProductEditDraft((current) => ({ ...current, slug: event.target.value }))} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" required value={productEditDraft.slug} />
                        </label>
                        <label>
                          Selling price (Rs.)
                          <input min="0" onChange={(event) => setProductEditDraft((current) => ({ ...current, price: event.target.value }))} required step="0.01" type="number" value={productEditDraft.price} />
                        </label>
                        <label>
                          Original price (Rs.; optional)
                          <input min={productEditDraft.price || "0"} onChange={(event) => setProductEditDraft((current) => ({ ...current, compareAtPrice: event.target.value }))} step="0.01" type="number" value={productEditDraft.compareAtPrice} />
                        </label>
                        <label>
                          Category
                          <select onChange={(event) => setProductEditDraft((current) => ({ ...current, categoryId: event.target.value }))} required value={productEditDraft.categoryId}>
                            <option value="">Choose a category</option>
                            {categories.map((category) => <option key={category.id} value={category.id}>{category.name} · {category.audience}</option>)}
                          </select>
                        </label>
                        <label className="admin-form-grid__wide">
                          Description
                          <textarea maxLength={10000} onChange={(event) => setProductEditDraft((current) => ({ ...current, description: event.target.value }))} rows={3} value={productEditDraft.description} />
                        </label>
                        <div className="admin-form-grid__wide admin-product-edit__actions">
                          <button className="admin-primary-button" disabled={busyAction === `edit-product-${product.id}`} type="submit">
                            {busyAction === `edit-product-${product.id}` ? "Saving…" : "Save product"}
                          </button>
                          <button className="admin-outline-button" disabled={productBusy} onClick={() => setEditingProductId(null)} type="button">Cancel</button>
                        </div>
                      </form>
                    )}
                    <div className={`admin-product-readiness${product.status === "active" ? " is-live" : ""}`}>
                      {product.status === "active"
                        ? "Published: customers can see this product in the storefront."
                        : `Draft: customers cannot see this product yet. ${readiness.canPublish ? "It is ready to publish." : `Next, ${readiness.missing.join("; ")}.`}`}
                      {product.status !== "active" && (
                        <button
                          className="admin-small-button"
                          disabled={!readiness.canPublish || busyAction === product.id}
                          onClick={() => changeProductStatus(product, "active")}
                          type="button"
                        >
                          {busyAction === product.id ? "Publishing…" : "Publish to customers"}
                        </button>
                      )}
                    </div>
                    <div className="admin-product-images">
                      <div className="admin-product-images__gallery">
                        {product.product_images.map((image) => (
                          <div className="admin-product-images__thumb" key={image.id}>
                            <Image alt={image.alt_text || product.name} fill sizes="64px" src={image.url} />
                            {image.is_primary && <span>Cover</span>}
                          </div>
                        ))}
                        {!product.product_images.length && <span className="admin-product-images__count">No product image uploaded</span>}
                      </div>
                      <label className="admin-upload-button">
                        Upload suite image
                        <input
                          accept="image/jpeg,image/png,image/webp"
                          disabled={busyAction === `image-${product.id}`}
                          onChange={(event) => {
                            const file = event.target.files?.[0];
                            void uploadProductImage(product, file);
                            event.target.value = "";
                          }}
                          type="file"
                        />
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
                  );
                })}
                {!products.length && (
                  <p className="admin-empty admin-panel">
                    {errorMessage.includes("Products:")
                      ? "Saved products could not be loaded. Review the error above and check the admin role / database connection."
                      : "No products yet. Create your first draft above."}
                  </p>
                )}
              </div>
            </section>
          )}

          {section === "categories" && (
            <section aria-label="Product categories" className="admin-content">
              <div className="admin-panel">
                <div className="admin-panel__heading">
                  <div><span className="eyebrow">COLLECTION STRUCTURE</span><h2>Create a category</h2></div>
                </div>
                <form className="admin-form-grid" onSubmit={createCategory}>
                  <label>Category name<input maxLength={120} onChange={(event) => setCategoryDraft({ ...categoryDraft, name: event.target.value })} required value={categoryDraft.name} /></label>
                  <label>URL slug<input maxLength={120} onChange={(event) => setCategoryDraft({ ...categoryDraft, slug: event.target.value })} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" placeholder="e.g. eid-formals" required value={categoryDraft.slug} /></label>
                  <label>Audience<select onChange={(event) => setCategoryDraft({ ...categoryDraft, audience: event.target.value as CategoryDraft["audience"] })} value={categoryDraft.audience}><option value="men">Men</option><option value="women">Women</option><option value="kids">Kids</option></select></label>
                  <div className="admin-form-grid__wide"><button className="admin-primary-button" disabled={busyAction === "create-category"} type="submit">{busyAction === "create-category" ? "Saving…" : "Create category"}</button></div>
                </form>
              </div>
              <div className="admin-panel admin-category-list">
                <div className="admin-panel__heading"><div><span className="eyebrow">ACTIVE COLLECTIONS</span><h2>Categories</h2></div><span className="admin-count">{categories.length} active</span></div>
                {categories.map((category) => (
                  <div className="admin-category-row" key={category.id}>
                    <span><strong>{category.name}</strong><small>{category.audience}</small></span>
                    <button className="admin-small-button" disabled={busyAction === `category-${category.id}`} onClick={() => setCategoryActive(category, false)} type="button">Deactivate</button>
                  </div>
                ))}
                {!categories.length && <p className="admin-empty">Create the first category above.</p>}
              </div>
            </section>
          )}

          {section === "coupons" && (
            <section aria-label="Coupons" className="admin-content">
              <div className="admin-panel">
                <div className="admin-panel__heading"><div><span className="eyebrow">PROMOTIONS</span><h2>Create a coupon</h2></div></div>
                <form className="admin-form-grid" onSubmit={createCoupon}>
                  <label>Coupon code<input maxLength={64} onChange={(event) => setCouponDraft({ ...couponDraft, code: event.target.value.toUpperCase() })} required value={couponDraft.code} /></label>
                  <label>Discount type<select onChange={(event) => setCouponDraft({ ...couponDraft, discountType: event.target.value as CouponDraft["discountType"] })} value={couponDraft.discountType}><option value="percentage">Percentage</option><option value="fixed">Fixed PKR amount</option></select></label>
                  <label>{couponDraft.discountType === "percentage" ? "Percent off" : "Discount (Rs.)"}<input min="0.01" max={couponDraft.discountType === "percentage" ? "100" : undefined} onChange={(event) => setCouponDraft({ ...couponDraft, value: event.target.value })} required step={couponDraft.discountType === "percentage" ? "1" : "0.01"} type="number" value={couponDraft.value} /></label>
                  <label>Minimum subtotal (Rs.)<input min="0" onChange={(event) => setCouponDraft({ ...couponDraft, minimum: event.target.value })} step="0.01" type="number" value={couponDraft.minimum} /></label>
                  <div className="admin-form-grid__wide"><button className="admin-primary-button" disabled={busyAction === "create-coupon"} type="submit">{busyAction === "create-coupon" ? "Saving…" : "Create coupon"}</button></div>
                </form>
              </div>
              <div className="admin-panel admin-category-list">
                <div className="admin-panel__heading"><div><span className="eyebrow">OFFER CONTROL</span><h2>Coupons</h2></div><span className="admin-count">{coupons.length} total</span></div>
                {coupons.map((coupon) => (
                  <div className="admin-category-row" key={coupon.id}>
                    <span><strong>{coupon.code} · {coupon.discount_type === "percentage" ? `${coupon.discount_value}%` : formatPaisa(coupon.discount_value)}</strong><small>{coupon.usage_count} used{coupon.usage_limit ? ` of ${coupon.usage_limit}` : ""} · {coupon.is_active ? "Active" : "Inactive"}</small></span>
                    <button className="admin-small-button" disabled={busyAction === `coupon-${coupon.id}`} onClick={() => setCouponActive(coupon, !coupon.is_active)} type="button">{coupon.is_active ? "Deactivate" : "Activate"}</button>
                  </div>
                ))}
                {!coupons.length && <p className="admin-empty">No coupons created yet.</p>}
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
            <section aria-label="Store settings" className="admin-content admin-panel">
              <div className="admin-panel__heading">
                <div><span className="eyebrow">STORE</span><h2>Store settings</h2></div>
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
              <div className="admin-promotion-settings">
                <div className="admin-panel__heading">
                  <div><span className="eyebrow">SEASONAL OFFER</span><h3>Promotion banner and discount</h3></div>
                </div>
                <p className="admin-muted">
                  The percentage is automatically applied to published product prices, the shopping bag and checkout for the selected number of days.
                </p>
                {promotionSettings?.promotion_ends_at && (
                  <p className="admin-muted" role="status">
                    {promotionActive
                      ? `Current offer ends ${new Intl.DateTimeFormat("en-PK", { dateStyle: "medium", timeStyle: "short" }).format(new Date(promotionSettings.promotion_ends_at))}.`
                      : "The previous offer has expired."}
                  </p>
                )}
                <form className="admin-settings-form" onSubmit={savePromotion}>
                  <label>
                    Campaign name
                    <input maxLength={100} minLength={2} onChange={(event) => setPromotionTitle(event.target.value)} required value={promotionTitle} />
                  </label>
                  <label>
                    Discount percentage
                    <input max="100" min="1" onChange={(event) => setPromotionPercent(event.target.value)} required step="1" type="number" value={promotionPercent} />
                  </label>
                  <label>
                    Duration (days from save)
                    <input max="365" min="1" onChange={(event) => setPromotionDurationDays(event.target.value)} required step="1" type="number" value={promotionDurationDays} />
                  </label>
                  <div className="admin-promotion-settings__actions">
                    <button className="admin-primary-button" disabled={busyAction === "promotion" || !promotionSettings} type="submit">
                      {busyAction === "promotion" ? "Saving…" : "Save and start offer"}
                    </button>
                    <button className="admin-outline-button" disabled={busyAction === "promotion" || !promotionSettings?.promotion_title} onClick={endPromotion} type="button">
                      End offer
                    </button>
                  </div>
                </form>
              </div>
              <p className="admin-muted admin-settings-note">
                Payment methods available to customers: Cash on delivery, Meezan Bank transfer and JazzCash.
              </p>
              <div className="admin-payment-details">
                <article>
                  <span>Meezan Bank</span>
                  <strong>3202 01165740464</strong>
                </article>
                <article>
                  <span>JazzCash</span>
                  <strong>03245388323</strong>
                </article>
              </div>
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
  onPaymentStatusChange,
  onReceiptRequest,
  onDeleteOrder,
  receiptUrls,
  busyAction,
}: {
  orders: AdminOrder[];
  onStatusChange: (order: AdminOrder, status: OrderStatus) => void;
  onPaymentStatusChange: (order: AdminOrder, status: typeof paymentStatuses[number]) => void;
  onReceiptRequest: (order: AdminOrder) => void;
  onDeleteOrder: (order: AdminOrder) => void;
  receiptUrls: Record<string, string>;
  busyAction: string;
}) {
  return (
    <div className="admin-table-wrap">
      <table className="admin-table">
        <thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Payment</th><th>Placed</th><th>Fulfilment</th></tr></thead>
        <tbody>
          {orders.map((order) => {
            const payment = order.payments[0];
            const canDelete = order.status === "cancelled"
              && order.payment_method === "manual_bank_transfer"
              && payment?.provider === "manual_bank_transfer"
              && payment.status === "failed";
            return (
            <tr key={order.id}>
              <td>
                <strong>{order.order_number}</strong>
                <details className="admin-order-details">
                  <summary>Order details</summary>
                  <div>
                    {order.order_items?.map((item) => (
                      <p key={`${item.sku}-${item.size}`}>{item.product_name} · {item.size}{item.colour ? ` · ${item.colour}` : ""} × {item.quantity}</p>
                    ))}
                    <p>{order.shipping_address?.address_line}, {order.shipping_address?.area}, {order.shipping_address?.city}, {order.shipping_address?.province}</p>
                  </div>
                </details>
                <button
                  className="admin-danger-button admin-order-delete"
                  disabled={!canDelete || busyAction === `delete-order-${order.id}`}
                  onClick={() => onDeleteOrder(order)}
                  title={canDelete ? "Permanently delete this cancelled order and its receipt" : "Cancel the order and mark its manual transfer as failed first"}
                  type="button"
                >
                  {busyAction === `delete-order-${order.id}` ? "Deleting…" : "Delete order"}
                </button>
                {!canDelete && <small className="admin-delete-hint">Available for cancelled, failed bank transfers.</small>}
              </td>
              <td>{order.customer_name}<small>{order.customer_email}</small></td>
              <td>{formatPaisa(order.total_paisa)}</td>
              <td>
                {titleCase(order.payment_method)}
                {order.payments?.[0] && (
                  <>
                    <small>Payment: {titleCase(order.payments[0].status)}</small>
                    <select
                      aria-label={`Update payment for order ${order.order_number}`}
                      disabled={busyAction === `payment-${order.payments[0].id}`}
                      onChange={(event) => onPaymentStatusChange(order, event.target.value as typeof paymentStatuses[number])}
                      value={order.payments[0].status}
                    >
                      {paymentStatuses.map((status) => <option key={status} value={status}>{titleCase(status)}</option>)}
                    </select>
                    {order.payments[0].receipt_path && (
                      receiptUrls[order.id]
                        ? <a href={receiptUrls[order.id]} rel="noreferrer" target="_blank">Open receipt</a>
                        : <button className="text-button" disabled={busyAction === `receipt-${order.id}`} onClick={() => onReceiptRequest(order)} type="button">View receipt</button>
                    )}
                  </>
                )}
              </td>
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
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
