"use client";

import Image from "next/image";
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { ArrowRight, Heart, Search, ShoppingBag, X } from "lucide-react";
import { products, type AudienceFilter, type Product } from "@/data/products";
import { formatPrice } from "@/lib/format-price";
import { createContext, useContext } from "react";

type PanelName = "bag" | "wishlist" | "search" | "account" | "mobile" | null;
type BagEntry = { quantity: number; sizes: Record<string, number> };
type StorefrontContextValue = {
  bag: Record<string, BagEntry>;
  bagCount: number;
  wishlist: string[];
  audienceFilter: AudienceFilter;
  setAudienceFilter: (filter: AudienceFilter) => void;
  panel: PanelName;
  setPanel: (panel: PanelName) => void;
  addToBag: (product: Product, size: string) => void;
  removeFromBag: (productId: string) => void;
  toggleWishlist: (productId: string) => void;
};

const mobileLinks: { label: string; href: string; filter?: AudienceFilter }[] = [
  { label: "Men", href: "#new-arrivals", filter: "Men" },
  { label: "Women", href: "#new-arrivals", filter: "Women" },
  { label: "Kids", href: "#new-arrivals", filter: "Kids" },
  { label: "New arrivals", href: "#new-arrivals", filter: "All" },
  { label: "Collections", href: "#collections" },
];

const StorefrontContext = createContext<StorefrontContextValue | null>(null);

export function useStorefront() {
  const context = useContext(StorefrontContext);
  if (!context) {
    throw new Error("useStorefront must be used within StorefrontProvider.");
  }
  return context;
}

export function StorefrontProvider({ children }: { children: ReactNode }) {
  const [bag, setBag] = useState<Record<string, BagEntry>>({});
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [audienceFilter, setAudienceFilter] = useState<AudienceFilter>("All");
  const [panel, setPanel] = useState<PanelName>(null);
  const bagCount = Object.values(bag).reduce((total, entry) => total + entry.quantity, 0);

  const addToBag = (product: Product, size: string) => {
    setBag((current) => {
      const currentEntry = current[product.id] ?? { quantity: 0, sizes: {} };
      return {
        ...current,
        [product.id]: {
          quantity: currentEntry.quantity + 1,
          sizes: {
            ...currentEntry.sizes,
            [size]: (currentEntry.sizes[size] ?? 0) + 1,
          },
        },
      };
    });
    setPanel("bag");
  };

  const removeFromBag = (productId: string) => {
    setBag((current) => {
      const next = { ...current };
      delete next[productId];
      return next;
    });
  };

  const toggleWishlist = (productId: string) => {
    setWishlist((current) =>
      current.includes(productId)
        ? current.filter((id) => id !== productId)
        : [...current, productId],
    );
  };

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
      removeFromBag,
      toggleWishlist,
    }),
    [bag, bagCount, wishlist, audienceFilter, panel],
  );

  return (
    <StorefrontContext.Provider value={contextValue}>
      {children}
      <StorePanel />
    </StorefrontContext.Provider>
  );
}

function StorePanel() {
  const {
    bag,
    wishlist,
    setAudienceFilter,
    panel,
    setPanel,
    removeFromBag,
    toggleWishlist,
  } = useStorefront();
  const [query, setQuery] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");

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
  const matchingProducts = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return normalizedQuery
      ? products.filter((product) =>
          `${product.name} ${product.audience} ${product.category}`
            .toLowerCase()
            .includes(normalizedQuery),
        )
      : products.slice(0, 4);
  }, [query]);

  const visibleBag = Object.entries(bag)
    .map(([id, entry]) => ({
      product: products.find((item) => item.id === id),
      ...entry,
    }))
    .filter((item): item is { product: Product; quantity: number; sizes: Record<string, number> } => !!item.product);
  const wishedProducts = products.filter((product) => wishlist.includes(product.id));

  if (!panel) return null;

  const closePanel = () => {
    setPanel(null);
    setMessage("");
  };

  const submitAccountNotice = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!email.trim()) return;
    setMessage("Account services are not connected in this preview. Your email has not been sent.");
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
              <a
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
              </a>
            ))}
          </nav>
        )}

        {panel === "search" && (
          <div className="store-panel__content">
            <label className="search-field">
              <Search size={18} strokeWidth={1.5} />
              <input
                autoFocus
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search suits, tailoring, occasion..."
                value={query}
              />
            </label>
            <p className="panel-caption">{query ? "SEARCH RESULTS" : "A FEW THINGS WE LOVE"}</p>
            <div className="search-results">
              {matchingProducts.length ? (
                matchingProducts.map((product) => (
                  <a
                    className="search-result"
                    href="#new-arrivals"
                    key={product.id}
                    onClick={closePanel}
                  >
                    <span>{product.name}</span>
                    <span>{formatPrice(product.price)}</span>
                  </a>
                ))
              ) : (
                <p className="empty-note">No pieces found. Try “suit” or “blazer”.</p>
              )}
            </div>
          </div>
        )}

        {panel === "bag" && (
          <div className="store-panel__content">
            {visibleBag.length ? (
              <>
                <div className="panel-product-list">
                  {visibleBag.map(({ product, quantity, sizes }) => (
                    <div className="panel-product" key={product.id}>
                      <div className="panel-product__image">
                        <Image src={product.image} alt="" fill sizes="88px" />
                      </div>
                      <div className="panel-product__details">
                        <strong>{product.name}</strong>
                        <span>
                          {Object.entries(sizes)
                            .map(([size, count]) => `${size} × ${count}`)
                            .join(" · ")}
                        </span>
                        <span>{formatPrice(product.price * quantity)}</span>
                      </div>
                      <button
                        className="text-button"
                        onClick={() => removeFromBag(product.id)}
                        type="button"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
                <div className="bag-total">
                  <span>Subtotal</span>
                  <strong>
                    {formatPrice(
                      visibleBag.reduce((total, item) => total + item.product.price * item.quantity, 0),
                    )}
                  </strong>
                </div>
                <p className="panel-caption">
                  Shipping and taxes are calculated at checkout. Checkout is not connected in this preview.
                </p>
              </>
            ) : (
              <div className="empty-state">
                <ShoppingBag size={26} strokeWidth={1.3} />
                <h3>Your bag is taking a moment.</h3>
                <p>Discover considered pieces for every occasion.</p>
                <a className="text-link" href="#new-arrivals" onClick={closePanel}>
                  Explore new arrivals <ArrowRight size={15} />
                </a>
              </div>
            )}
          </div>
        )}

        {panel === "wishlist" && (
          <div className="store-panel__content">
            {wishedProducts.length ? (
              <div className="panel-product-list">
                {wishedProducts.map((product) => (
                  <div className="panel-product" key={product.id}>
                    <div className="panel-product__image">
                      <Image src={product.image} alt="" fill sizes="88px" />
                    </div>
                    <div className="panel-product__details">
                      <strong>{product.name}</strong>
                      <span>{product.audience} · {product.category}</span>
                      <span>{formatPrice(product.price)}</span>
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
                <h3>A place for pieces you love.</h3>
                <p>Save your favourites and return to them whenever you wish.</p>
                <a className="text-link" href="#new-arrivals" onClick={closePanel}>
                  Discover the collection <ArrowRight size={15} />
                </a>
              </div>
            )}
          </div>
        )}

        {panel === "account" && (
          <div className="store-panel__content account-panel">
            <p>
              A personal space for your orders, saved pieces and made-to-measure appointments.
            </p>
            <form onSubmit={submitAccountNotice}>
              <label className="form-label" htmlFor="account-email">
                Email address
              </label>
              <input
                className="newsletter-input"
                id="account-email"
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                required
                type="email"
                value={email}
              />
              <button className="button button--dark button--full" type="submit">
                Continue <ArrowRight size={15} />
              </button>
            </form>
            {message && (
              <p className="form-message" role="status">
                {message}
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
