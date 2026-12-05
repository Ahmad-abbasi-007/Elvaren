import type { Metadata } from "next";
import Link from "next/link";
import { StorefrontShell } from "@/components/storefront-shell";

export const metadata: Metadata = {
  title: "About Us — ELVAREN",
  description:
    "Discover ELVAREN's quality unstitched suits for men, women and children, plus our 15-day return policy.",
};

const collections = [
  {
    title: "Men",
    description: "Unstitched shalwar kameez, everyday essentials and occasionwear.",
  },
  {
    title: "Women",
    description: "Unstitched two- and three-piece suits, from easy everyday prints to festive designs.",
  },
  {
    title: "Children",
    description: "Comfortable, occasion-ready unstitched suits for little ones and family celebrations.",
  },
];

export default function AboutPage() {
  return (
    <StorefrontShell>
      <main className="about-page">
        <section aria-labelledby="about-title" className="about-intro section-pad">
          <span className="eyebrow">THE ELVAREN PROMISE</span>
          <h1 id="about-title">Quality you can feel. Style that feels like you.</h1>
          <p>
            ELVAREN brings together thoughtfully selected fabrics, refined prints and
            carefully finished details for the moments that matter and the days in between.
            We offer unstitched suits so you can choose the fit and finish that feel right
            for you.
          </p>
          <Link className="text-link" href="/shop">Explore the collections</Link>
        </section>

        <section aria-label="Our collections" className="about-collections section-pad">
          {collections.map((collection) => (
            <article className="about-collection" key={collection.title}>
              <span className="eyebrow">ELVAREN · {collection.title.toUpperCase()}</span>
              <h2>{collection.title}, with care.</h2>
              <p>{collection.description}</p>
            </article>
          ))}
        </section>

        <section aria-labelledby="quality-title" className="about-quality section-pad">
          <span className="eyebrow">MADE TO BE WORN AND LOVED</span>
          <h2 id="quality-title">Considered quality, from fabric to finishing.</h2>
          <p>
            We look for comfortable fabrics, lasting colour and thoughtful details, then
            present every piece with clear product information so you can shop with confidence.
            Each suit arrives unstitched, ready for you to have finished to your preference.
          </p>
        </section>

        <section aria-labelledby="returns-title" className="about-returns section-pad" id="returns">
          <span className="eyebrow">HERE TO HELP</span>
          <h2 id="returns-title">15-day return policy</h2>
          <p>
            You may request a return within 15 days of delivery. To be eligible, the item must
            be unused and unwashed, with its original tags attached and packaging kept intact.
          </p>
          <p>
            Contact us with your order number to start a return. Returned items are checked
            before the request is completed.
          </p>
          <p>
            Questions? <a href="mailto:syedsanaullahshah546@gmail.com">Email our team</a> or
            message us on WhatsApp at <a href="https://wa.me/923245388323">03245388323</a>.
          </p>
        </section>
      </main>
    </StorefrontShell>
  );
}
