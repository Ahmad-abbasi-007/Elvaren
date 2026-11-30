import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import { storeConfig } from "@/data/store-config";

const footerGroups = [
  {
    title: "Discover",
    links: [
      { label: "Men", href: "#men" },
      { label: "Women", href: "#women" },
      { label: "Kids", href: "#kids" },
      { label: "New arrivals", href: "#new-arrivals" },
    ],
  },
  {
    title: "The house",
    links: [
      { label: "Our story", href: "#about" },
      { label: "The collections", href: "#collections" },
      { label: "The ELVAREN standard", href: "#craft" },
      { label: "Get in touch", href: "mailto:concierge@example.com" },
    ],
  },
  {
    title: "Here to help",
    links: [
      { label: "Shipping & returns", href: "#shipping" },
      { label: "Care & fit", href: "mailto:concierge@example.com?subject=Care%20and%20fit" },
      { label: "Frequently asked questions", href: "mailto:concierge@example.com?subject=Customer%20care" },
      { label: "Contact our concierge", href: "mailto:concierge@example.com" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="site-footer" id="footer">
      <div className="site-footer__main">
        <div className="footer-brand">
          <a aria-label="ELVAREN home" className="brand-lockup brand-lockup--footer" href="#home">
            <Image
              alt=""
              className="brand-lockup__image"
              height={650}
              sizes="200px"
              src="/elvaren-logo.png"
              width={1270}
            />
          </a>
          <p>TAILORED FOR EVERY OCCASION</p>
          <span className="footer-brand__note">Made with intention. Worn with presence.</span>
        </div>
        {footerGroups.map((group) => (
          <div className="footer-links" key={group.title}>
            <h2>{group.title}</h2>
            {group.links.map((link) => (
              <a href={link.href} key={link.label}>{link.label}</a>
            ))}
          </div>
        ))}
        <div className="footer-social">
          <h2>Follow the house</h2>
          <a href="https://www.instagram.com/" rel="noreferrer" target="_blank">
            Instagram <ArrowUpRight size={14} />
          </a>
          <a href="https://www.pinterest.com/" rel="noreferrer" target="_blank">
            Pinterest <ArrowUpRight size={14} />
          </a>
          <span>Private client enquiries welcome.</span>
        </div>
      </div>
      <div className="site-footer__shipping" id="shipping">
        <span>Complimentary shipping over ${storeConfig.freeShippingThreshold}</span>
        <span>Complimentary returns within 30 days</span>
        <span>Thoughtful service, wherever you are</span>
      </div>
      <div className="site-footer__bottom">
        <span>© {new Date().getFullYear()} ELVAREN. All rights reserved.</span>
        <span>Payment options are presented securely at checkout.</span>
        <a href="#home">Back to top ↑</a>
      </div>
    </footer>
  );
}
