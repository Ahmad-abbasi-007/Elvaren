create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null check (char_length(email) between 5 and 254),
  full_name text not null check (char_length(btrim(full_name)) between 2 and 120),
  phone text not null check (phone ~ '^\+923[0-9]{9}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
revoke update on public.profiles from anon, authenticated;
grant update (full_name, phone) on public.profiles to authenticated;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('customer', 'admin')),
  created_at timestamptz not null default now(),
  unique (user_id, role)
);

create or replace function public.has_role(requested_role text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = (select auth.uid()) and role = requested_role
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id, email, full_name, phone)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'phone', '')
  );
  insert into public.user_roles (user_id, role) values (new.id, 'customer');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  recipient_name text not null,
  phone text not null check (phone ~ '^\+923[0-9]{9}$'),
  country text not null default 'Pakistan' check (country = 'Pakistan'),
  province text not null check (province in ('Punjab', 'Sindh', 'Khyber Pakhtunkhwa', 'Balochistan', 'Islamabad Capital Territory', 'Gilgit-Baltistan', 'Azad Jammu and Kashmir')),
  city text not null,
  area text not null,
  address_line text not null,
  postal_code text,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index addresses_one_default_per_user on public.addresses(user_id) where is_default;
create index addresses_user_id_idx on public.addresses(user_id);

create or replace function public.keep_one_default_address()
returns trigger
language plpgsql
as $$
begin
  if new.is_default then
    update public.addresses set is_default = false
    where user_id = new.user_id and id is distinct from new.id and is_default;
  end if;
  return new;
end;
$$;
create trigger addresses_default_before_write
  before insert or update of is_default on public.addresses
  for each row execute function public.keep_one_default_address();

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.categories(id) on delete set null,
  name text not null,
  slug text not null unique,
  description text,
  audience text not null check (audience in ('men', 'women', 'kids')),
  image_path text,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.categories(id) on delete set null,
  name text not null,
  slug text not null unique,
  description text not null default '',
  status text not null default 'draft' check (status in ('draft', 'active', 'archived')),
  price_paisa integer not null check (price_paisa >= 0),
  compare_at_price_paisa integer check (compare_at_price_paisa is null or compare_at_price_paisa >= 0),
  currency text not null default 'PKR' check (currency = 'PKR'),
  search_document tsvector generated always as (
    to_tsvector('simple', coalesce(name, '') || ' ' || coalesce(description, ''))
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (compare_at_price_paisa is null or compare_at_price_paisa >= price_paisa)
);
create index products_category_id_idx on public.products(category_id);
create index products_status_idx on public.products(status);
create index products_search_idx on public.products using gin(search_document);

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  sku text not null unique,
  size text not null,
  colour text not null default '',
  price_paisa integer check (price_paisa is null or price_paisa >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, size, colour)
);
create index product_variants_product_id_idx on public.product_variants(product_id);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  variant_id uuid references public.product_variants(id) on delete set null,
  storage_path text not null,
  alt_text text not null default '',
  sort_order integer not null default 0,
  is_primary boolean not null default false,
  created_at timestamptz not null default now()
);
create index product_images_product_id_idx on public.product_images(product_id, sort_order);

create table public.inventory (
  variant_id uuid primary key references public.product_variants(id) on delete cascade,
  quantity_on_hand integer not null default 0 check (quantity_on_hand >= 0),
  reserved_quantity integer not null default 0 check (reserved_quantity >= 0 and reserved_quantity <= quantity_on_hand),
  updated_at timestamptz not null default now()
);

create or replace function public.initialize_variant_inventory()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.inventory (variant_id) values (new.id);
  return new;
end;
$$;
create trigger product_variant_inventory
  after insert on public.product_variants
  for each row execute function public.initialize_variant_inventory();

create table public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references public.product_variants(id) on delete restrict,
  actor_user_id uuid references auth.users(id) on delete set null,
  movement_type text not null check (movement_type in ('stock_received', 'stock_adjusted', 'order_reserved', 'order_released', 'order_fulfilled', 'return_received')),
  quantity_delta integer not null check (quantity_delta <> 0),
  reference_type text,
  reference_id uuid,
  note text,
  created_at timestamptz not null default now()
);
create index inventory_movements_variant_id_idx on public.inventory_movements(variant_id, created_at desc);
create index inventory_movements_reference_idx on public.inventory_movements(reference_type, reference_id);

create table public.carts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  guest_token uuid unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((user_id is null) <> (guest_token is null))
);
create unique index carts_one_per_customer on public.carts(user_id) where user_id is not null;
create index carts_user_id_idx on public.carts(user_id);

create table public.cart_items (
  id uuid primary key default gen_random_uuid(),
  cart_id uuid not null references public.carts(id) on delete cascade,
  variant_id uuid not null references public.product_variants(id) on delete cascade,
  quantity integer not null check (quantity between 1 and 99),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (cart_id, variant_id)
);
create index cart_items_cart_id_idx on public.cart_items(cart_id);

create table public.wishlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.wishlist_items (
  id uuid primary key default gen_random_uuid(),
  wishlist_id uuid not null references public.wishlists(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (wishlist_id, product_id)
);
create index wishlist_items_wishlist_id_idx on public.wishlist_items(wishlist_id);

create table public.store_settings (
  id boolean primary key default true check (id),
  shipping_fee_paisa integer not null default 25000 check (shipping_fee_paisa >= 0),
  free_shipping_threshold_paisa integer default 2500000 check (free_shipping_threshold_paisa is null or free_shipping_threshold_paisa >= 0),
  updated_at timestamptz not null default now()
);
insert into public.store_settings (id) values (true);

create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code = upper(code)),
  discount_type text not null check (discount_type in ('percentage', 'fixed')),
  discount_value integer not null check (discount_value > 0),
  minimum_subtotal_paisa integer not null default 0 check (minimum_subtotal_paisa >= 0),
  maximum_discount_paisa integer check (maximum_discount_paisa is null or maximum_discount_paisa >= 0),
  usage_limit integer check (usage_limit is null or usage_limit >= 0),
  usage_count integer not null default 0 check (usage_count >= 0),
  starts_at timestamptz,
  expires_at timestamptz,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (discount_type <> 'percentage' or discount_value <= 100)
);
create index coupons_active_code_idx on public.coupons(code) where is_active;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  user_id uuid not null references auth.users(id) on delete restrict,
  idempotency_key uuid not null,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'returned')),
  payment_method text not null check (payment_method in ('cod', 'manual_bank_transfer', 'jazzcash', 'easypaisa', 'card')),
  currency text not null default 'PKR' check (currency = 'PKR'),
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null check (customer_phone ~ '^\+923[0-9]{9}$'),
  shipping_address jsonb not null check (shipping_address ->> 'country' = 'Pakistan'),
  subtotal_paisa integer not null check (subtotal_paisa >= 0),
  discount_paisa integer not null default 0 check (discount_paisa >= 0),
  shipping_paisa integer not null check (shipping_paisa >= 0),
  total_paisa integer not null check (total_paisa >= 0),
  coupon_id uuid references public.coupons(id) on delete set null,
  coupon_code text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);
create index orders_user_id_idx on public.orders(user_id, created_at desc);
create index orders_status_idx on public.orders(status, created_at desc);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete restrict,
  variant_id uuid references public.product_variants(id) on delete restrict,
  product_name text not null,
  sku text not null,
  size text not null,
  colour text not null,
  unit_price_paisa integer not null check (unit_price_paisa >= 0),
  quantity integer not null check (quantity between 1 and 99),
  line_total_paisa integer not null check (line_total_paisa >= 0),
  created_at timestamptz not null default now()
);
create index order_items_order_id_idx on public.order_items(order_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete restrict,
  provider text not null check (provider in ('cod', 'manual_bank_transfer', 'jazzcash', 'easypaisa', 'card')),
  status text not null default 'pending' check (status in ('pending', 'awaiting_verification', 'paid', 'failed', 'refunded')),
  amount_paisa integer not null check (amount_paisa >= 0),
  currency text not null default 'PKR' check (currency = 'PKR'),
  idempotency_key uuid not null unique,
  provider_reference text,
  receipt_path text,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index payments_status_idx on public.payments(status, created_at desc);
create unique index payments_provider_reference_idx on public.payments(provider, provider_reference) where provider_reference is not null;

create table public.payment_events (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.payments(id) on delete cascade,
  provider_event_id text,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (payment_id, provider_event_id)
);
create index payment_events_payment_id_idx on public.payment_events(payment_id, created_at desc);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  title text not null default '',
  body text not null,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, user_id)
);
create index reviews_product_published_idx on public.reviews(product_id, created_at desc) where is_published;

create trigger profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger addresses_updated_at before update on public.addresses for each row execute function public.set_updated_at();
create trigger categories_updated_at before update on public.categories for each row execute function public.set_updated_at();
create trigger products_updated_at before update on public.products for each row execute function public.set_updated_at();
create trigger product_variants_updated_at before update on public.product_variants for each row execute function public.set_updated_at();
create trigger inventory_updated_at before update on public.inventory for each row execute function public.set_updated_at();
create trigger carts_updated_at before update on public.carts for each row execute function public.set_updated_at();
create trigger cart_items_updated_at before update on public.cart_items for each row execute function public.set_updated_at();
create trigger wishlists_updated_at before update on public.wishlists for each row execute function public.set_updated_at();
create trigger store_settings_updated_at before update on public.store_settings for each row execute function public.set_updated_at();
create trigger coupons_updated_at before update on public.coupons for each row execute function public.set_updated_at();
create trigger orders_updated_at before update on public.orders for each row execute function public.set_updated_at();
create trigger payments_updated_at before update on public.payments for each row execute function public.set_updated_at();
create trigger reviews_updated_at before update on public.reviews for each row execute function public.set_updated_at();

create or replace function public.get_or_create_guest_cart(p_guest_token uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare cart_id uuid;
begin
  if p_guest_token is null then raise exception 'A guest cart token is required'; end if;
  insert into public.carts (guest_token) values (p_guest_token)
  on conflict (guest_token) do update set updated_at = now()
  returning id into cart_id;
  return cart_id;
end;
$$;

create or replace function public.guest_cart_add_item(p_guest_token uuid, p_variant_id uuid, p_quantity integer)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  target_cart uuid;
  existing_quantity integer;
  available integer;
begin
  if p_quantity is null or p_quantity < 1 or p_quantity > 99 then raise exception 'Quantity must be between 1 and 99'; end if;
  target_cart := public.get_or_create_guest_cart(p_guest_token);
  select i.quantity_on_hand - i.reserved_quantity into available
  from public.inventory i join public.product_variants v on v.id = i.variant_id
  join public.products p on p.id = v.product_id
  where i.variant_id = p_variant_id and v.is_active and p.status = 'active'
  for update of i;
  if available is null then raise exception 'Product variant is unavailable'; end if;
  select quantity into existing_quantity from public.cart_items where cart_id = target_cart and variant_id = p_variant_id;
  if coalesce(existing_quantity, 0) + p_quantity > available then raise exception 'Insufficient stock'; end if;
  insert into public.cart_items (cart_id, variant_id, quantity)
  values (target_cart, p_variant_id, p_quantity)
  on conflict (cart_id, variant_id) do update set quantity = public.cart_items.quantity + excluded.quantity;
end;
$$;

create or replace function public.get_cart_contents(p_guest_token uuid default null)
returns table (
  variant_id uuid,
  product_id uuid,
  sku text,
  product_name text,
  size text,
  colour text,
  unit_price_paisa integer,
  quantity integer,
  in_stock boolean,
  image_path text
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare target_cart uuid;
begin
  if auth.uid() is not null then
    select id into target_cart from public.carts where user_id = auth.uid();
    if target_cart is null then return; end if;
  else
    if p_guest_token is null then return; end if;
    select id into target_cart from public.carts where guest_token = p_guest_token;
    if target_cart is null then return; end if;
  end if;
  return query
  select v.id, p.id, v.sku, p.name, v.size, v.colour,
    coalesce(v.price_paisa, p.price_paisa)::integer, ci.quantity,
    i.quantity_on_hand > i.reserved_quantity,
    (select pi.storage_path from public.product_images pi where pi.product_id = p.id order by pi.is_primary desc, pi.sort_order limit 1)
  from public.cart_items ci
  join public.product_variants v on v.id = ci.variant_id and v.is_active
  join public.products p on p.id = v.product_id and p.status = 'active'
  join public.inventory i on i.variant_id = v.id
  where ci.cart_id = target_cart;
end;
$$;

create or replace function public.customer_cart_add_item(p_variant_id uuid, p_quantity integer)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  target_cart uuid;
  current_quantity integer;
  available integer;
begin
  if auth.uid() is null then raise exception 'Authentication is required'; end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 99 then raise exception 'Quantity must be between 1 and 99'; end if;
  insert into public.carts (user_id) values (auth.uid())
  on conflict (user_id) where user_id is not null do update set updated_at = now()
  returning id into target_cart;
  select i.quantity_on_hand - i.reserved_quantity into available
  from public.inventory i join public.product_variants v on v.id = i.variant_id
  join public.products p on p.id = v.product_id
  where i.variant_id = p_variant_id and v.is_active and p.status = 'active'
  for update of i;
  if available is null then raise exception 'Product variant is unavailable'; end if;
  select quantity into current_quantity from public.cart_items where cart_id = target_cart and variant_id = p_variant_id;
  if coalesce(current_quantity, 0) + p_quantity > least(available, 99) then raise exception 'Insufficient stock'; end if;
  insert into public.cart_items (cart_id, variant_id, quantity)
  values (target_cart, p_variant_id, p_quantity)
  on conflict (cart_id, variant_id) do update set quantity = public.cart_items.quantity + excluded.quantity;
  return target_cart;
end;
$$;

create or replace function public.set_cart_item_quantity(p_variant_id uuid, p_quantity integer, p_guest_token uuid default null)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  target_cart uuid;
  available integer;
begin
  if p_quantity is null or p_quantity < 0 or p_quantity > 99 then raise exception 'Quantity must be between 0 and 99'; end if;
  if auth.uid() is not null then
    select id into target_cart from public.carts where user_id = auth.uid();
  else
    if p_guest_token is null then raise exception 'Guest cart token is required'; end if;
    select id into target_cart from public.carts where guest_token = p_guest_token;
  end if;
  if target_cart is null then raise exception 'Cart not found'; end if;
  if p_quantity = 0 then
    delete from public.cart_items where cart_id = target_cart and variant_id = p_variant_id;
    return;
  end if;
  select i.quantity_on_hand - i.reserved_quantity into available
  from public.inventory i join public.product_variants v on v.id = i.variant_id
  join public.products p on p.id = v.product_id
  where i.variant_id = p_variant_id and v.is_active and p.status = 'active'
  for update of i;
  if available is null or p_quantity > available then raise exception 'Requested quantity is unavailable'; end if;
  update public.cart_items set quantity = p_quantity
  where cart_id = target_cart and variant_id = p_variant_id;
  if not found then raise exception 'Cart item not found'; end if;
end;
$$;

create or replace function public.prune_cart(p_guest_token uuid default null)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare target_cart uuid;
begin
  if auth.uid() is not null then
    select id into target_cart from public.carts where user_id = auth.uid();
  elsif p_guest_token is not null then
    select id into target_cart from public.carts where guest_token = p_guest_token;
  end if;
  if target_cart is null then return; end if;
  delete from public.cart_items ci
  using public.product_variants v
  left join public.products p on p.id = v.product_id
  where ci.cart_id = target_cart and ci.variant_id = v.id
    and (not v.is_active or p.status is distinct from 'active');
end;
$$;

create or replace function public.clear_cart(p_guest_token uuid default null)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare target_cart uuid;
begin
  if auth.uid() is not null then
    select id into target_cart from public.carts where user_id = auth.uid();
  elsif p_guest_token is not null then
    select id into target_cart from public.carts where guest_token = p_guest_token;
  end if;
  if target_cart is not null then
    delete from public.cart_items where cart_id = target_cart;
  end if;
end;
$$;

create or replace function public.merge_guest_cart(p_guest_token uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  customer_cart uuid;
  guest_cart uuid;
  customer_id uuid := auth.uid();
begin
  if customer_id is null or p_guest_token is null then raise exception 'Authentication and guest cart token are required'; end if;
  insert into public.carts (user_id) values (customer_id)
  on conflict (user_id) where user_id is not null do update set updated_at = now()
  returning id into customer_cart;
  select id into guest_cart from public.carts where guest_token = p_guest_token for update;
  if guest_cart is not null then
    insert into public.cart_items (cart_id, variant_id, quantity)
    select customer_cart, ci.variant_id, least(ci.quantity, greatest(i.quantity_on_hand - i.reserved_quantity, 0))
    from public.cart_items ci
    join public.product_variants v on v.id = ci.variant_id and v.is_active
    join public.products p on p.id = v.product_id and p.status = 'active'
    join public.inventory i on i.variant_id = ci.variant_id
    where ci.cart_id = guest_cart and i.quantity_on_hand > i.reserved_quantity
    on conflict (cart_id, variant_id) do update
      set quantity = least(
        public.cart_items.quantity + excluded.quantity,
        (select quantity_on_hand - reserved_quantity from public.inventory where variant_id = excluded.variant_id),
        99
      );
    delete from public.carts where id = guest_cart;
  end if;
  return customer_cart;
end;
$$;

create or replace function public.get_variant_availability(p_variant_ids uuid[])
returns table (variant_id uuid, in_stock boolean)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select v.id, coalesce(i.quantity_on_hand > i.reserved_quantity, false)
  from public.product_variants v
  left join public.inventory i on i.variant_id = v.id
  join public.products p on p.id = v.product_id and p.status = 'active'
  where v.id = any(p_variant_ids) and v.is_active;
$$;

create or replace function public.create_order_from_cart(
  p_cart_id uuid,
  p_customer jsonb,
  p_shipping_address jsonb,
  p_payment_method text,
  p_coupon_code text,
  p_idempotency_key uuid
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  customer_id uuid := auth.uid();
  cart_record public.carts%rowtype;
  coupon_record public.coupons%rowtype;
  new_order_id uuid;
  subtotal bigint;
  discount bigint := 0;
  shipping bigint;
  total bigint;
  coupon_code_normalized text := nullif(upper(trim(p_coupon_code)), '');
  line record;
begin
  if customer_id is null then raise exception 'Authentication is required'; end if;
  if coalesce(p_payment_method, '') not in ('cod', 'manual_bank_transfer', 'jazzcash', 'easypaisa', 'card') then raise exception 'Unsupported payment method'; end if;
  if p_payment_method in ('jazzcash', 'easypaisa', 'card') then
    raise exception 'Selected payment provider is not configured';
  end if;
  if p_idempotency_key is null then raise exception 'An idempotency key is required'; end if;
  if coalesce(jsonb_typeof(p_customer), '') <> 'object' or coalesce(jsonb_typeof(p_shipping_address), '') <> 'object' then raise exception 'Customer and delivery details are required'; end if;
  if coalesce(length(trim(p_customer ->> 'name')), 0) not between 2 and 120
     or coalesce(p_customer ->> 'email', '') !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$'
     or length(coalesce(p_customer ->> 'email', '')) > 254
     or coalesce(p_customer ->> 'phone', '') !~ '^\+923[0-9]{9}$'
     or coalesce(length(trim(p_shipping_address ->> 'city')), 0) not between 2 and 100
     or coalesce(length(trim(p_shipping_address ->> 'area')), 0) not between 2 and 120
     or coalesce(length(trim(p_shipping_address ->> 'address_line')), 0) not between 5 and 500 then
    raise exception 'Delivery contact details are invalid';
  end if;
  if coalesce(p_shipping_address ->> 'province', '') not in ('Punjab', 'Sindh', 'Khyber Pakhtunkhwa', 'Balochistan', 'Islamabad Capital Territory', 'Gilgit-Baltistan', 'Azad Jammu and Kashmir') then
    raise exception 'Delivery province is invalid';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(customer_id::text || p_idempotency_key::text, 0));
  select id into new_order_id from public.orders where user_id = customer_id and idempotency_key = p_idempotency_key;
  if new_order_id is not null then return new_order_id; end if;

  select * into cart_record from public.carts where id = p_cart_id and user_id = customer_id for update;
  if cart_record.id is null then raise exception 'Cart not found'; end if;
  select id into new_order_id from public.orders where user_id = customer_id and idempotency_key = p_idempotency_key;
  if new_order_id is not null then return new_order_id; end if;
  if not exists (select 1 from public.cart_items where cart_id = p_cart_id) then raise exception 'Cart is empty'; end if;

  perform 1
  from public.inventory i
  join public.cart_items ci on ci.variant_id = i.variant_id
  where ci.cart_id = p_cart_id
  order by i.variant_id
  for update of i;

  if exists (
    select 1 from public.cart_items ci
    join public.product_variants v on v.id = ci.variant_id
    join public.products p on p.id = v.product_id
    left join public.inventory i on i.variant_id = v.id
    where ci.cart_id = p_cart_id
      and (not v.is_active or p.status <> 'active' or i.variant_id is null
           or ci.quantity > i.quantity_on_hand - i.reserved_quantity)
  ) then raise exception 'One or more cart items are unavailable or out of stock'; end if;

  select sum(ci.quantity::bigint * coalesce(v.price_paisa, p.price_paisa)::bigint) into subtotal
  from public.cart_items ci
  join public.product_variants v on v.id = ci.variant_id
  join public.products p on p.id = v.product_id
  where ci.cart_id = p_cart_id;
  if subtotal > 2147483647 then raise exception 'Order subtotal exceeds the supported PKR amount'; end if;

  if coupon_code_normalized is not null then
    select * into coupon_record from public.coupons
    where code = coupon_code_normalized and is_active
      and (starts_at is null or starts_at <= now())
      and (expires_at is null or expires_at > now())
      and (usage_limit is null or usage_count < usage_limit)
      and subtotal >= minimum_subtotal_paisa
    for update;
    if coupon_record.id is null then raise exception 'Coupon is invalid, expired, or not applicable'; end if;
    if coupon_record.discount_type = 'percentage' then
      discount := floor(subtotal * coupon_record.discount_value / 100.0);
    else
      discount := coupon_record.discount_value;
    end if;
    if coupon_record.maximum_discount_paisa is not null then
      discount := least(discount, coupon_record.maximum_discount_paisa);
    end if;
    discount := least(discount, subtotal);
  end if;

  select case
    when free_shipping_threshold_paisa is not null and subtotal - discount >= free_shipping_threshold_paisa then 0
    else shipping_fee_paisa
  end into shipping from public.store_settings where id = true;
  if shipping is null then raise exception 'Store shipping settings are missing'; end if;
  total := subtotal - discount + shipping;
  if total > 2147483647 then raise exception 'Order total exceeds the supported PKR amount'; end if;

  insert into public.orders (
    order_number, user_id, idempotency_key, payment_method, customer_name, customer_email,
    customer_phone, shipping_address, subtotal_paisa, discount_paisa, shipping_paisa,
    total_paisa, coupon_id, coupon_code
  ) values (
    'ELV-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)),
    customer_id, p_idempotency_key, p_payment_method, trim(p_customer ->> 'name'),
    lower(trim(p_customer ->> 'email')), p_customer ->> 'phone',
    (p_shipping_address - 'country') || jsonb_build_object('country', 'Pakistan'),
    subtotal::integer, discount::integer, coalesce(shipping, 0)::integer, total::integer,
    coupon_record.id, coupon_code_normalized
  ) returning id into new_order_id;

  for line in
    select ci.variant_id, ci.quantity, v.product_id, v.sku, v.size, v.colour,
      p.name as product_name, coalesce(v.price_paisa, p.price_paisa) as unit_price
    from public.cart_items ci
    join public.product_variants v on v.id = ci.variant_id
    join public.products p on p.id = v.product_id
    where ci.cart_id = p_cart_id
  loop
    insert into public.order_items (
      order_id, product_id, variant_id, product_name, sku, size, colour,
      unit_price_paisa, quantity, line_total_paisa
    ) values (
      new_order_id, line.product_id, line.variant_id, line.product_name, line.sku,
      line.size, line.colour, line.unit_price, line.quantity,
      (line.unit_price::bigint * line.quantity)::integer
    );
    update public.inventory set reserved_quantity = reserved_quantity + line.quantity
    where variant_id = line.variant_id;
    insert into public.inventory_movements (
      variant_id, actor_user_id, movement_type, quantity_delta, reference_type, reference_id
    ) values (line.variant_id, customer_id, 'order_reserved', -line.quantity, 'order', new_order_id);
  end loop;

  insert into public.payments (order_id, provider, status, amount_paisa, idempotency_key)
  values (
    new_order_id, p_payment_method,
    'pending',
    total::integer, p_idempotency_key
  );
  insert into public.payment_events (payment_id, event_type, payload)
  select id, 'order_payment_created', jsonb_build_object('method', p_payment_method)
  from public.payments where order_id = new_order_id;

  if coupon_record.id is not null then
    update public.coupons set usage_count = usage_count + 1 where id = coupon_record.id;
  end if;
  delete from public.cart_items where cart_id = p_cart_id;
  return new_order_id;
end;
$$;

create or replace function public.admin_set_payment_status(
  p_payment_id uuid,
  p_status text,
  p_provider_event_id text,
  p_event_type text,
  p_event_payload jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  payment_record public.payments%rowtype;
begin
  if not public.has_role('admin') then raise exception 'Administrator access required'; end if;
  if p_status not in ('pending', 'awaiting_verification', 'paid', 'failed', 'refunded') then raise exception 'Invalid payment status'; end if;
  select * into payment_record from public.payments where id = p_payment_id for update;
  if payment_record.id is null then raise exception 'Payment not found'; end if;
  if p_provider_event_id is not null and exists (
    select 1 from public.payment_events where payment_id = p_payment_id and provider_event_id = p_provider_event_id
  ) then return; end if;
  if payment_record.status = 'paid' and p_status not in ('paid', 'refunded') then
    raise exception 'A collected payment cannot be downgraded';
  end if;
  if payment_record.status = 'refunded' and p_status <> 'refunded' then
    raise exception 'A refunded payment cannot be reopened';
  end if;
  if p_status = 'refunded' and payment_record.status <> 'paid' then
    raise exception 'Only a paid payment can be refunded';
  end if;
  if payment_record.provider = 'manual_bank_transfer' and p_status = 'awaiting_verification' and payment_record.receipt_path is null then
    raise exception 'A bank transfer receipt is required for verification';
  end if;
  if payment_record.provider = 'cod' and p_status = 'paid' and p_event_type <> 'cod_collected' then
    raise exception 'COD payment can only be marked paid after collection';
  end if;
  if payment_record.provider = 'manual_bank_transfer' and p_status = 'paid' and payment_record.receipt_path is null then
    raise exception 'A bank transfer receipt is required before verification';
  end if;
  update public.payments set status = p_status, paid_at = case when p_status = 'paid' then coalesce(paid_at, now()) else paid_at end
  where id = p_payment_id;
  insert into public.payment_events (payment_id, provider_event_id, event_type, payload, processed_at)
  values (p_payment_id, p_provider_event_id, p_event_type, coalesce(p_event_payload, '{}'::jsonb), now())
  on conflict (payment_id, provider_event_id) do nothing;
  if p_status = 'paid' then
    update public.orders set status = 'confirmed'
    where id = payment_record.order_id and status = 'pending';
  end if;
end;
$$;

create or replace function public.admin_adjust_inventory(
  p_variant_id uuid,
  p_quantity_on_hand integer,
  p_note text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  current_inventory public.inventory%rowtype;
  delta integer;
begin
  if not public.has_role('admin') then raise exception 'Administrator access required'; end if;
  if p_quantity_on_hand is null or p_quantity_on_hand < 0 then raise exception 'Stock cannot be negative'; end if;
  select * into current_inventory from public.inventory where variant_id = p_variant_id for update;
  if current_inventory.variant_id is null then raise exception 'Inventory record not found'; end if;
  if p_quantity_on_hand < current_inventory.reserved_quantity then
    raise exception 'Stock cannot be lower than the quantity already reserved for orders';
  end if;
  delta := p_quantity_on_hand - current_inventory.quantity_on_hand;
  update public.inventory set quantity_on_hand = p_quantity_on_hand where variant_id = p_variant_id;
  if delta <> 0 then
    insert into public.inventory_movements (variant_id, actor_user_id, movement_type, quantity_delta, note)
    values (p_variant_id, auth.uid(), 'stock_adjusted', delta, nullif(trim(p_note), ''));
  end if;
end;
$$;

create or replace function public.admin_update_order_status(p_order_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  order_record public.orders%rowtype;
  line record;
  allowed boolean := false;
begin
  if not public.has_role('admin') then raise exception 'Administrator access required'; end if;
  if p_status not in ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'returned') then
    raise exception 'Invalid order status';
  end if;
  select * into order_record from public.orders where id = p_order_id for update;
  if order_record.id is null then raise exception 'Order not found'; end if;
  allowed := case order_record.status
    when 'pending' then p_status in ('confirmed', 'cancelled')
    when 'confirmed' then p_status in ('processing', 'cancelled')
    when 'processing' then p_status in ('shipped', 'cancelled')
    when 'shipped' then p_status in ('delivered', 'returned')
    when 'delivered' then p_status = 'returned'
    else false
  end;
  if not allowed then raise exception 'Invalid order status transition'; end if;

  if p_status = 'delivered' then
    for line in
      select oi.variant_id, oi.quantity from public.order_items oi
      where oi.order_id = p_order_id and oi.variant_id is not null order by oi.variant_id
    loop
      update public.inventory
      set quantity_on_hand = quantity_on_hand - line.quantity,
          reserved_quantity = reserved_quantity - line.quantity
      where variant_id = line.variant_id and reserved_quantity >= line.quantity and quantity_on_hand >= line.quantity;
      if not found then raise exception 'Reserved inventory could not be fulfilled'; end if;
      insert into public.inventory_movements (variant_id, actor_user_id, movement_type, quantity_delta, reference_type, reference_id)
      values (line.variant_id, auth.uid(), 'order_fulfilled', -line.quantity, 'order', p_order_id);
    end loop;
  elsif p_status = 'cancelled' or (p_status = 'returned' and order_record.status = 'shipped') then
    for line in
      select oi.variant_id, oi.quantity from public.order_items oi
      where oi.order_id = p_order_id and oi.variant_id is not null order by oi.variant_id
    loop
      update public.inventory set reserved_quantity = reserved_quantity - line.quantity
      where variant_id = line.variant_id and reserved_quantity >= line.quantity;
      if not found then raise exception 'Reserved inventory could not be released'; end if;
      insert into public.inventory_movements (variant_id, actor_user_id, movement_type, quantity_delta, reference_type, reference_id)
      values (line.variant_id, auth.uid(), 'order_released', line.quantity, 'order', p_order_id);
    end loop;
  elsif p_status = 'returned' and order_record.status = 'delivered' then
    for line in
      select oi.variant_id, oi.quantity from public.order_items oi
      where oi.order_id = p_order_id and oi.variant_id is not null order by oi.variant_id
    loop
      update public.inventory set quantity_on_hand = quantity_on_hand + line.quantity
      where variant_id = line.variant_id;
      insert into public.inventory_movements (variant_id, actor_user_id, movement_type, quantity_delta, reference_type, reference_id)
      values (line.variant_id, auth.uid(), 'return_received', line.quantity, 'order', p_order_id);
    end loop;
  end if;

  update public.orders set status = p_status where id = p_order_id;
end;
$$;

create or replace function public.admin_store_report()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.has_role('admin') then raise exception 'Administrator access required'; end if;
  return jsonb_build_object(
    'total_customers', (select count(*) from public.profiles),
    'total_orders', (select count(*) from public.orders),
    'paid_revenue_paisa', (select coalesce(sum(amount_paisa), 0) from public.payments where status = 'paid'),
    'pending_payments', (select count(*) from public.payments where status in ('pending', 'awaiting_verification')),
    'orders_by_status', (
      select coalesce(jsonb_object_agg(status, order_count), '{}'::jsonb)
      from (select status, count(*) as order_count from public.orders group by status) counts
    )
  );
end;
$$;

create or replace function public.submit_bank_transfer_receipt(p_order_id uuid, p_receipt_path text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare payment_record public.payments%rowtype;
begin
  if auth.uid() is null or p_receipt_path !~ ('^' || auth.uid()::text || '/' || p_order_id::text || '/[^/]+$') then
    raise exception 'Invalid receipt upload';
  end if;
  select pay.* into payment_record
  from public.payments pay join public.orders o on o.id = pay.order_id
  where pay.order_id = p_order_id and o.user_id = auth.uid()
    and o.status not in ('cancelled', 'returned') and pay.provider = 'manual_bank_transfer'
  for update of pay;
  if payment_record.id is null then raise exception 'Bank transfer payment not found'; end if;
  if payment_record.status in ('paid', 'refunded') then raise exception 'Payment can no longer be changed'; end if;
  if not exists (
    select 1 from storage.objects
    where bucket_id = 'payment-receipts' and name = p_receipt_path
  ) then raise exception 'Uploaded receipt file was not found'; end if;
  update public.payments set receipt_path = p_receipt_path, status = 'awaiting_verification' where id = payment_record.id;
  insert into public.payment_events (payment_id, event_type, payload, processed_at)
  values (payment_record.id, 'bank_transfer_receipt_submitted', jsonb_build_object('receipt_path', p_receipt_path), now());
end;
$$;

create or replace function public.record_gateway_payment_event(
  p_payment_id uuid,
  p_provider text,
  p_provider_event_id text,
  p_status text,
  p_event_type text,
  p_event_payload jsonb
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare payment_record public.payments%rowtype;
begin
  if auth.role() is distinct from 'service_role' then raise exception 'Service role required'; end if;
  if p_provider not in ('jazzcash', 'easypaisa', 'card')
     or p_status not in ('pending', 'awaiting_verification', 'paid', 'failed', 'refunded')
     or nullif(p_provider_event_id, '') is null then
    raise exception 'Invalid gateway event';
  end if;
  select * into payment_record from public.payments where id = p_payment_id and provider = p_provider for update;
  if payment_record.id is null then raise exception 'Payment not found'; end if;
  if exists (select 1 from public.payment_events where payment_id = p_payment_id and provider_event_id = p_provider_event_id) then return; end if;
  if payment_record.status = 'paid' and p_status not in ('paid', 'refunded') then raise exception 'A collected payment cannot be downgraded'; end if;
  if payment_record.status = 'refunded' and p_status <> 'refunded' then raise exception 'A refunded payment cannot be reopened'; end if;
  if p_status = 'refunded' and payment_record.status <> 'paid' then raise exception 'Only a paid payment can be refunded'; end if;
  update public.payments set status = p_status, paid_at = case when p_status = 'paid' then coalesce(paid_at, now()) else paid_at end
  where id = p_payment_id;
  insert into public.payment_events (payment_id, provider_event_id, event_type, payload, processed_at)
  values (p_payment_id, p_provider_event_id, p_event_type, coalesce(p_event_payload, '{}'::jsonb), now());
  if p_status = 'paid' then
    update public.orders set status = 'confirmed'
    where id = payment_record.order_id and status = 'pending';
  end if;
end;
$$;

insert into public.categories (name, slug, audience, sort_order)
values ('Men', 'men', 'men', 1), ('Women', 'women', 'women', 2), ('Kids', 'kids', 'kids', 3)
on conflict (slug) do nothing;

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.addresses enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.product_images enable row level security;
alter table public.inventory enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.carts enable row level security;
alter table public.cart_items enable row level security;
alter table public.wishlists enable row level security;
alter table public.wishlist_items enable row level security;
alter table public.store_settings enable row level security;
alter table public.coupons enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;
alter table public.payment_events enable row level security;
alter table public.reviews enable row level security;

create policy "Profiles are readable by their owner and admins" on public.profiles for select using (id = (select auth.uid()) or public.has_role('admin'));
create policy "Customers can update their profile" on public.profiles for update using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "Users can read their own roles" on public.user_roles for select using (user_id = (select auth.uid()));
create policy "Admins can read roles" on public.user_roles for select using (public.has_role('admin'));
create policy "Admins can manage roles" on public.user_roles for all using (public.has_role('admin')) with check (public.has_role('admin'));
create policy "Customers manage their addresses" on public.addresses for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Active categories are public" on public.categories for select using (is_active or public.has_role('admin'));
create policy "Admins manage categories" on public.categories for all using (public.has_role('admin')) with check (public.has_role('admin'));
create policy "Active products are public" on public.products for select using (status = 'active' or public.has_role('admin'));
create policy "Admins create products" on public.products for insert with check (public.has_role('admin'));
create policy "Admins update products" on public.products for update using (public.has_role('admin')) with check (public.has_role('admin'));
create policy "Active variants are public" on public.product_variants for select using (
  is_active and exists (select 1 from public.products p where p.id = product_id and p.status = 'active')
  or public.has_role('admin')
);
create policy "Admins read variants" on public.product_variants for select using (public.has_role('admin'));
create policy "Admins create variants" on public.product_variants for insert with check (public.has_role('admin'));
create policy "Admins update variants" on public.product_variants for update using (public.has_role('admin')) with check (public.has_role('admin'));
create policy "Images for active products are public" on public.product_images for select using (
  exists (select 1 from public.products p where p.id = product_id and p.status = 'active')
  or public.has_role('admin')
);
create policy "Admins manage product images" on public.product_images for all using (public.has_role('admin')) with check (public.has_role('admin'));
create policy "Admins read inventory" on public.inventory for select using (public.has_role('admin'));
create policy "Admins read inventory movements" on public.inventory_movements for select using (public.has_role('admin'));
create policy "Customers read their carts" on public.carts for select using (user_id = (select auth.uid()));
create policy "Customers manage their wishlist" on public.wishlists for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Customers manage their wishlist items" on public.wishlist_items for all using (
  exists (select 1 from public.wishlists w where w.id = wishlist_id and w.user_id = (select auth.uid()))
) with check (
  exists (select 1 from public.wishlists w where w.id = wishlist_id and w.user_id = (select auth.uid()))
);
create policy "Admins manage store settings" on public.store_settings for all using (public.has_role('admin')) with check (public.has_role('admin'));
create policy "Admins manage coupons" on public.coupons for all using (public.has_role('admin')) with check (public.has_role('admin'));
create policy "Admins read orders" on public.orders for select using (public.has_role('admin'));
create policy "Customers read their orders" on public.orders for select using (user_id = (select auth.uid()));
create policy "Admins read order items" on public.order_items for select using (public.has_role('admin'));
create policy "Customers read their order items" on public.order_items for select using (
  exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid()))
);
create policy "Admins read payments" on public.payments for select using (public.has_role('admin'));
create policy "Customers read their payments" on public.payments for select using (
  exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid()))
);
create policy "Admins read payment events" on public.payment_events for select using (public.has_role('admin'));
create policy "Published reviews are public" on public.reviews for select using (is_published or user_id = (select auth.uid()) or public.has_role('admin'));
create policy "Customers manage their own reviews" on public.reviews for insert with check (user_id = (select auth.uid()) and not is_published);
create policy "Customers edit unpublished reviews" on public.reviews for update using (user_id = (select auth.uid()) and not is_published) with check (user_id = (select auth.uid()) and not is_published);
create policy "Admins manage reviews" on public.reviews for all using (public.has_role('admin')) with check (public.has_role('admin'));

revoke all on function public.has_role(text) from public;
grant execute on function public.has_role(text) to anon, authenticated;
revoke all on function public.get_or_create_guest_cart(uuid) from public, anon, authenticated;
grant execute on function public.get_or_create_guest_cart(uuid) to anon, authenticated;
revoke all on function public.guest_cart_add_item(uuid, uuid, integer) from public, anon, authenticated;
grant execute on function public.guest_cart_add_item(uuid, uuid, integer) to anon, authenticated;
revoke all on function public.get_cart_contents(uuid) from public, anon, authenticated;
grant execute on function public.get_cart_contents(uuid) to anon, authenticated;
revoke all on function public.customer_cart_add_item(uuid, integer) from public, anon, authenticated;
grant execute on function public.customer_cart_add_item(uuid, integer) to authenticated;
revoke all on function public.set_cart_item_quantity(uuid, integer, uuid) from public, anon, authenticated;
grant execute on function public.set_cart_item_quantity(uuid, integer, uuid) to anon, authenticated;
revoke all on function public.prune_cart(uuid) from public, anon, authenticated;
grant execute on function public.prune_cart(uuid) to anon, authenticated;
revoke all on function public.clear_cart(uuid) from public, anon, authenticated;
grant execute on function public.clear_cart(uuid) to anon, authenticated;
revoke all on function public.merge_guest_cart(uuid) from public, anon, authenticated;
grant execute on function public.merge_guest_cart(uuid) to authenticated;
revoke all on function public.get_variant_availability(uuid[]) from public, anon, authenticated;
grant execute on function public.get_variant_availability(uuid[]) to anon, authenticated;
revoke all on function public.create_order_from_cart(uuid, jsonb, jsonb, text, text, uuid) from public, anon, authenticated;
grant execute on function public.create_order_from_cart(uuid, jsonb, jsonb, text, text, uuid) to authenticated;
revoke all on function public.admin_set_payment_status(uuid, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.admin_set_payment_status(uuid, text, text, text, jsonb) to authenticated;
revoke all on function public.submit_bank_transfer_receipt(uuid, text) from public, anon, authenticated;
grant execute on function public.submit_bank_transfer_receipt(uuid, text) to authenticated;
revoke all on function public.record_gateway_payment_event(uuid, text, text, text, text, jsonb) from public, anon, authenticated, service_role;
grant execute on function public.record_gateway_payment_event(uuid, text, text, text, text, jsonb) to service_role;
revoke all on function public.admin_adjust_inventory(uuid, integer, text) from public, anon, authenticated;
grant execute on function public.admin_adjust_inventory(uuid, integer, text) to authenticated;
revoke all on function public.admin_update_order_status(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_update_order_status(uuid, text) to authenticated;
revoke all on function public.admin_store_report() from public, anon, authenticated;
grant execute on function public.admin_store_report() to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('product-images', 'product-images', true, 10485760, array['image/jpeg', 'image/png', 'image/webp']),
  ('product-galleries', 'product-galleries', true, 10485760, array['image/jpeg', 'image/png', 'image/webp']),
  ('payment-receipts', 'payment-receipts', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

create policy "Product images are publicly readable" on storage.objects for select using (bucket_id in ('product-images', 'product-galleries'));
create policy "Admins upload product images" on storage.objects for insert to authenticated with check (
  bucket_id in ('product-images', 'product-galleries') and public.has_role('admin')
);
create policy "Admins update product images" on storage.objects for update to authenticated using (
  bucket_id in ('product-images', 'product-galleries') and public.has_role('admin')
) with check (bucket_id in ('product-images', 'product-galleries') and public.has_role('admin'));
create policy "Admins delete product images" on storage.objects for delete to authenticated using (
  bucket_id in ('product-images', 'product-galleries') and public.has_role('admin')
);
create policy "Customers upload their bank transfer receipts" on storage.objects for insert to authenticated with check (
  bucket_id = 'payment-receipts'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1 from public.orders o
    where o.id::text = (storage.foldername(name))[2]
      and o.user_id = (select auth.uid())
      and o.payment_method = 'manual_bank_transfer'
  )
);
create policy "Customers read their bank transfer receipts" on storage.objects for select to authenticated using (
  bucket_id = 'payment-receipts'
  and (
    public.has_role('admin')
    or (
      (storage.foldername(name))[1] = (select auth.uid())::text
      and exists (select 1 from public.orders o where o.id::text = (storage.foldername(name))[2] and o.user_id = (select auth.uid()))
    )
  )
);
create policy "Admins manage bank transfer receipts" on storage.objects for delete to authenticated using (
  bucket_id = 'payment-receipts' and public.has_role('admin')
);
