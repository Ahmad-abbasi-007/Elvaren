"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, LogOut, Plus, Trash2 } from "lucide-react";
import { useStorefront } from "@/components/storefront-provider";
import { formatPaisa } from "@/lib/format-price";

type AccountMode = "home" | "addresses" | "orders";
type Address = {
  id: string;
  recipient_name: string;
  phone: string;
  province: string;
  city: string;
  area: string;
  address_line: string;
  postal_code: string | null;
  is_default: boolean;
};
type CustomerOrder = {
  id: string;
  order_number: string;
  status: string;
  payment_method: string;
  total_paisa: number;
  created_at: string;
  payments: Array<{ status: string }>;
};

const provinces = [
  "Punjab",
  "Sindh",
  "Khyber Pakhtunkhwa",
  "Balochistan",
  "Islamabad Capital Territory",
  "Gilgit-Baltistan",
  "Azad Jammu and Kashmir",
];

export function AccountCenter({ mode }: { mode: AccountMode }) {
  const router = useRouter();
  const { setPanel, clearBackendCart } = useStorefront();
  const [profile, setProfile] = useState<{ full_name: string; email: string; phone: string } | null>(null);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [addressDraft, setAddressDraft] = useState({
    recipient_name: "",
    phone: "",
    province: "",
    city: "",
    area: "",
    address_line: "",
    postal_code: "",
  });
  const [profileDraft, setProfileDraft] = useState({ full_name: "", phone: "" });

  const load = useCallback(async () => {
    const profileResponse = await fetch("/api/account/profile", { cache: "no-store" });
    const profileData = await profileResponse.json();
    if (!profileResponse.ok) throw new Error(profileData.error ?? "Sign in to view your account.");
    setProfile(profileData.profile);
    setProfileDraft({ full_name: profileData.profile.full_name, phone: profileData.profile.phone });
    if (mode === "addresses") {
      const response = await fetch("/api/account/addresses", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Your saved addresses could not be loaded.");
      setAddresses(result.addresses);
    }
    if (mode === "orders") {
      const response = await fetch("/api/orders", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Your orders could not be loaded.");
      setOrders(result.orders);
    }
  }, [mode]);

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profileDraft),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Your profile could not be saved.");
      setProfile({
        full_name: result.profile.full_name,
        email: profile?.email ?? "",
        phone: result.profile.phone,
      });
      setNotice("Profile updated.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Your profile could not be saved.");
    } finally {
      setBusy(false);
    }
  };

  const makeDefault = async (address: Address) => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/account/addresses/${address.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipient_name: address.recipient_name,
          phone: address.phone,
          province: address.province,
          city: address.city,
          area: address.area,
          address_line: address.address_line,
          postal_code: address.postal_code || undefined,
          is_default: true,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "The default address could not be updated.");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The default address could not be updated.");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Account data could not be loaded."));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const submitAddress = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/account/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...addressDraft, postal_code: addressDraft.postal_code || undefined, is_default: addresses.length === 0 }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "The address could not be saved.");
      setAddressDraft({ recipient_name: "", phone: "", province: "", city: "", area: "", address_line: "", postal_code: "" });
      setNotice("Delivery address saved.");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The address could not be saved.");
    } finally {
      setBusy(false);
    }
  };

  const deleteAddress = async (addressId: string) => {
    if (!window.confirm("Remove this saved address?")) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/account/addresses/${addressId}`, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "The address could not be removed.");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The address could not be removed.");
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Sign out failed.");
      clearBackendCart();
      window.dispatchEvent(new Event("elvaren:session-ended"));
      setPanel(null);
      router.replace("/");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Sign out failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const titles = { home: "Your account", addresses: "Delivery addresses", orders: "Your orders" };
  return (
    <main className="account-center">
      <header className="account-center__heading">
        <span className="eyebrow">THE ELVAREN CLIENT ROOM</span>
        <h1>{titles[mode]}</h1>
        {profile && <p>{profile.full_name} · {profile.email}</p>}
      </header>
      {error && <p className="admin-alert admin-alert--error" role="alert">{error}</p>}
      {notice && <p className="admin-alert admin-alert--success" role="status">{notice}</p>}
      {!profile && error && (
        <button className="button button--dark" onClick={() => setPanel("account")} type="button">Sign in <ArrowRight size={14} /></button>
      )}
      {profile && (
        <>
          <nav className="account-center__nav">
            <Link href="/account">Overview</Link>
            <Link href="/account/orders">Orders</Link>
            <Link href="/account/addresses">Addresses</Link>
            <button disabled={busy} onClick={signOut} type="button"><LogOut size={14} /> Sign out</button>
          </nav>
          {mode === "home" && (
            <>
              <section className="account-center__cards">
                <Link className="account-link-card" href="/account/orders"><span className="eyebrow">ORDER HISTORY</span><strong>Follow your pieces</strong><span>Review status and payment details <ArrowRight size={14} /></span></Link>
                <Link className="account-link-card" href="/account/addresses"><span className="eyebrow">DELIVERY</span><strong>Saved addresses</strong><span>Manage where we deliver <ArrowRight size={14} /></span></Link>
              </section>
              <section className="account-center__panel account-profile-panel">
                <h2>Profile details</h2>
                <form className="account-address-form" onSubmit={saveProfile}>
                  <label>Full name<input minLength={2} onChange={(event) => setProfileDraft({ ...profileDraft, full_name: event.target.value })} required value={profileDraft.full_name} /></label>
                  <label>Email<input disabled value={profile.email} /></label>
                  <label>Pakistani phone<input onChange={(event) => setProfileDraft({ ...profileDraft, phone: event.target.value })} required type="tel" value={profileDraft.phone} /></label>
                  <button className="button button--dark" disabled={busy} type="submit">Save profile</button>
                </form>
              </section>
            </>
          )}
          {mode === "orders" && (
            <section className="account-center__panel">
              <h2>Recent orders</h2>
              {orders.length ? orders.map((order) => (
                <Link className="account-order-row" href={`/account/orders/${order.id}`} key={order.id}>
                  <span><strong>{order.order_number}</strong><small>{new Date(order.created_at).toLocaleDateString("en-PK")}</small></span>
                  <span><strong>{formatPaisa(order.total_paisa)}</strong><small>{order.status.replaceAll("_", " ")} · {order.payments?.[0]?.status?.replaceAll("_", " ") ?? "payment pending"}</small></span>
                  <ArrowRight size={15} />
                </Link>
              )) : <p className="admin-empty">Your placed orders will appear here.</p>}
            </section>
          )}
          {mode === "addresses" && (
            <div className="account-address-layout">
              <section className="account-center__panel">
                <h2>Saved addresses</h2>
                {addresses.length ? addresses.map((address) => (
                  <article className="account-address" key={address.id}>
                    <div><strong>{address.recipient_name}{address.is_default ? " · Default" : ""}</strong><span>{address.phone}</span><span>{address.address_line}, {address.area}, {address.city}, {address.province} {address.postal_code}</span></div>
                    <div className="account-address__actions">
                      {!address.is_default && <button aria-label={`Set address for ${address.recipient_name} as default`} disabled={busy} onClick={() => void makeDefault(address)} type="button">Default</button>}
                      <button aria-label={`Remove address for ${address.recipient_name}`} disabled={busy} onClick={() => void deleteAddress(address.id)} type="button"><Trash2 size={15} /></button>
                    </div>
                  </article>
                )) : <p className="admin-empty">No saved addresses yet.</p>}
              </section>
              <section className="account-center__panel">
                <h2>Add an address</h2>
                <form className="account-address-form" onSubmit={submitAddress}>
                  <label>Recipient name<input minLength={2} onChange={(event) => setAddressDraft({ ...addressDraft, recipient_name: event.target.value })} required value={addressDraft.recipient_name} /></label>
                  <label>Pakistani phone<input onChange={(event) => setAddressDraft({ ...addressDraft, phone: event.target.value })} placeholder="03XXXXXXXXX" required type="tel" value={addressDraft.phone} /></label>
                  <label>Province<select onChange={(event) => setAddressDraft({ ...addressDraft, province: event.target.value })} required value={addressDraft.province}><option value="">Select</option>{provinces.map((item) => <option key={item}>{item}</option>)}</select></label>
                  <label>City<input minLength={2} onChange={(event) => setAddressDraft({ ...addressDraft, city: event.target.value })} required value={addressDraft.city} /></label>
                  <label>Area<input minLength={2} onChange={(event) => setAddressDraft({ ...addressDraft, area: event.target.value })} required value={addressDraft.area} /></label>
                  <label>Complete address<textarea minLength={5} onChange={(event) => setAddressDraft({ ...addressDraft, address_line: event.target.value })} required rows={3} value={addressDraft.address_line} /></label>
                  <label>Postal code<input onChange={(event) => setAddressDraft({ ...addressDraft, postal_code: event.target.value })} value={addressDraft.postal_code} /></label>
                  <button className="button button--dark" disabled={busy} type="submit"><Plus size={14} /> Save address</button>
                </form>
              </section>
            </div>
          )}
        </>
      )}
    </main>
  );
}
