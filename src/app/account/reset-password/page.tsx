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
    <main className="section-pad" style={{ maxWidth: 520, margin: "5rem auto" }}>
      <span className="eyebrow">YOUR ELVAREN ACCOUNT</span>
      <h1>Choose a new password</h1>
      <form className="account-panel" onSubmit={handleSubmit}>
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
    </main>
  );
}
