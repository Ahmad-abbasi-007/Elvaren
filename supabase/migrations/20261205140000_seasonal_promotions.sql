alter table public.store_settings
  add column promotion_title text,
  add column promotion_discount_percent integer,
  add column promotion_starts_at timestamptz,
  add column promotion_ends_at timestamptz,
  add constraint store_settings_promotion_fields_check check (
    (
      promotion_title is null
      and promotion_discount_percent is null
      and promotion_starts_at is null
      and promotion_ends_at is null
    )
    or (
      promotion_title is not null
      and char_length(btrim(promotion_title)) between 2 and 100
      and promotion_discount_percent is not null
      and promotion_discount_percent between 1 and 100
      and promotion_starts_at is not null
      and promotion_ends_at is not null
      and promotion_ends_at > promotion_starts_at
    )
  );

create or replace function public.get_public_promotion()
returns table (title text, discount_percent integer, ends_at timestamptz)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    s.promotion_title,
    s.promotion_discount_percent,
    s.promotion_ends_at
  from public.store_settings s
  where s.id = true
    and s.promotion_starts_at <= now()
    and s.promotion_ends_at > now();
$$;
revoke all on function public.get_public_promotion() from public, anon, authenticated;
grant execute on function public.get_public_promotion() to anon, authenticated;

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
  available_quantity integer,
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
  select
    v.id,
    p.id,
    v.sku,
    p.name,
    v.size,
    v.colour,
    case
      when s.promotion_discount_percent is not null
        and s.promotion_starts_at <= now()
        and s.promotion_ends_at > now()
      then round(
        coalesce(v.price_paisa, p.price_paisa)::numeric
        * (100 - s.promotion_discount_percent)::numeric / 100
      )::integer
      else coalesce(v.price_paisa, p.price_paisa)::integer
    end,
    ci.quantity,
    i.quantity_on_hand > i.reserved_quantity,
    greatest(i.quantity_on_hand - i.reserved_quantity, 0)::integer,
    (select pi.storage_path from public.product_images pi where pi.product_id = p.id order by pi.is_primary desc, pi.sort_order limit 1)
  from public.cart_items ci
  join public.product_variants v on v.id = ci.variant_id and v.is_active
  join public.products p on p.id = v.product_id and p.status = 'active'
  join public.inventory i on i.variant_id = v.id
  join public.store_settings s on s.id = true
  where ci.cart_id = target_cart;
end;
$$;
revoke all on function public.get_cart_contents(uuid) from public, anon, authenticated;
grant execute on function public.get_cart_contents(uuid) to anon, authenticated;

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
  promotion_percent integer;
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

  select s.promotion_discount_percent into promotion_percent
  from public.store_settings s
  where s.id = true
    and s.promotion_discount_percent is not null
    and s.promotion_starts_at <= now()
    and s.promotion_ends_at > now()
  for share;

  select sum(
    ci.quantity::bigint * round(
      coalesce(v.price_paisa, p.price_paisa)::numeric
      * case
          when promotion_percent is not null
          then (100 - promotion_percent)::numeric / 100
          else 1
        end
    )::bigint
  ) into subtotal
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
      p.name as product_name,
      round(
        coalesce(v.price_paisa, p.price_paisa)::numeric
        * case
            when promotion_percent is not null
            then (100 - promotion_percent)::numeric / 100
            else 1
          end
      )::integer as unit_price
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
revoke all on function public.create_order_from_cart(uuid, jsonb, jsonb, text, text, uuid) from public, anon, authenticated;
grant execute on function public.create_order_from_cart(uuid, jsonb, jsonb, text, text, uuid) to authenticated;
