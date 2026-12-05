"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, ShieldCheck } from "lucide-react";
import { useStorefront } from "@/components/storefront-provider";

type AdminAccessGateProps = {
  email?: string;
};

export function AdminAccessGate({ email }: AdminAccessGateProps) {
  const router = useRouter();
  const { setPanel } = useStorefront();

  return (
    <main className="admin-gate">
      <div className="admin-gate__card">
        <span className="admin-gate__icon"><ShieldCheck aria-hidden="true" size={22} /></span>
        <span className="eyebrow">ELVAREN · PRIVATE ACCESS</span>
        <h1>{email ? "Admin access not enabled" : "Sign in to continue"}</h1>
        <p>
          {email
            ? `You are signed in as ${email}, but this account does not have the administrator role. For the configured admin email, verify the account and apply supabase/migrations/20261205100000_admin_bootstrap.sql in the Supabase SQL Editor, then sign out and back in.`
            : "Sign in with the store administrator account to manage products, orders, stock and store settings."}
        </p>
        <div className="admin-gate__actions">
          {!email && (
            <button className="button button--dark" onClick={() => setPanel("account")} type="button">
              Open sign in <ArrowRight aria-hidden="true" size={15} />
            </button>
          )}
          <button className={email ? "button button--dark" : "admin-outline-button"} onClick={() => router.refresh()} type="button">
            Check access again
          </button>
          <Link className="text-link" href="/">
            <ArrowLeft aria-hidden="true" size={14} /> Return to the store
          </Link>
        </div>
      </div>
    </main>
  );
}
