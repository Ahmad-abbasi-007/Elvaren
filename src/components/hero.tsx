import Image from "next/image";
import { CollectionLink } from "@/components/collection-link";

export function Hero() {
  return (
    <section aria-label="ELVAREN family collection campaign" className="hero" id="home">
      <CollectionLink className="hero__poster-link" href="/shop">
        <Image
          alt="ELVAREN family collection campaign featuring men’s, women’s and children’s occasionwear."
          className="hero__poster"
          height={1024}
          priority
          sizes="100vw"
          src="/elvaren-family-poster.png"
          width={1536}
        />
        <span aria-hidden="true" className="hero__poster-tagline">UNSTITCHED SUITS</span>
      </CollectionLink>
    </section>
  );
}
