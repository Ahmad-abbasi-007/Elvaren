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
  insert into public.user_roles (user_id, role)
  values (new.id, 'customer');
  return new;
end;
$$;

create or replace function public.promote_verified_store_admin()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.email_confirmed_at is not null
    and (old.email_confirmed_at is null or lower(coalesce(old.email, '')) <> lower(coalesce(new.email, '')))
    and lower(coalesce(new.email, '')) = 'syedsanaullahshah546@gmail.com'
  then
    insert into public.user_roles (user_id, role)
    values (new.id, 'admin')
    on conflict (user_id, role) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists promote_verified_store_admin on auth.users;
create trigger promote_verified_store_admin
  after update of email_confirmed_at, email on auth.users
  for each row execute function public.promote_verified_store_admin();

insert into public.user_roles (user_id, role)
select u.id, 'admin'
from auth.users u
where lower(u.email) = 'syedsanaullahshah546@gmail.com'
  and u.email_confirmed_at is not null
on conflict (user_id, role) do nothing;
