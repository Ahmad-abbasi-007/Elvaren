import { ArrowUpRight, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

const contactEmail = "syedsanaullahshah546@gmail.com";

const footerGroups = [
  {
    title: "Discover",
    links: [
      { label: "Men", href: "/men" },
      { label: "Women", href: "/women" },
      { label: "Kids", href: "/kids" },
      { label: "New arrivals", href: "/shop" },
    ],
  },
  {
    title: "The house",
    links: [
      { label: "About Us", href: "/about" },
      { label: "The collections", href: "/shop" },
      { label: "The ELVAREN standard", href: "/#craft" },
      { label: "Get in touch", href: `mailto:${contactEmail}` },
    ],
  },
  {
    title: "Here to help",
    links: [
      { label: "Shipping & returns", href: "/about#returns" },
      { label: "Product care", href: `mailto:${contactEmail}?subject=Product%20care` },
      { label: "Frequently asked questions", href: `mailto:${contactEmail}?subject=Customer%20care` },
      { label: "Contact our concierge", href: `mailto:${contactEmail}` },
    ],
  },
];

export function Footer() {
  return (
    <footer className="site-footer" id="footer">
      <div className="site-footer__main">
        <div className="footer-brand">
          <Link aria-label="ELVAREN home" className="brand-lockup brand-lockup--footer" href="/">
            <Image
              alt=""
              className="brand-lockup__image"
              height={650}
              sizes="200px"
              src="/elvaren-logo.png"
              width={1270}
            />
          </Link>
          <p>UNSTITCHED SUITS FOR EVERY OCCASION</p>
          <span className="footer-brand__note">Made with intention. Worn with presence.</span>
        </div>
        {footerGroups.map((group) => (
          <div className="footer-links" key={group.title}>
            <h2>{group.title}</h2>
            {group.links.map((link) => (
              link.href.startsWith("/") ? (
                <Link href={link.href} key={link.label}>{link.label}</Link>
              ) : (
                <a href={link.href} key={link.label}>{link.label}</a>
              )
            ))}
          </div>
        ))}
        <div className="footer-contact">
          <h2>Contact</h2>
          <a
            className="footer-contact__item"
            href="https://wa.me/923245388323"
            rel="noreferrer"
            target="_blank"
          >
            <MessageCircle aria-hidden="true" size={14} />
            <span>WhatsApp 03245388323</span>
          </a>
          <a className="footer-contact__item" href="tel:+923105274988">
            <Phone aria-hidden="true" size={14} />
            <span>Call 03105274988</span>
          </a>
          <a className="footer-contact__item" href={`mailto:${contactEmail}`}>
            <Mail aria-hidden="true" size={14} />
            <span>{contactEmail}</span>
          </a>
          <a
            className="footer-contact__item"
            href="https://www.google.com/maps/search/?api=1&query=Chowk+Syeda%2C+Khalabat+Township%2C+Sector+%232%2C+Haripur"
            rel="noreferrer"
            target="_blank"
          >
            <MapPin aria-hidden="true" size={14} />
            <span>Chowk Syeda, Khalabat Township, Sector #2, Haripur</span>
          </a>
        </div>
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
        <span>Returns accepted within 15 days with tags intact</span>
        <span>Thoughtful service, wherever you are</span>
      </div>
      <div className="site-footer__bottom">
        <span>© {new Date().getFullYear()} ELVAREN. All rights reserved.</span>
        <span>Payment options are presented securely at checkout.</span>
        <Link href="/#home">Back to top ↑</Link>
      </div>
    </footer>
  );
}
