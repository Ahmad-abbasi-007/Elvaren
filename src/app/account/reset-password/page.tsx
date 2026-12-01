"use client";

import { useState, type FormEvent } from "react";

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error">("success");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password !== confirmPassword) {
      setMessageType("error");
      setMessage("The passwords do not match.");
      return;
    }
    setIsSubmitting(true);
    setMessage("");
    setMessageType("success");

    try {
      const response = await fetch("/api/auth/password-update", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const result = await response.json();
      if (!response.ok) setMessageType("error");
      setMessage(result.message ?? result.error ?? "Password update failed.");
      if (response.ok) {
        setPassword("");
        setConfirmPassword("");
      }
    } catch {
      setMessageType("error");
      setMessage("Unable to reach ELVAREN. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="reset-password-page">
      <section aria-labelledby="reset-password-title" className="reset-password-card">
        <span className="eyebrow">YOUR ELVAREN ACCOUNT</span>
        <h1 id="reset-password-title">Choose a new password</h1>
        <p className="reset-password-card__intro">
          Create a secure password to protect your account.
        </p>
        <form className="reset-password-form" onSubmit={handleSubmit}>
          <div className="reset-password-field">
            <label className="form-label" htmlFor="new-password">New password</label>
            <input
              autoComplete="new-password"
              className="newsletter-input"
              id="new-password"
              minLength={10}
              onChange={(event) => setPassword(event.target.value)}
              required
              type="password"
              value={password}
            />
          </div>
          <div className="reset-password-field">
            <label className="form-label" htmlFor="confirm-new-password">Confirm new password</label>
            <input
              autoComplete="new-password"
              className="newsletter-input"
              id="confirm-new-password"
              minLength={10}
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
              type="password"
              value={confirmPassword}
            />
          </div>
          <button className="button button--dark button--full" disabled={isSubmitting} type="submit">
            {isSubmitting ? "Updating…" : "Update password"}
          </button>
          {message && (
            <p
              aria-live="polite"
              className={`form-message${messageType === "error" ? " form-message--error" : ""}`}
              role={messageType === "error" ? "alert" : "status"}
            >
              {message}
            </p>
          )}
        </form>
      </section>
    </main>
  );
}
