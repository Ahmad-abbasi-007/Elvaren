"use client";

import { useEffect, useState } from "react";
import type { ActivePromotion } from "@/lib/promotions";

export function AnnouncementBar() {
  const [promotion, setPromotion] = useState<ActivePromotion | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/store-settings/promotion", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "The current promotion could not be loaded.");
        if (active) setPromotion(result.promotion ?? null);
      })
      .catch((error: unknown) => {
        console.error("[storefront] Could not load the current promotion", error);
      });
    return () => {
      active = false;
    };
  }, []);

  const message = promotion
    ? `${promotion.title} · ${promotion.discount_percent}% OFF · Ends ${new Intl.DateTimeFormat("en-PK", {
        day: "numeric",
        month: "short",
      }).format(new Date(promotion.ends_at))}`
    : "Premium unstitched suits for men, women & kids · 15-day returns";

  return (
    <div aria-label={promotion ? "Current store promotion" : "Store information"} className="announcement-bar">
      <p className="announcement-bar__message">{message}</p>
    </div>
  );
}
