-- Road to Monopoly · esquema de base de datos (Supabase / Postgres)
-- Se ejecuta una sola vez en el SQL Editor del proyecto.

-- 1. Perfiles y roles -------------------------------------------------------
create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  name text,
  role text not null default 'pendiente' check (role in ('admin','secretaria','consulta','pendiente')),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select role from public.profiles where user_id = auth.uid()), 'ninguno');
$$;

-- El primer usuario que se registra queda como administrador; los demás quedan pendientes.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(user_id, email, role)
  values (new.id, new.email,
    case when exists (select 1 from public.profiles where role = 'admin') then 'pendiente' else 'admin' end);
  return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated
  using (user_id = auth.uid() or public.my_role() in ('admin','secretaria','consulta'));
drop policy if exists profiles_admin_update on public.profiles;
create policy profiles_admin_update on public.profiles for update to authenticated
  using (public.my_role() = 'admin') with check (public.my_role() = 'admin');
drop policy if exists profiles_self_name on public.profiles;
create policy profiles_self_name on public.profiles for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and role = public.my_role());

-- 2. Documentos de la operación -------------------------------------------
create table if not exists public.docs (
  col text not null,
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid(),
  primary key (col, id)
);
create index if not exists docs_col_idx on public.docs(col);
alter table public.docs enable row level security;
alter table public.docs replica identity full;

-- Lectura: todos los usuarios aprobados; comisiones, datos fiscales e importaciones solo administradores.
drop policy if exists docs_read on public.docs;
create policy docs_read on public.docs for select to authenticated using (
  public.my_role() = 'admin'
  or (public.my_role() in ('secretaria','consulta') and col not in ('commissions','clientSensitive','imports'))
);
-- Escritura: administradores todo; secretaria solo clientes, pagos (por verificar), documentos, tareas, seguimiento e historial.
drop policy if exists docs_insert on public.docs;
create policy docs_insert on public.docs for insert to authenticated with check (
  public.my_role() = 'admin'
  or (public.my_role() = 'secretaria' and col in ('clients','payments','documents','tasks','activity','audit'))
);
drop policy if exists docs_update on public.docs;
create policy docs_update on public.docs for update to authenticated using (
  public.my_role() = 'admin'
  or (public.my_role() = 'secretaria' and col in ('clients','payments','documents','tasks','activity','audit'))
) with check (
  public.my_role() = 'admin'
  or (public.my_role() = 'secretaria' and col in ('clients','payments','documents','tasks','activity','audit'))
);
drop policy if exists docs_delete on public.docs;
create policy docs_delete on public.docs for delete to authenticated using (
  public.my_role() = 'admin'
  or (public.my_role() = 'secretaria' and col in ('tasks','activity'))
);

-- Historial automático de cambios (respaldo de cada versión, no se puede borrar desde la app)
create table if not exists public.docs_history (
  hid bigserial primary key,
  col text, id text, op text, data jsonb,
  at timestamptz not null default now(), by uuid default auth.uid()
);
alter table public.docs_history enable row level security;
drop policy if exists hist_read on public.docs_history;
create policy hist_read on public.docs_history for select to authenticated using (public.my_role() = 'admin');
create or replace function public.docs_track() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    insert into public.docs_history(col,id,op,data) values (old.col, old.id, 'delete', old.data);
    return old;
  end if;
  insert into public.docs_history(col,id,op,data) values (new.col, new.id, lower(tg_op), new.data);
  new.updated_at := now();
  return new;
end; $$;
drop trigger if exists docs_track_trg on public.docs;
create trigger docs_track_trg before insert or update or delete on public.docs
  for each row execute function public.docs_track();

-- Tiempo real
do $$ begin
  alter publication supabase_realtime add table public.docs;
exception when duplicate_object then null; end $$;

-- 3. Archivos privados ----------------------------------------------------
insert into storage.buckets (id, name, public) values ('rtm', 'rtm', false)
  on conflict (id) do nothing;
drop policy if exists rtm_files_read on storage.objects;
create policy rtm_files_read on storage.objects for select to authenticated
  using (bucket_id = 'rtm' and public.my_role() in ('admin','secretaria','consulta'));
drop policy if exists rtm_files_insert on storage.objects;
create policy rtm_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'rtm' and public.my_role() in ('admin','secretaria'));
drop policy if exists rtm_files_delete on storage.objects;
create policy rtm_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'rtm' and public.my_role() = 'admin');

-- 4. Permisos de la API (las reglas RLS de arriba deciden qué ve cada quien)
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.docs to authenticated;
grant select, update on public.profiles to authenticated;
grant select on public.docs_history to authenticated;
grant execute on function public.my_role() to authenticated;
