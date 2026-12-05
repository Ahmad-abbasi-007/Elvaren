# ELVAREN

ELVAREN is a luxury fashion storefront built with Next.js App Router, TypeScript and Tailwind CSS. Its Supabase backend provides Pakistan-focused customer, live catalog, cart, order, inventory and payment services.

## Run locally

```bash
npm install
npm run dev
```

For PowerShell, create local environment settings with:

```powershell
Copy-Item .env.example .env.local
```

Fill in the Supabase project URL and anon/publishable key in `.env.local`. Published storefront products, customer accounts and shopping operations require a configured Supabase project; live catalog failures are surfaced instead of being replaced with sample products.

## Supabase setup

1. Create a Supabase project and copy its project URL and anon/publishable key into `.env.local`.
2. In the Supabase SQL Editor, run [`supabase/migrations/20261201000000_storefront.sql`](./supabase/migrations/20261201000000_storefront.sql), then [`supabase/migrations/20261205100000_admin_bootstrap.sql`](./supabase/migrations/20261205100000_admin_bootstrap.sql), [`supabase/migrations/20261205120000_admin_delete_records.sql`](./supabase/migrations/20261205120000_admin_delete_records.sql), [`supabase/migrations/20261205130000_shopping_flow_audit_fixes.sql`](./supabase/migrations/20261205130000_shopping_flow_audit_fixes.sql), [`supabase/migrations/20261205140000_seasonal_promotions.sql`](./supabase/migrations/20261205140000_seasonal_promotions.sql), and [`supabase/migrations/20261205150000_admin_delete_cancelled_failed_orders.sql`](./supabase/migrations/20261205150000_admin_delete_cancelled_failed_orders.sql). The first migration creates the schema, indexes, seed Men/Women/Kids categories, RLS policies, transactional RPCs and Storage buckets. The second safely grants the verified `syedsanaullahshah546@gmail.com` account the admin role. The third adds protected admin-only deletion procedures. The fourth fixes stock quantities, guest-cart bounds, public-safe shipping estimates, and payment-aware order transitions. The fifth adds timed seasonal discounts applied to catalog, cart and checkout prices. The sixth allows admins to permanently delete cancelled orders with failed payments, regardless of payment method.
3. In **Authentication → URL Configuration**, set the Site URL to `http://localhost:3000` for local work and add `http://localhost:3000/api/auth/callback` to the redirect allow list. Set `NEXT_PUBLIC_SITE_URL` and the production redirect allow list before deployment.
4. Configure Supabase Auth email delivery and confirmation templates for production. Registration confirms email; password reset returns through `/auth/callback`.
5. Register and confirm `syedsanaullahshah546@gmail.com`. The admin bootstrap migration promotes the verified account; if the address already existed when you applied it, the migration promotes it directly. The manual SQL below can also be used to repair/re-check the role:

   ```sql
   insert into public.user_roles (user_id, role)
   select id, 'admin'
   from auth.users
   where lower(email) = lower('syedsanaullahshah546@gmail.com')
     and email_confirmed_at is not null
   on conflict (user_id, role) do nothing;
   ```

   The dashboard is available at `/admin`. Its page and API routes verify the database role on the server; customer registration cannot assign itself admin. Never store an administrator password in source code.
6. Configure shipping in `public.store_settings`. Defaults are Rs. 250 delivery and free delivery from Rs. 25,000. Monetary database/API values are integer paisa (for example Rs. 250 = `25000`); use `formatPaisa` from `src/lib/format-price.ts` for backend amounts and `formatPrice` for rupee-denominated storefront values.
7. In `/admin`, create a product (saved as a draft), set its selling price and optional original price, upload at least one product image, add a size/colour variant, save positive stock, and publish it. Publishing requires an active category, an image, and at least one active variant with available stock. Drafts remain visible in the admin product list but are intentionally hidden from customers; the public catalog only returns active products. Product details can be edited. Use **Store settings** to configure a seasonal promotion name, percentage and duration; its discount is enforced in the cart and checkout as well as shown in the storefront banner. Permanent product deletion is blocked when the product has order history; archive it instead. Cancelled orders with failed payments can be permanently deleted regardless of payment method, and any uploaded receipt is removed too. Apply the final order-deletion migration above to enable this rule. If `/admin` says access is not enabled, confirm the admin email and apply the admin bootstrap migration above.

Never put `SUPABASE_SERVICE_ROLE_KEY` in browser code or expose it through a `NEXT_PUBLIC_` variable. The service key is optional for the current COD/bank-transfer foundation and should only be configured server-side when a verified gateway webhook adapter is implemented.

## Backend API

All mutation inputs are schema-validated. Authenticated requests use Supabase session cookies and database RLS; admin endpoints verify the database `user_roles` record on the server.

| Area | Routes |
| --- | --- |
| Authentication | `POST /api/auth/register`, `/login`, `/logout`, `/password-reset`, `PATCH /api/auth/password-update`, `GET /api/auth/callback` |
| Profile and addresses | `GET/PATCH /api/account/profile`, `GET/POST /api/account/addresses`, `PATCH/DELETE /api/account/addresses/:id` |
| Catalog | `GET /api/categories`, `GET /api/products` (audience, search, paisa price filters, sorting), `GET /api/products/:slug` |
| Cart and wishlist | `GET/POST/PATCH/DELETE /api/cart`, `GET/POST/DELETE /api/wishlist` |
| Checkout and orders | `GET /api/store-settings/shipping` (public shipping estimate only), `POST /api/checkout` (authenticated, `Idempotency-Key` UUID required), `GET /api/orders`, `GET /api/orders/:id`, `GET/POST /api/orders/:id/bank-transfer-receipt` |
| Admin | `GET/POST /api/admin/products`, `PATCH/DELETE /api/admin/products/:id` (permanent delete only when there is no order history), `POST /api/admin/products/:id/variants`, `PATCH /api/admin/variants/:id`, `POST /api/admin/products/:id/images`, `PATCH /api/admin/inventory/:variantId`, `GET /api/admin/orders`, `PATCH/DELETE /api/admin/orders/:id` (delete only cancelled bank transfers marked failed), `PATCH /api/admin/payments/:id/status`, `GET/POST /api/admin/coupons`, `PATCH /api/admin/coupons/:id`, `GET /api/admin/customers`, `GET /api/admin/reports`, `GET/PATCH /api/admin/settings/shipping`, admin-only `POST /api/categories`, `PATCH/DELETE /api/admin/categories/:id` |
| Payment webhooks | `POST /api/payments/webhooks/:provider` |

Product image uploads use the public `product-images` or `product-galleries` buckets. Bank transfer receipts use the private `payment-receipts` bucket and owner/admin policies; authorized receipt reads return short-lived signed URLs, never public URLs.

## Checkout and payments

`create_order_from_cart` is a database transaction: it locks inventory, reads prices from product/variant records, validates stock and coupon usage, snapshots item details, reserves inventory, creates the payment record and clears the cart. Orders and payments use idempotency keys; client-supplied prices are never accepted.

COD and manual bank transfer order creation are available. COD remains unpaid until an administrator records collection. Bank transfer becomes `awaiting_verification` only after a customer receipt is attached and is marked paid by an administrator. The JazzCash, Easypaisa and card adapters are explicit setup placeholders: checkout returns `503` until an official merchant integration is implemented and tested. Their webhook route does not change payment state until a provider adapter verifies its official signature and event; no live gateway integration or card data storage is included.

The homepage and collection pages read published products from `/api/products`, and product details read `/api/products/:slug`. If Supabase is unavailable, the storefront shows a clear loading/error state rather than substituting sample products. Live product additions use the server cart (including guest-cart cookies and cart merging after sign-in). Customer account pages use the existing profile, address, order and receipt APIs. `/checkout` submits COD or manual transfer orders with a retry-stable UUID idempotency key; totals, inventory and coupons are recalculated by the database. Shipping estimates use a public-safe RPC that exposes only the shipping fee and free-shipping threshold. Manual transfer destinations are shown during checkout and after an order is placed.

## Validation

```bash
npm run lint
npm run build
```
