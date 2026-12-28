-- =====================================================================
-- Tabla de Usuarios y Permisos Especiales — Guía Telefónica IDR
-- Ejecutar UNA sola vez en: Supabase -> SQL Editor -> New Query -> Run
-- =====================================================================

create table if not exists public.guia_usuarios (
  email text primary key,
  nombre text not null default '',
  rol text not null default 'operador'
    check (rol in ('superadmin', 'editor', 'operador')),
  activo boolean not null default true,
  notas text not null default '',
  creado_en timestamptz not null default now(),
  modificado_en timestamptz not null default now()
);

alter table public.guia_usuarios enable row level security;

drop policy if exists "Admins leen guia_usuarios" on public.guia_usuarios;
drop policy if exists "Admins gestionan guia_usuarios" on public.guia_usuarios;

-- Solo usuarios autenticados pueden consultar y gestionar permisos
create policy "Admins leen guia_usuarios"
  on public.guia_usuarios for select
  using (auth.role() = 'authenticated');

create policy "Admins gestionan guia_usuarios"
  on public.guia_usuarios for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

-- Habilitar Realtime para que los cambios de rol se reflejen en vivo
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'guia_usuarios'
  ) then
    alter publication supabase_realtime add table public.guia_usuarios;
  end if;
end $$;

-- Semilla inicial: superadministrador principal (cambia el correo si usas otro)
insert into public.guia_usuarios (email, nombre, rol, activo, notas)
values ('benuralvesrodriguez@gmail.com', 'Benur', 'superadmin', true, 'Administrador principal de la guía')
on conflict (email) do update
  set rol = 'superadmin', activo = true;
