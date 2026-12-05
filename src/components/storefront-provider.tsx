"use client";

import Image from "next/image";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type ReactNode,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, Heart, Minus, Plus, Search, ShoppingBag, UserRound, X } from "lucide-react";
import {
  getAvailableVariants,
  getProductImage,
  products,
  type AudienceFilter,
  type Product,
  type ProductVariant,
} from "@/data/products";
import { formatPrice } from "@/lib/format-price";
import { fetchCatalog } from "@/lib/catalog";
import { createContext, useContext } from "react";

type PanelName = "bag" | "wishlist" | "search" | "account" | "mobile" | null;
type AccountMode = "login" | "register" | "reset";
type CartLine = { id: string; productId: string; variantId: string; quantity: number };
type BackendCartItem = {
  variant_id: string;
  product_id: string;
  product_slug: string;
  sku: string;
  product_name: string;
  size: string;
  colour: string;
  unit_price_paisa: number;
  quantity: number;
  in_stock: boolean;
  available_quantity: number;
  image_url: string | null;
};
type ShippingSettings = {
  shipping_fee_paisa: number;
  free_shipping_threshold_paisa: number | null;
};
type StorefrontContextValue = {
  bag: CartLine[];
  bagCount: number;
  wishlist: string[];
  audienceFilter: AudienceFilter;
  setAudienceFilter: (filter: AudienceFilter) => void;
  panel: PanelName;
  setPanel: (panel: PanelName) => void;
  addToBag: (product: Product, variant: ProductVariant, quantity?: number) => boolean;
  updateBagQuantity: (lineId: string, quantity: number) => void;
  removeFromBag: (lineId: string) => void;
  toggleWishlist: (productId: string) => void;
  storageError: string;
  backendCart: BackendCartItem[];
  cartError: string;
  refreshBackendCart: () => Promise<void>;
  clearBackendCart: () => void;
  updateBackendCartQuantity: (variantId: string, quantity: number) => Promise<void>;
  mergeGuestWishlist: () => Promise<void>;
  shippingSettings: ShippingSettings | null;
  shippingSettingsError: string;
};

const mobileLinks: { label: string; href: string; filter?: AudienceFilter }[] = [
  { label: "Home", href: "/", filter: "All" },
  { label: "Shop all", href: "/shop", filter: "All" },
  { label: "Men", href: "/men", filter: "Men" },
  { label: "Women", href: "/women", filter: "Women" },
  { label: "Kids", href: "/kids", filter: "Kids" },
  { label: "About Us", href: "/about" },
  { label: "Contact", href: "/#footer" },
];

const storageKey = "elvaren-storefront-v1";
const StorefrontContext = createContext<StorefrontContextValue | null>(null);

type StoreSnapshot = {
  bag: CartLine[];
  wishlist: string[];
  storageError: string;
};

const emptyStoreSnapshot: StoreSnapshot = {
  bag: [],
  wishlist: [],
  storageError: "",
};
const storeListeners = new Set<() => void>();
let browserStoreSnapshot: StoreSnapshot | null = null;

function isCartLine(value: unknown): value is CartLine {
  if (!value || typeof value !== "object") return false;
  const line = value as Record<string, unknown>;
  if (
    typeof line.id !== "string" ||
    typeof line.productId !== "string" ||
    typeof line.variantId !== "string" ||
    typeof line.quantity !== "number" ||
    !Number.isInteger(line.quantity) ||
    line.quantity < 1
  ) {
    return false;
  }
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidPattern.test(line.productId) &&
    uuidPattern.test(line.variantId) &&
    line.id === `${line.productId}:${line.variantId}`;
}

function parseStoreSnapshot(raw: string | null): StoreSnapshot {
  if (!raw) return emptyStoreSnapshot;
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Saved storefront data is invalid.");
  }
  const value = parsed as { bag?: unknown; wishlist?: unknown };
  const bag = Array.isArray(value.bag) ? value.bag.filter(isCartLine) : [];
  const wishlist = Array.isArray(value.wishlist)
    ? value.wishlist.filter((id): id is string => typeof id === "string")
    : [];
  return { bag, wishlist: [...new Set(wishlist)], storageError: "" };
}

function getStoreSnapshot() {
  if (typeof window === "undefined") return emptyStoreSnapshot;
  if (!browserStoreSnapshot) {
    try {
      browserStoreSnapshot = parseStoreSnapshot(window.localStorage.getItem(storageKey));
    } catch (error) {
      console.error("Could not restore the saved ELVAREN bag and wishlist.", error);
      browserStoreSnapshot = {
        ...emptyStoreSnapshot,
        storageError: "Saved shopping data could not be restored. Your current session is still available.",
      };
    }
  }
  return browserStoreSnapshot;
}

function subscribeToStore(listener: () => void) {
  storeListeners.add(listener);
  const handleStorage = (event: StorageEvent) => {
    if (event.key !== storageKey) return;
    try {
      browserStoreSnapshot = parseStoreSnapshot(event.newValue);
    } catch (error) {
      console.error("Could not sync ELVAREN shopping data from another tab.", error);
      browserStoreSnapshot = {
        ...emptyStoreSnapshot,
        storageError: "Saved shopping data from another tab could not be read.",
      };
    }
    storeListeners.forEach((notify) => notify());
  };
  window.addEventListener("storage", handleStorage);
  return () => {
    storeListeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

function updateStoreSnapshot(update: (current: StoreSnapshot) => StoreSnapshot) {
  const next = update(getStoreSnapshot());
  try {
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({ bag: next.bag, wishlist: next.wishlist }),
    );
    browserStoreSnapshot = { ...next, storageError: "" };
  } catch (error) {
    console.error("Could not save the ELVAREN bag and wishlist.", error);
    browserStoreSnapshot = {
      ...next,
      storageError: "Your bag could not be saved on this device.",
    };
  }
  storeListeners.forEach((notify) => notify());
}

export function useStorefront() {
  const context = useContext(StorefrontContext);
  if (!context) {
    throw new Error("useStorefront must be used within StorefrontProvider.");
  }
  return context;
}

export function StorefrontProvider({ children }: { children: ReactNode }) {
  const storedState = useSyncExternalStore(
    subscribeToStore,
    getStoreSnapshot,
    () => emptyStoreSnapshot,
  );
  const { bag, wishlist, storageError } = storedState;
  const [audienceFilter, setAudienceFilter] = useState<AudienceFilter>("All");
  const [panel, setPanel] = useState<PanelName>(null);
  const [backendCart, setBackendCart] = useState<BackendCartItem[]>([]);
  const [cartError, setCartError] = useState("");
  const [shippingSettings, setShippingSettings] = useState<ShippingSettings | null>(null);
  const [shippingSettingsError, setShippingSettingsError] = useState("");
  const bagCount =
    bag.reduce((total, line) => total + line.quantity, 0) +
    backendCart.reduce((total, item) => total + item.quantity, 0);

  const refreshBackendCart = useCallback(async () => {
    try {
      const response = await fetch("/api/cart", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Your bag could not be refreshed.");
      if (!Array.isArray(result.items)) throw new Error("The bag response is invalid.");
      setBackendCart(result.items);
      setCartError("");
    } catch (error) {
      setCartError(error instanceof Error ? error.message : "Your bag could not be refreshed.");
      throw error;
    }
  }, []);

  const clearBackendCart = useCallback(() => {
    setBackendCart([]);
    setCartError("");
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refreshBackendCart().catch((error: unknown) => {
        console.error("Could not load the ELVAREN server cart.", error);
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refreshBackendCart]);

  useEffect(() => {
    let active = true;
    fetch("/api/store-settings/shipping", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Shipping settings could not be loaded.");
        if (!result.shipping) throw new Error("The shipping settings response is invalid.");
        if (active) {
          setShippingSettings(result.shipping);
          setShippingSettingsError("");
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setShippingSettingsError(error instanceof Error ? error.message : "Shipping settings could not be loaded.");
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const addToBag = useCallback((product: Product, variant: ProductVariant, quantity = 1) => {
    const currentVariant = product.variants.find((item) => item.id === variant.id);
    if (
      !currentVariant ||
      currentVariant.stock < 1 ||
      !Number.isInteger(quantity) ||
      quantity < 1
    ) {
      return false;
    }
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(currentVariant.id)) {
      void (async () => {
        const response = await fetch("/api/cart", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ variantId: currentVariant.id, quantity }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "This piece could not be added.");
        await refreshBackendCart();
        setPanel("bag");
      })().catch((error: unknown) => {
        setCartError(error instanceof Error ? error.message : "This piece could not be added.");
      });
      return true;
    }
    const lineId = `${product.id}:${currentVariant.id}`;
    updateStoreSnapshot((currentState) => {
      const current = currentState.bag;
      const existing = current.find((line) => line.id === lineId);
      const nextQuantity = Math.min(
        currentVariant.stock,
        (existing?.quantity ?? 0) + quantity,
      );
      if (existing) {
        return {
          ...currentState,
          bag: current.map((line) =>
            line.id === lineId ? { ...line, quantity: nextQuantity } : line,
          ),
        };
      }
      return {
        ...currentState,
        bag: [...current, {
          id: lineId,
          productId: product.id,
          variantId: currentVariant.id,
          quantity: nextQuantity,
        }],
      };
    });
    setPanel("bag");
    return true;
  }, [refreshBackendCart, setPanel]);

  const updateBagQuantity = (lineId: string, quantity: number) => {
    updateStoreSnapshot((currentState) => ({
      ...currentState,
      bag: currentState.bag.map((line) => {
        if (line.id !== lineId) return line;
        const product = products.find((item) => item.id === line.productId);
        const variant = product?.variants.find((item) => item.id === line.variantId);
        if (!variant) return line;
        return {
          ...line,
          quantity: Math.max(1, Math.min(variant.stock, Math.floor(quantity))),
        };
      }),
    }));
  };

  const removeFromBag = (lineId: string) => {
    updateStoreSnapshot((current) => ({
      ...current,
      bag: current.bag.filter((line) => line.id !== lineId),
    }));
  };

  const toggleWishlist = (productId: string) => {
    const removing = getStoreSnapshot().wishlist.includes(productId);
    updateStoreSnapshot((current) => ({
      ...current,
      wishlist: removing
        ? current.wishlist.filter((id) => id !== productId)
        : [...current.wishlist, productId],
    }));
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(productId)) {
      void fetch("/api/wishlist", {
        method: removing ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId }),
      }).then(async (response) => {
        if (response.status === 401) return;
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Wishlist could not be updated.");
      }).catch((error: unknown) => {
        setCartError(error instanceof Error ? error.message : "Wishlist could not be updated.");
      });
    }
  };

  const mergeGuestWishlist = useCallback(async () => {
    const localWishlist = getStoreSnapshot().wishlist;
    for (const productId of localWishlist) {
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(productId)) continue;
      const response = await fetch("/api/wishlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId }),
      });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error ?? "Your saved pieces could not be merged.");
      }
    }
    const response = await fetch("/api/wishlist", { cache: "no-store" });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error ?? "Your saved pieces could not be loaded.");
    const savedIds = (result.items ?? []).map((item: { product_id: string }) => item.product_id);
    updateStoreSnapshot((current) => ({
      ...current,
      wishlist: [...new Set([...current.wishlist, ...savedIds])],
    }));
  }, []);

  const updateBackendCartQuantity = useCallback(async (variantId: string, quantity: number) => {
    const response = await fetch("/api/cart", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ variantId, quantity }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error ?? "The bag could not be updated.");
    await refreshBackendCart();
  }, [refreshBackendCart]);

  const contextValue = useMemo(
    () => ({
      bag,
      bagCount,
      wishlist,
      audienceFilter,
      setAudienceFilter,
      panel,
      setPanel,
      addToBag,
      updateBagQuantity,
      removeFromBag,
      toggleWishlist,
      storageError,
      backendCart,
      cartError,
      refreshBackendCart,
      clearBackendCart,
      updateBackendCartQuantity,
      mergeGuestWishlist,
      shippingSettings,
      shippingSettingsError,
    }),
    [bag, bagCount, wishlist, audienceFilter, panel, storageError, backendCart, cartError, refreshBackendCart, clearBackendCart, updateBackendCartQuantity, mergeGuestWishlist, shippingSettings, shippingSettingsError, addToBag],
  );

  return (
    <StorefrontContext.Provider value={contextValue}>
      {children}
      <StorePanel />
    </StorefrontContext.Provider>
  );
}

function StorePanel() {
  const router = useRouter();
  const {
    bag,
    wishlist,
    backendCart,
    cartError,
    mergeGuestWishlist,
    refreshBackendCart,
    clearBackendCart,
    updateBackendCartQuantity,
    shippingSettings,
    shippingSettingsError,
    setAudienceFilter,
    panel,
    setPanel,
    addToBag,
    updateBagQuantity,
    removeFromBag,
    toggleWishlist,
    storageError,
  } = useStorefront();
  const [query, setQuery] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [accountMode, setAccountMode] = useState<AccountMode>("login");
  const [accountUser, setAccountUser] = useState<{
    email: string;
    fullName?: string;
    isAdmin: boolean;
  } | null>(null);
  const [accountSubmitting, setAccountSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error">("success");
  const [showPassword, setShowPassword] = useState(false);
  const [catalogueProducts, setCatalogueProducts] = useState<Product[]>([]);
  const [catalogueLoading, setCatalogueLoading] = useState(true);
  const [catalogueError, setCatalogueError] = useState("");
  const [panelError, setPanelError] = useState("");
  const [customerOrders, setCustomerOrders] = useState<Array<{
    id: string;
    order_number: string;
    status: string;
    payment_method: string;
    total_paisa: number;
    created_at: string;
  }>>([]);
  const [customerOrdersError, setCustomerOrdersError] = useState("");

  useEffect(() => {
    let active = true;
    fetchCatalog()
      .then((items) => {
        if (active) {
          setCatalogueProducts(items);
          setCatalogueError("");
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setCatalogueProducts([]);
          setCatalogueError(error instanceof Error ? error.message : "Published pieces could not be loaded.");
        }
      })
      .finally(() => {
        if (active) setCatalogueLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!panel) return;
    const previousOverflow = document.body.style.overflow;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPanel(null);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [panel, setPanel]);

  useEffect(() => {
    const handleSessionEnded = () => {
      setAccountUser(null);
      setCustomerOrders([]);
      setCustomerOrdersError("");
      setMessage("");
    };
    window.addEventListener("elvaren:session-ended", handleSessionEnded);
    return () => window.removeEventListener("elvaren:session-ended", handleSessionEnded);
  }, []);

  useEffect(() => {
    if (panel !== "account") return;
    let active = true;
    fetch("/api/account/profile")
      .then(async (response) => {
        if (response.status === 401) {
          if (active) {
            setAccountUser(null);
            setCustomerOrders([]);
            setCustomerOrdersError("");
          }
          return;
        }
        const result = await response.json();
        if (!active) return;
        if (!response.ok) {
          setMessageType("error");
          setMessage(result.error ?? "Account services are unavailable.");
          return;
        }
        setAccountUser({
          email: result.profile.email,
          fullName: result.profile.full_name,
          isAdmin: result.isAdmin === true,
        });
        setCustomerOrdersError("");
        void mergeGuestWishlist().catch((error: unknown) => {
          setMessageType("error");
          setMessage(error instanceof Error ? error.message : "Saved pieces could not be synchronized.");
        });
        fetch("/api/orders", { cache: "no-store" })
          .then((ordersResponse) => ordersResponse.json().then((ordersResult) => ({ ordersResponse, ordersResult })))
          .then(({ ordersResponse, ordersResult }) => {
            if (!ordersResponse.ok) {
              throw new Error(ordersResult.error ?? "Your orders could not be loaded.");
            }
            if (active) setCustomerOrders(ordersResult.orders ?? []);
          })
          .catch((error: unknown) => {
            if (active) {
              setCustomerOrdersError(error instanceof Error ? error.message : "Your orders could not be loaded.");
            }
          });
      })
      .catch(() => {
        if (active) {
          setMessageType("error");
          setMessage("Unable to reach account services. Please try again.");
        }
      });
    return () => {
      active = false;
    };
  }, [panel, mergeGuestWishlist]);

  useEffect(() => {
    if (panel !== "wishlist") return;
    let active = true;
    fetch("/api/account/profile", { cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401) {
          if (active) setPanelError("");
          return;
        }
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Your saved pieces could not be loaded.");
        if (active) {
          setPanelError("");
          await mergeGuestWishlist();
        }
      })
      .catch((error: unknown) => {
        if (active) setPanelError(error instanceof Error ? error.message : "Your saved pieces could not be loaded.");
      });
    return () => {
      active = false;
    };
  }, [panel, mergeGuestWishlist]);

  const matchingProducts = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return normalizedQuery
      ? catalogueProducts.filter((product) =>
          `${product.name} ${product.audience} ${product.category}`
            .toLowerCase()
            .includes(normalizedQuery),
        )
      : catalogueProducts.slice(0, 4);
  }, [query, catalogueProducts]);

  const visibleBag = bag.flatMap((line) => {
    const product = products.find((item) => item.id === line.productId);
    const variant = product?.variants.find((item) => item.id === line.variantId);
    return product && variant ? [{ ...line, product, variant }] : [];
  });
  const wishedProducts = catalogueProducts.filter((product) => wishlist.includes(product.id));
  const subtotal = visibleBag.reduce(
    (total, line) => total + line.product.price * line.quantity,
    backendCart.reduce((total, item) => total + item.unit_price_paisa * item.quantity, 0) / 100,
  );
  const freeShippingThreshold = shippingSettings?.free_shipping_threshold_paisa === null
    ? null
    : shippingSettings
      ? shippingSettings.free_shipping_threshold_paisa / 100
      : undefined;
  const qualifiesForFreeShipping =
    freeShippingThreshold !== null &&
    freeShippingThreshold !== undefined &&
    subtotal >= freeShippingThreshold;
  const shippingEstimate = !backendCart.length && !visibleBag.length
    ? 0
    : !shippingSettings
      ? null
      : qualifiesForFreeShipping
        ? 0
        : shippingSettings.shipping_fee_paisa / 100;
  const shippingProgress = freeShippingThreshold === null || freeShippingThreshold === undefined
    ? 0
    : freeShippingThreshold === 0
      ? 100
      : Math.min(100, (subtotal / freeShippingThreshold) * 100);

  if (!panel) return null;

  const closePanel = () => {
    setPanel(null);
    setMessage("");
    setMessageType("success");
  };

  const changeAccountMode = (mode: AccountMode) => {
    setAccountMode(mode);
    setMessage("");
    setMessageType("success");
    setShowPassword(false);
  };

  const submitAccountForm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAccountSubmitting(true);
    setMessage("");
    setMessageType("success");
    const endpoint = accountMode === "register"
      ? "/api/auth/register"
      : accountMode === "reset"
        ? "/api/auth/password-reset"
        : "/api/auth/login";
    const body = accountMode === "register"
      ? { email, password, fullName, phone }
      : accountMode === "reset"
        ? { email }
        : { email, password };

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok) {
        setMessageType("error");
        setMessage(result.error ?? "We could not complete that request.");
        return;
      }

      setMessage(result.message ?? "Request completed.");
      if (accountMode === "login") {
        setAccountUser({
          email: result.user.email,
          isAdmin: result.isAdmin === true,
        });
        setPassword("");
        void refreshBackendCart().catch((error: unknown) => {
          console.error("Could not synchronize the signed-in cart.", error);
        });
        try {
          await mergeGuestWishlist();
        } catch (error) {
          setMessageType("error");
          setMessage(error instanceof Error ? error.message : "Saved pieces could not be synchronized.");
        }
      }
      if (accountMode === "register") {
        setAccountMode("login");
        setPassword("");
      }
    } catch {
      setMessageType("error");
      setMessage("Unable to reach account services. Please try again.");
    } finally {
      setAccountSubmitting(false);
    }
  };

  const logoutFromAccount = async () => {
    setAccountSubmitting(true);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) {
        setMessageType("error");
        setMessage("We could not sign you out. Please try again.");
        return;
      }
      setAccountUser(null);
      setCustomerOrders([]);
      clearBackendCart();
      void refreshBackendCart().catch((error: unknown) => {
        console.error("Could not refresh the guest bag after sign out.", error);
      });
      window.dispatchEvent(new Event("elvaren:session-ended"));
      setPanel(null);
      router.replace("/");
      router.refresh();
    } catch {
      setMessageType("error");
      setMessage("Unable to reach account services. Please try again.");
    } finally {
      setAccountSubmitting(false);
    }
  };

  return (
    <div className="store-panel-root">
      <button
        className="store-panel-backdrop"
        aria-label="Close panel"
        onClick={closePanel}
        type="button"
      />
      <section
        className="store-panel"
        role="dialog"
        aria-modal="true"
        aria-label={
          panel === "bag"
            ? "Shopping bag"
            : panel === "wishlist"
              ? "Wishlist"
              : panel === "search"
                ? "Search"
                : panel === "mobile"
                  ? "Main menu"
                  : "Account"
        }
      >
        <div className="store-panel__header">
          <div>
            <span className="eyebrow">{panel === "mobile" ? "ELVAREN" : "THE ELVAREN EDIT"}</span>
            <h2 className="store-panel__title">
              {panel === "bag"
                ? "Your bag"
                : panel === "wishlist"
                  ? "Saved pieces"
                  : panel === "search"
                    ? "Find something"
                    : panel === "mobile"
                      ? "Explore"
                      : panel === "account" && accountMode === "register"
                        ? "Create your account"
                        : panel === "account" && accountMode === "reset"
                          ? "Reset your password"
                          : "Your account"}
            </h2>
          </div>
          <button className="icon-button" aria-label="Close panel" onClick={closePanel} type="button">
            <X size={20} strokeWidth={1.5} />
          </button>
        </div>

        {panel === "mobile" && (
          <nav className="mobile-panel-nav" aria-label="Mobile navigation">
            {mobileLinks.map((link) => (
              <Link
                className="mobile-panel-nav__link"
                href={link.href}
                key={link.label}
                onClick={() => {
                  if (link.filter) setAudienceFilter(link.filter);
                  closePanel();
                }}
              >
                {link.label}
                <ArrowRight size={17} strokeWidth={1.5} />
              </Link>
            ))}
            <button
              className="mobile-panel-nav__link mobile-panel-nav__account"
              onClick={() => {
                changeAccountMode("login");
                setPanel("account");
              }}
              type="button"
            >
              Sign in / create account
              <UserRound aria-hidden="true" size={17} strokeWidth={1.5} />
            </button>
          </nav>
        )}

        {panel === "search" && (
          <div className="store-panel__content">
            <label className="search-field">
              <Search size={18} strokeWidth={1.5} />
              <input
                autoFocus
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search unstitched suits, occasionwear..."
                value={query}
              />
            </label>
            <p className="panel-caption">{query ? "SEARCH RESULTS" : "A FEW THINGS WE LOVE"}</p>
            <div className="search-results">
              {catalogueLoading ? (
                <p className="catalog-inline-state" role="status">Loading published pieces…</p>
              ) : catalogueError ? (
                <p className="catalog-inline-error" role="alert">{catalogueError}</p>
              ) : matchingProducts.length ? (
                matchingProducts.map((product) => (
                  <Link
                    className="search-result"
                    href={`/products/${product.slug}`}
                    key={product.id}
                    onClick={closePanel}
                  >
                    <span>{product.name}</span>
                    <span>{formatPrice(product.price)}</span>
                  </Link>
                ))
              ) : panelError ? (
                <p className="form-message" role="alert">{panelError}</p>
              ) : (
                <p className="empty-note">No pieces found. Try “suit” or “blazer”.</p>
              )}
            </div>
          </div>
        )}

        {panel === "bag" && (
          <div className="store-panel__content">
            {visibleBag.length || backendCart.length ? (
              <>
                <div className="panel-product-list">
                  {visibleBag.map(({ id, product, variant, quantity }) => (
                    <div className="panel-product" key={id}>
                      <div className="panel-product__image">
                        <Image
                          src={getProductImage(product).src}
                          alt={getProductImage(product).alt}
                          fill
                          sizes="88px"
                        />
                      </div>
                      <div className="panel-product__details">
                        <strong><Link href={`/products/${product.slug}`}>{product.name}</Link></strong>
                        <span>Size {variant.size} · {variant.colour}</span>
                        <span>{formatPrice(product.price * quantity)}</span>
                        <div className="cart-quantity">
                          <button
                            aria-label={`Decrease ${product.name} quantity`}
                            disabled={quantity <= 1}
                            onClick={() => updateBagQuantity(id, quantity - 1)}
                            type="button"
                          >
                            <Minus size={13} />
                          </button>
                          <span aria-live="polite">{quantity}</span>
                          <button
                            aria-label={`Increase ${product.name} quantity`}
                            disabled={quantity >= variant.stock}
                            onClick={() => updateBagQuantity(id, quantity + 1)}
                            type="button"
                          >
                            <Plus size={13} />
                          </button>
                        </div>
                      </div>
                      <button
                        className="text-button"
                        onClick={() => removeFromBag(id)}
                        type="button"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                  {backendCart.map((item) => (
                    <div className="panel-product" key={item.variant_id}>
                      <div className="panel-product__image">
                        <Image
                          src={item.image_url ?? "/elvaren-logo.png"}
                          alt={item.product_name}
                          fill
                          sizes="88px"
                          unoptimized={Boolean(item.image_url)}
                        />
                      </div>
                      <div className="panel-product__details">
                        <strong><Link href={`/products/${item.product_slug}`}>{item.product_name}</Link></strong>
                        <span>Size {item.size}{item.colour ? ` · ${item.colour}` : ""}</span>
                        <span>{formatPrice((item.unit_price_paisa * item.quantity) / 100)}</span>
                        <div className="cart-quantity">
                          <button
                            aria-label={`Decrease ${item.product_name} quantity`}
                            disabled={item.quantity <= 1}
                            onClick={() => void updateBackendCartQuantity(item.variant_id, item.quantity - 1).catch((error: unknown) => setPanelError(error instanceof Error ? error.message : "The bag could not be updated."))}
                            type="button"
                          >
                            <Minus size={13} />
                          </button>
                          <span aria-live="polite">{item.quantity}</span>
                          <button
                            aria-label={`Increase ${item.product_name} quantity`}
                            disabled={!item.in_stock || item.quantity >= Math.min(item.available_quantity, 99)}
                            onClick={() => void updateBackendCartQuantity(item.variant_id, item.quantity + 1).catch((error: unknown) => setPanelError(error instanceof Error ? error.message : "The bag could not be updated."))}
                            type="button"
                          >
                            <Plus size={13} />
                          </button>
                        </div>
                      </div>
                      <button
                        className="text-button"
                        onClick={() => void updateBackendCartQuantity(item.variant_id, 0).catch((error: unknown) => setPanelError(error instanceof Error ? error.message : "The item could not be removed."))}
                        type="button"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
                <div className="bag-total">
                  <span>Subtotal</span>
                  <strong>{formatPrice(subtotal)}</strong>
                </div>
                <div className="shipping-progress">
                  <p>
                    {shippingSettingsError
                      ? "Shipping is currently unavailable. Your final shipping charge is calculated at checkout."
                      : freeShippingThreshold === null
                        ? "Standard shipping applies to all orders."
                        : freeShippingThreshold === undefined
                          ? "Loading shipping details…"
                          : qualifiesForFreeShipping
                            ? "Your order qualifies for complimentary shipping."
                            : `${formatPrice(freeShippingThreshold - subtotal)} away from complimentary shipping.`}
                  </p>
                  {freeShippingThreshold !== null && freeShippingThreshold !== undefined && (
                    <div
                      aria-label={`${Math.round(shippingProgress)}% of the way to complimentary shipping`}
                      className="shipping-progress__track"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(shippingProgress)}
                    >
                      <span style={{ width: `${shippingProgress}%` }} />
                    </div>
                  )}
                </div>
                <div className="bag-total bag-total--shipping">
                  <span>Shipping estimate</span>
                  <strong>{shippingEstimate === null ? "Unavailable" : shippingEstimate ? formatPrice(shippingEstimate) : "Complimentary"}</strong>
                </div>
                <div className="bag-total bag-total--grand">
                  <span>Estimated total</span>
                  <strong>{shippingEstimate === null ? "Unavailable" : formatPrice(subtotal + shippingEstimate)}</strong>
                </div>
                <Link className="button button--dark button--full" href="/checkout" onClick={closePanel}>
                  Continue to checkout <ArrowRight size={15} />
                </Link>
                <p className="panel-caption">
                  Secure checkout · Payment options are shown when you place your order.
                </p>
                {shippingSettingsError && <p className="form-message" role="status">Shipping will be confirmed by the server at checkout.</p>}
                {(cartError || panelError) && <p className="form-message" role="alert">{panelError || cartError}</p>}
              </>
            ) : (
              <div className="empty-state">
                <ShoppingBag size={26} strokeWidth={1.3} />
                <h3>Your bag is empty.</h3>
                <p>Discover considered pieces for every occasion.</p>
                <Link className="text-link" href="/shop" onClick={closePanel}>
                  Explore the collection <ArrowRight size={15} />
                </Link>
              </div>
            )}
            {storageError && <p className="form-message" role="status">{storageError}</p>}
          </div>
        )}

        {panel === "wishlist" && (
          <div className="store-panel__content">
            {catalogueLoading ? (
              <p className="catalog-inline-state" role="status">Loading saved pieces…</p>
            ) : catalogueError ? (
              <p className="catalog-inline-error" role="alert">{catalogueError}</p>
            ) : panelError ? (
              <p className="form-message" role="alert">{panelError}</p>
            ) : wishedProducts.length ? (
              <div className="panel-product-list">
                {wishedProducts.map((product) => (
                  <div className="panel-product" key={product.id}>
                    <div className="panel-product__image">
                      <Image
                        src={getProductImage(product).src}
                        alt={getProductImage(product).alt}
                        fill
                        sizes="88px"
                      />
                    </div>
                    <div className="panel-product__details">
                      <strong><Link href={`/products/${product.slug}`}>{product.name}</Link></strong>
                      <span>{product.audience} · {product.category}</span>
                      <span>{formatPrice(product.price)}</span>
                      <button
                        className="text-button"
                        disabled={!getAvailableVariants(product).length}
                        onClick={() => {
                          const variant = getAvailableVariants(product)[0];
                          if (variant) {
                            addToBag(product, variant);
                            toggleWishlist(product.id);
                          }
                        }}
                        type="button"
                      >
                        Add to bag
                      </button>
                    </div>
                    <button
                      className="text-button"
                      onClick={() => toggleWishlist(product.id)}
                      type="button"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <Heart size={26} strokeWidth={1.3} />
                <h3>Your wishlist is empty.</h3>
                <p>Save your favourites and return to them whenever you wish.</p>
                <Link className="text-link" href="/shop" onClick={closePanel}>
                  Discover the collection <ArrowRight size={15} />
                </Link>
              </div>
            )}
            {cartError && <p className="form-message" role="alert">{cartError}</p>}
            {storageError && <p className="form-message" role="status">{storageError}</p>}
          </div>
        )}

        {panel === "account" && (
          <div className="store-panel__content account-panel">
            {accountUser ? (
              <>
                <p className="account-panel__welcome">
                  Welcome{accountUser.fullName ? `, ${accountUser.fullName}` : ""}. You’re signed in as {accountUser.email}.
                </p>
                {accountUser.isAdmin && (
                  <Link className="button button--dark button--full" href="/admin" onClick={closePanel}>
                    Open admin dashboard <ArrowRight size={15} />
                  </Link>
                )}
                <Link className="admin-outline-button" href="/account" onClick={closePanel}>
                  Customer dashboard <ArrowRight size={14} />
                </Link>
                <div className="customer-orders">
                  <div className="customer-orders__heading">
                    <span className="eyebrow">CUSTOMER DASHBOARD</span>
                    <strong>My orders</strong>
                  </div>
                  {customerOrders.length ? (
                    customerOrders.map((order) => (
                      <article className="customer-order" key={order.id}>
                        <div>
                          <strong>{order.order_number}</strong>
                          <span>{new Date(order.created_at).toLocaleDateString("en-PK")}</span>
                        </div>
                        <div>
                          <span>{order.status.replaceAll("_", " ")}</span>
                          <strong>{formatPrice(order.total_paisa / 100)}</strong>
                        </div>
                      </article>
                    ))
                  ) : customerOrdersError ? (
                    <p className="form-message" role="alert">{customerOrdersError}</p>
                  ) : (
                    <p className="panel-caption">You have not placed any orders yet.</p>
                  )}
                </div>
                <button
                  className="button button--dark button--full"
                  disabled={accountSubmitting}
                  onClick={logoutFromAccount}
                  type="button"
                >
                  {accountSubmitting ? "Signing out…" : "Sign out"}
                </button>
              </>
            ) : (
              <>
                <p>
                  {accountMode === "register"
                    ? "Join ELVAREN to keep your orders and delivery details together."
                    : accountMode === "reset"
                      ? "Enter your email and we’ll send a secure password reset link if an account exists."
                      : "Sign in to see your orders, saved pieces and delivery details."}
                </p>
                {accountMode !== "reset" ? (
                  <div aria-label="Account options" className="account-panel__tabs" role="group">
                    <button
                      aria-pressed={accountMode === "login"}
                      className={accountMode === "login" ? "is-active" : ""}
                      onClick={() => changeAccountMode("login")}
                      type="button"
                    >
                      Sign in
                    </button>
                    <button
                      aria-pressed={accountMode === "register"}
                      className={accountMode === "register" ? "is-active" : ""}
                      onClick={() => changeAccountMode("register")}
                      type="button"
                    >
                      Create account
                    </button>
                  </div>
                ) : (
                  <button
                    className="text-button account-panel__back"
                    onClick={() => changeAccountMode("login")}
                    type="button"
                  >
                    <ArrowRight aria-hidden="true" size={13} />
                    Back to sign in
                  </button>
                )}
                <form onSubmit={submitAccountForm}>
                  {accountMode === "register" && (
                    <>
                      <label className="form-label" htmlFor="account-name">Full name</label>
                      <input
                        autoComplete="name"
                        className="newsletter-input"
                        id="account-name"
                        onChange={(event) => setFullName(event.target.value)}
                        required
                        value={fullName}
                      />
                      <label className="form-label" htmlFor="account-phone">Pakistani mobile number</label>
                      <input
                        autoComplete="tel"
                        className="newsletter-input"
                        id="account-phone"
                        onChange={(event) => setPhone(event.target.value)}
                        placeholder="03XXXXXXXXX or +923XXXXXXXXX"
                        required
                        type="tel"
                        value={phone}
                      />
                    </>
                  )}
                  <label className="form-label" htmlFor="account-email">Email address</label>
                  <input
                    autoComplete="email"
                    autoCapitalize="none"
                    className="newsletter-input"
                    id="account-email"
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    required
                    type="email"
                    value={email}
                  />
                  {accountMode !== "reset" && (
                    <div className="account-password-field">
                      <label className="form-label" htmlFor="account-password">Password</label>
                      <div className="account-password-field__control">
                        <input
                          autoComplete={accountMode === "register" ? "new-password" : "current-password"}
                          className="newsletter-input"
                          id="account-password"
                          minLength={accountMode === "register" ? 10 : 1}
                          onChange={(event) => setPassword(event.target.value)}
                          required
                          type={showPassword ? "text" : "password"}
                          value={password}
                        />
                        <button
                          aria-label={showPassword ? "Hide password" : "Show password"}
                          className="account-password-field__toggle"
                          onClick={() => setShowPassword((visible) => !visible)}
                          type="button"
                        >
                          {showPassword ? <EyeOff aria-hidden="true" size={16} /> : <Eye aria-hidden="true" size={16} />}
                        </button>
                      </div>
                      {accountMode === "register" && (
                        <span className="account-password-field__hint">Use at least 10 characters.</span>
                      )}
                    </div>
                  )}
                  <button className="button button--dark button--full" disabled={accountSubmitting} type="submit">
                    {accountSubmitting
                      ? "Please wait…"
                      : accountMode === "register"
                        ? "Create account"
                        : accountMode === "reset"
                          ? "Send reset link"
                          : "Sign in"}
                    {!accountSubmitting && <ArrowRight size={15} />}
                  </button>
                </form>
                {accountMode === "login" && (
                  <button
                    className="text-button account-panel__forgot"
                    onClick={() => changeAccountMode("reset")}
                    type="button"
                  >
                    Forgot password?
                  </button>
                )}
              </>
            )}
            {message && (
              <p className={`form-message${messageType === "error" ? " form-message--error" : ""}`} role={messageType === "error" ? "alert" : "status"}>
                {message}
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
