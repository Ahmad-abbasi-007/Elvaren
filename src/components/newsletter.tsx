"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight } from "lucide-react";

export function Newsletter() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage("Thank you for joining us. Newsletter delivery is not connected in this preview.");
    setEmail("");
  };

  return (
    <section aria-labelledby="newsletter-title" className="newsletter" id="newsletter">
      <div className="newsletter__ornament" aria-hidden="true">E</div>
      <div className="newsletter__content">
        <span className="eyebrow">A NOTE FROM ELVAREN</span>
        <h2 id="newsletter-title">A little more <em>considered.</em></h2>
        <p>New collections, thoughtful details and invitations worth opening.</p>
        <form className="newsletter-form" onSubmit={handleSubmit}>
          <label className="visually-hidden" htmlFor="newsletter-email">Email address</label>
          <input
            autoComplete="email"
            id="newsletter-email"
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Your email address"
            required
            type="email"
            value={email}
          />
          <button aria-label="Subscribe to the newsletter" type="submit">
            <ArrowRight size={18} strokeWidth={1.4} />
          </button>
        </form>
        <p aria-live="polite" className="newsletter__message">
          {message || "By subscribing, you agree to receive considered correspondence from ELVAREN."}
        </p>
      </div>
    </section>
  );
}
