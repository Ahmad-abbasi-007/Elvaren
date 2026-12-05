create or replace function public.admin_delete_cancelled_failed_order(p_order_id uuid)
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
    or payment_record.id is null
    or payment_record.provider <> order_record.payment_method
    or payment_record.status <> 'failed' then
    raise exception 'Only cancelled orders with a failed payment can be permanently deleted';
  end if;

  delete from public.inventory_movements
  where reference_type = 'order' and reference_id = p_order_id;
  delete from public.payments where id = payment_record.id;
  delete from public.orders where id = p_order_id;
end;
$$;

revoke all on function public.admin_delete_cancelled_failed_order(uuid) from public, anon, authenticated;
grant execute on function public.admin_delete_cancelled_failed_order(uuid) to authenticated;
