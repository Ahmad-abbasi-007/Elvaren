import Image from "next/image";
import { CollectionLink } from "@/components/collection-link";

export function Hero() {
  return (
    <section aria-label="ELVAREN family collection campaign" className="hero" id="home">
      <CollectionLink className="hero__poster-link" href="#new-arrivals">
        <Image
          alt="ELVAREN family campaign: a father, mother and two children dressed in black and gold occasionwear, with a Shop Now message."
          className="hero__poster"
          height={1024}
          priority
          sizes="100vw"
          src="/elvaren-family-poster.png"
          width={1536}
        />
      </CollectionLink>
    </section>
  );
}
