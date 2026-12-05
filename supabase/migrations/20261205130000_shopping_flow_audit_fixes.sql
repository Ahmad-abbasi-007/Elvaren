drop function if exists public.get_variant_availability(uuid[]);
create function public.get_variant_availability(p_variant_ids uuid[])
returns table (variant_id uuid, in_stock boolean, available_quantity integer)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    v.id,
    coalesce(i.quantity_on_hand > i.reserved_quantity, false),
    greatest(coalesce(i.quantity_on_hand - i.reserved_quantity, 0), 0)::integer
  from public.product_variants v
  left join public.inventory i on i.variant_id = v.id
  join public.products p on p.id = v.product_id and p.status = 'active'
  where v.id = any(p_variant_ids) and v.is_active;
$$;
revoke all on function public.get_variant_availability(uuid[]) from public, anon, authenticated;
grant execute on function public.get_variant_availability(uuid[]) to anon, authenticated;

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
  if coalesce(existing_quantity, 0) + p_quantity > least(available, 99) then raise exception 'Insufficient stock'; end if;
  insert into public.cart_items (cart_id, variant_id, quantity)
  values (target_cart, p_variant_id, p_quantity)
  on conflict (cart_id, variant_id) do update set quantity = public.cart_items.quantity + excluded.quantity;
end;
$$;

drop function if exists public.get_cart_contents(uuid);
create function public.get_cart_contents(p_guest_token uuid default null)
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
    coalesce(v.price_paisa, p.price_paisa)::integer,
    ci.quantity,
    i.quantity_on_hand > i.reserved_quantity,
    greatest(i.quantity_on_hand - i.reserved_quantity, 0)::integer,
    (select pi.storage_path from public.product_images pi where pi.product_id = p.id order by pi.is_primary desc, pi.sort_order limit 1)
  from public.cart_items ci
  join public.product_variants v on v.id = ci.variant_id and v.is_active
  join public.products p on p.id = v.product_id and p.status = 'active'
  join public.inventory i on i.variant_id = v.id
  where ci.cart_id = target_cart;
end;
$$;
revoke all on function public.get_cart_contents(uuid) from public, anon, authenticated;
grant execute on function public.get_cart_contents(uuid) to anon, authenticated;

create or replace function public.get_public_shipping_settings()
returns table (shipping_fee_paisa integer, free_shipping_threshold_paisa integer)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select s.shipping_fee_paisa, s.free_shipping_threshold_paisa
  from public.store_settings s
  where s.id = true;
$$;
revoke all on function public.get_public_shipping_settings() from public, anon, authenticated;
grant execute on function public.get_public_shipping_settings() to anon, authenticated;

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

  if p_status in ('cancelled', 'returned') and exists (
    select 1 from public.payments payment
    where payment.order_id = p_order_id and payment.status = 'paid'
  ) then
    raise exception 'Mark the payment refunded before cancelling or returning this order';
  end if;
  if p_status = 'delivered' and order_record.payment_method = 'cod' and exists (
    select 1 from public.payments payment
    where payment.order_id = p_order_id and payment.status <> 'paid'
  ) then
    raise exception 'Record cash collection before marking this COD order delivered';
  end if;
  if p_status in ('processing', 'shipped', 'delivered')
    and order_record.payment_method = 'manual_bank_transfer'
    and exists (
      select 1 from public.payments payment
      where payment.order_id = p_order_id and payment.status <> 'paid'
    ) then
    raise exception 'Verify the bank transfer before fulfilling this order';
  end if;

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
