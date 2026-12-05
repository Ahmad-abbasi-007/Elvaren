create or replace function public.admin_delete_product(p_product_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.has_role('admin') then
    raise exception 'Administrator access required';
  end if;

  perform 1 from public.products where id = p_product_id for update;
  if not found then
    raise exception 'Product not found';
  end if;

  if exists (
    select 1
    from public.order_items oi
    left join public.product_variants pv on pv.id = oi.variant_id
    where oi.product_id = p_product_id or pv.product_id = p_product_id
  ) then
    raise exception 'Products with order history cannot be permanently deleted; archive this product instead';
  end if;

  delete from public.inventory_movements
  where variant_id in (
    select id from public.product_variants where product_id = p_product_id
  );
  delete from public.products where id = p_product_id;
end;
$$;

create or replace function public.admin_delete_failed_transfer_order(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  order_record public.orders%rowtype;
  payment_record public.payments%rowtype;
begin
  if not public.has_role('admin') then
    raise exception 'Administrator access required';
  end if;

  select * into order_record
  from public.orders
  where id = p_order_id
  for update;
  if order_record.id is null then
    raise exception 'Order not found';
  end if;

  select * into payment_record
  from public.payments
  where order_id = p_order_id
  for update;
  if order_record.status <> 'cancelled'
    or order_record.payment_method <> 'manual_bank_transfer'
    or payment_record.id is null
    or payment_record.provider <> 'manual_bank_transfer'
    or payment_record.status <> 'failed' then
    raise exception 'Only cancelled orders with a failed bank transfer can be permanently deleted';
  end if;

  delete from public.inventory_movements
  where reference_type = 'order' and reference_id = p_order_id;
  delete from public.payments where id = payment_record.id;
  delete from public.orders where id = p_order_id;
end;
$$;

revoke all on function public.admin_delete_product(uuid) from public, anon, authenticated;
grant execute on function public.admin_delete_product(uuid) to authenticated;
revoke all on function public.admin_delete_failed_transfer_order(uuid) from public, anon, authenticated;
grant execute on function public.admin_delete_failed_transfer_order(uuid) to authenticated;
