import Image from "next/image";
import { ArrowRight, Check } from "lucide-react";
import { AnnouncementBar } from "@/components/announcement-bar";
import { CategoryCard } from "@/components/category-card";
import { CollectionLink } from "@/components/collection-link";
import { Footer } from "@/components/footer";
import { Hero } from "@/components/hero";
import { Navbar } from "@/components/navbar";
import { Newsletter } from "@/components/newsletter";
import { ProductShowcase } from "@/components/product-showcase";
import { SectionHeading } from "@/components/section-heading";
import { StorefrontProvider } from "@/components/storefront-provider";

const categories = [
  {
    id: "men",
    audience: "Men" as const,
    title: "Men",
    image: "/men-collection.png",
    href: "#new-arrivals",
  },
  {
    id: "women",
    audience: "Women" as const,
    title: "Women",
    image: "/women-collection.png",
    href: "#new-arrivals",
  },
  {
    id: "kids",
    audience: "Kids" as const,
    title: "Kids",
    image: "/kids-collection.png",
    href: "#new-arrivals",
  },
];

const promises = [
  {
    number: "I",
    title: "Premium quality",
    detail: "Natural fibers and considered cloth, chosen for a beautiful, lasting feel.",
  },
  {
    number: "II",
    title: "Modern tailoring",
    detail: "Clean lines and considered proportions, made to move with the moment.",
  },
  {
    number: "III",
    title: "Elegant designs",
    detail: "Quiet details and assured silhouettes that feel right for the occasion.",
  },
  {
    number: "IV",
    title: "Customer satisfaction",
    detail: "Thoughtful customer care that stays with you from first fitting to aftercare.",
  },
];

export default function Home() {
  return (
    <StorefrontProvider>
      <AnnouncementBar />
      <Navbar />
      <main>
        <Hero />

        <section aria-labelledby="categories-title" className="category-section section-pad" id="categories">
          <div className="section-intro-row">
            <SectionHeading
              description="Modern heirlooms for every chapter, and every member of the family."
              eyebrow="THE ELVAREN WARDROBE"
              titleId="categories-title"
              title="Dressed for your story."
            />
            <CollectionLink className="text-link section-intro-link" href="#new-arrivals">
              Explore all collections <ArrowRight size={15} strokeWidth={1.4} />
            </CollectionLink>
          </div>
          <div className="category-grid">
            {categories.map((category) => (
              <CategoryCard key={category.id} {...category} />
            ))}
          </div>
        </section>

        <ProductShowcase />

        <section aria-labelledby="story-title" className="story-section" id="about">
          <div className="story-section__visual">
            <Image
              alt="A carefully tailored look, captured in warm evening light"
              className="story-section__image"
              fill
              sizes="(max-width: 800px) 100vw, 50vw"
              src="https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=1300&q=85"
            />
            <span className="story-section__image-label">THE ELVAREN POINT OF VIEW</span>
          </div>
          <div className="story-section__copy">
            <span className="eyebrow">A HOUSE BUILT ON PRESENCE</span>
            <h2 id="story-title">The finest details are the ones <em>you feel.</em></h2>
            <p>
              ELVAREN began with a simple belief: the clothes we choose can change the way a moment
              feels. We bring a modern point of view to the enduring art of tailoring—balancing
              beautiful materials, quiet detail and a fit that feels entirely your own.
            </p>
            <p>
              Designed for the days you remember, and the everyday made a little more meaningful.
            </p>
            <a className="text-link story-section__link" href="#craft">
              The ELVAREN standard <ArrowRight size={15} strokeWidth={1.4} />
            </a>
            <span className="story-section__signature">With intention, ELVAREN</span>
          </div>
        </section>

        <section aria-labelledby="craft-title" className="craft-section section-pad" id="craft">
          <div className="craft-section__intro">
            <SectionHeading
              align="center"
              description="The standards behind every piece, and the feeling that stays with you."
              eyebrow="THE ELVAREN STANDARD"
              titleId="craft-title"
              title="Quietly exceptional."
            />
          </div>
          <div className="promise-grid">
            {promises.map((promise) => (
              <article className="promise-card" key={promise.number}>
                <span className="promise-card__number">{promise.number}</span>
                <span aria-hidden="true" className="promise-card__rule" />
                <h3>{promise.title}</h3>
                <p>{promise.detail}</p>
                <Check aria-hidden="true" className="promise-card__check" size={16} strokeWidth={1.4} />
              </article>
            ))}
          </div>
        </section>

        <Newsletter />
      </main>
      <Footer />
    </StorefrontProvider>
  );
}
