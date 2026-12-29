-- =====================================================================
-- BLINDAJE DE SEGURIDAD (RLS por Rol + Anti-Spam) — Guía Telefónica IDR
-- Ejecutar UNA vez en: Supabase -> SQL Editor -> New Query -> Run
-- Es seguro re-ejecutarlo sobre una base ya creada.
-- =====================================================================

-- 1. Función segura que devuelve el rol del usuario autenticado SOLO si está activo
create or replace function public.mi_rol_guia()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select rol
  from public.guia_usuarios
  where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    and activo = true
  limit 1;
$$;

revoke all on function public.mi_rol_guia() from public;
grant execute on function public.mi_rol_guia() to anon, authenticated;

-- 2. Restricciones anti-spam y validación en guia_sugerencias
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'chk_sug_tipo'
  ) then
    alter table public.guia_sugerencias
      add constraint chk_sug_tipo
      check (tipo in ('correccion', 'nuevo', 'baja', 'otro'));
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'chk_sug_mensaje_len'
  ) then
    alter table public.guia_sugerencias
      add constraint chk_sug_mensaje_len
      check (char_length(trim(mensaje)) between 5 and 1000);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'chk_sug_nombre_len'
  ) then
    alter table public.guia_sugerencias
      add constraint chk_sug_nombre_len
      check (char_length(trim(contacto_nombre)) between 2 and 160);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'chk_sug_propuesta_len'
  ) then
    alter table public.guia_sugerencias
      add constraint chk_sug_propuesta_len
      check (char_length(propuesta) <= 300);
  end if;
end $$;

-- 3. Asegurar RLS habilitado en todas las tablas
alter table public.guia_contactos enable row level security;
alter table public.guia_historial enable row level security;
alter table public.guia_sugerencias enable row level security;
alter table public.guia_usuarios enable row level security;

-- 4. Reemplazar políticas anteriores amplias por políticas estrictas por ROL

-- --- guia_contactos ---
drop policy if exists "Lectura publica de guia_contactos" on public.guia_contactos;
drop policy if exists "Escritura guia_contactos" on public.guia_contactos;
drop policy if exists "Admins escriben guia_contactos" on public.guia_contactos;
drop policy if exists "Editores insertan guia_contactos" on public.guia_contactos;
drop policy if exists "Editores actualizan guia_contactos" on public.guia_contactos;
drop policy if exists "Superadmin elimina guia_contactos" on public.guia_contactos;

-- Todos pueden leer la guía pública
create policy "Lectura publica de guia_contactos"
  on public.guia_contactos for select
  using (true);

-- Solo superadmin y editor activos pueden agregar o editar
create policy "Editores insertan guia_contactos"
  on public.guia_contactos for insert
  with check (public.mi_rol_guia() in ('superadmin', 'editor'));

create policy "Editores actualizan guia_contactos"
  on public.guia_contactos for update
  using (public.mi_rol_guia() in ('superadmin', 'editor'))
  with check (public.mi_rol_guia() in ('superadmin', 'editor'));

-- Solo superadmin activo puede eliminar permanentemente una oficina
create policy "Superadmin elimina guia_contactos"
  on public.guia_contactos for delete
  using (public.mi_rol_guia() = 'superadmin');

-- --- guia_usuarios ---
drop policy if exists "Admins leen guia_usuarios" on public.guia_usuarios;
drop policy if exists "Admins gestionan guia_usuarios" on public.guia_usuarios;
drop policy if exists "Lectura propia o superadmin guia_usuarios" on public.guia_usuarios;
drop policy if exists "Superadmin gestiona guia_usuarios" on public.guia_usuarios;

-- Un usuario activo puede ver solo su propio registro; superadmin ve todos
create policy "Lectura propia o superadmin guia_usuarios"
  on public.guia_usuarios for select
  using (
    public.mi_rol_guia() = 'superadmin'
    or lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

-- SOLO superadmin puede crear, cambiar roles, suspender o eliminar usuarios
create policy "Superadmin gestiona guia_usuarios"
  on public.guia_usuarios for all
  using (public.mi_rol_guia() = 'superadmin')
  with check (public.mi_rol_guia() = 'superadmin');

-- --- guia_historial ---
drop policy if exists "Lectura publica de guia_historial" on public.guia_historial;
drop policy if exists "Escritura guia_historial" on public.guia_historial;
drop policy if exists "Admins leen guia_historial" on public.guia_historial;
drop policy if exists "Admins escriben guia_historial" on public.guia_historial;

create policy "Admins leen guia_historial"
  on public.guia_historial for select
  using (public.mi_rol_guia() in ('superadmin', 'editor'));

create policy "Admins escriben guia_historial"
  on public.guia_historial for insert
  with check (
    public.mi_rol_guia() in ('superadmin', 'editor', 'operador')
    and char_length(trim(contacto_nombre)) > 0
  );

-- --- guia_sugerencias ---
drop policy if exists "Insercion publica de guia_sugerencias" on public.guia_sugerencias;
drop policy if exists "Lectura publica de guia_sugerencias" on public.guia_sugerencias;
drop policy if exists "Admins gestionan guia_sugerencias" on public.guia_sugerencias;
drop policy if exists "Equipo lee guia_sugerencias" on public.guia_sugerencias;
drop policy if exists "Editores actualizan guia_sugerencias" on public.guia_sugerencias;
drop policy if exists "Superadmin elimina guia_sugerencias" on public.guia_sugerencias;

-- Cualquiera puede enviar un reporte válido en estado 'pendiente'
create policy "Insercion publica de guia_sugerencias"
  on public.guia_sugerencias for insert
  with check (
    estado = 'pendiente'
    and tipo in ('correccion', 'nuevo', 'baja', 'otro')
    and char_length(trim(mensaje)) between 5 and 1000
    and char_length(trim(contacto_nombre)) between 2 and 160
    and char_length(propuesta) <= 300
  );

-- Solo personal autorizado activo puede leer reportes
create policy "Equipo lee guia_sugerencias"
  on public.guia_sugerencias for select
  using (public.mi_rol_guia() in ('superadmin', 'editor', 'operador'));

-- Solo superadmin y editor pueden marcar reportes como resueltos
create policy "Editores actualizan guia_sugerencias"
  on public.guia_sugerencias for update
  using (public.mi_rol_guia() in ('superadmin', 'editor'))
  with check (public.mi_rol_guia() in ('superadmin', 'editor'));

-- Solo superadmin puede borrar reportes
create policy "Superadmin elimina guia_sugerencias"
  on public.guia_sugerencias for delete
  using (public.mi_rol_guia() = 'superadmin');

-- 5. Nota importante:
-- Asegúrate también en Supabase -> Authentication -> Sign In / Providers
-- de DESACTIVAR "Allow new users to sign up" (registro público).
