"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Heart, Menu, Search, ShoppingBag, UserRound } from "lucide-react";
import { useStorefront } from "@/components/storefront-provider";
import type { AudienceFilter } from "@/data/products";

const links: { label: string; href: string; filter?: AudienceFilter }[] = [
  { label: "Men", href: "#new-arrivals", filter: "Men" },
  { label: "Women", href: "#new-arrivals", filter: "Women" },
  { label: "Kids", href: "#new-arrivals", filter: "Kids" },
  { label: "New arrivals", href: "#new-arrivals", filter: "All" },
  { label: "Collections", href: "#collections" },
];

export function Navbar() {
  const { bagCount, wishlist, setPanel, setAudienceFilter } = useStorefront();
  const [isScrolled, setIsScrolled] = useState(false);
  const bagCountLabel = bagCount === 1 ? "item" : "items";
  const wishlistCountLabel = wishlist.length === 1 ? "item" : "items";

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 24);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header className={`site-header${isScrolled ? " site-header--scrolled" : ""}`}>
      <div className="site-header__inner">
        <button
          aria-label="Open menu"
          className="icon-button mobile-menu-button"
          onClick={() => setPanel("mobile")}
          type="button"
        >
          <Menu size={21} strokeWidth={1.4} />
        </button>
        <a aria-label="ELVAREN home" className="brand-lockup" href="#home">
          <Image
            alt=""
            className="brand-lockup__image"
            height={650}
            priority
            sizes="150px"
            src="/elvaren-logo.png"
            width={1270}
          />
        </a>
        <nav aria-label="Main navigation" className="desktop-nav">
          {links.map((link) => (
            <a
              href={link.href}
              key={link.label}
              onClick={() => {
                if (link.filter) setAudienceFilter(link.filter);
              }}
            >
              {link.label}
            </a>
          ))}
        </nav>
        <div className="header-actions">
          <button
            aria-label="Search"
            className="icon-button"
            onClick={() => setPanel("search")}
            type="button"
          >
            <Search size={19} strokeWidth={1.5} />
          </button>
          <button
            aria-label="Account"
            className="icon-button header-account"
            onClick={() => setPanel("account")}
            type="button"
          >
            <UserRound size={19} strokeWidth={1.5} />
          </button>
          <button
            aria-label={`Wishlist, ${wishlist.length} ${wishlistCountLabel}`}
            className="icon-button header-wishlist"
            onClick={() => setPanel("wishlist")}
            type="button"
          >
            <Heart size={19} strokeWidth={1.5} />
            {wishlist.length > 0 && <span className="icon-count">{wishlist.length}</span>}
          </button>
          <button
            aria-label={`Shopping bag, ${bagCount} ${bagCountLabel}`}
            className="icon-button"
            onClick={() => setPanel("bag")}
            type="button"
          >
            <ShoppingBag size={19} strokeWidth={1.5} />
            <span className="icon-count">{bagCount}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
