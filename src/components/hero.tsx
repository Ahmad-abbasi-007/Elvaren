"use client";

import Image from "next/image";
import dynamic from "next/dynamic";
import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowRight } from "lucide-react";
import { useStorefront } from "@/components/storefront-provider";

const HeroScene = dynamic(
  () => import("@/components/hero-scene").then((module) => module.HeroScene),
  { ssr: false },
);

export function Hero() {
  const { setAudienceFilter } = useStorefront();
  const heroRef = useRef<HTMLElement>(null);
  const [showScene, setShowScene] = useState(false);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (shouldReduceMotion || !heroRef.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShowScene(true);
          observer.disconnect();
        }
      },
      { rootMargin: "120px" },
    );
    observer.observe(heroRef.current);
    return () => observer.disconnect();
  }, [shouldReduceMotion]);

  return (
    <section aria-labelledby="hero-title" className="hero" id="home" ref={heroRef}>
      <Image
        alt=""
        className="hero__image"
        fill
        priority
        sizes="100vw"
        src="https://images.unsplash.com/photo-1617137968427-85924c800a22?auto=format&fit=crop&w=2400&q=90"
      />
      <div className="hero__veil" />
      <div className="hero__grain" />
      <div className="hero__content">
        <motion.span
          animate={{ opacity: 1, y: 0 }}
          className="eyebrow hero__eyebrow"
          initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
          transition={{ duration: 0.7, delay: 0.12 }}
        >
          THE ART OF ARRIVING
        </motion.span>
        <motion.h1
          animate={{ opacity: 1, y: 0 }}
          id="hero-title"
          initial={shouldReduceMotion ? false : { opacity: 0, y: 24 }}
          transition={{ duration: 0.9, delay: 0.2 }}
        >
          A presence
          <br />
          <em>all your own.</em>
        </motion.h1>
        <motion.p
          animate={{ opacity: 1, y: 0 }}
          initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
          transition={{ duration: 0.7, delay: 0.42 }}
        >
          TAILORED FOR EVERY OCCASION
        </motion.p>
        <motion.div
          animate={{ opacity: 1, y: 0 }}
          className="hero__actions"
          initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
          transition={{ duration: 0.7, delay: 0.55 }}
        >
          <a
            className="button button--gold"
            href="#new-arrivals"
            onClick={() => setAudienceFilter("Men")}
          >
            Shop men <ArrowRight size={15} strokeWidth={1.5} />
          </a>
          <a
            className="button button--outline-light"
            href="#new-arrivals"
            onClick={() => setAudienceFilter("Women")}
          >
            Shop women <ArrowRight size={15} strokeWidth={1.5} />
          </a>
        </motion.div>
        <div className="hero__signature">
          <span className="hero__signature-line" />
          <span>Made for the moments that matter</span>
        </div>
      </div>
      <div className="hero__art" aria-hidden="true">
        <div className="hero__art-fallback" />
        {showScene && (
          <div className="hero__scene">
            <HeroScene />
          </div>
        )}
        <span className="hero__art-caption">THE ELVAREN SIGNATURE · EST. 2018</span>
      </div>
      <a aria-label="Scroll to discover" className="hero__scroll" href="#categories">
        <span>SCROLL TO DISCOVER</span>
        <ArrowDown size={14} strokeWidth={1.3} />
      </a>
      <span className="hero__index">01 — 04</span>
    </section>
  );
}
