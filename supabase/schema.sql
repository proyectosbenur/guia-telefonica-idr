-- =====================================================================
-- Guía Telefónica Institucional — Intendencia Departamental de Rivera
-- Esquema para Supabase (PostgreSQL + Auth + Realtime)
-- Ejecutar en: Supabase Dashboard -> SQL Editor -> New Query -> Run
-- =====================================================================

-- 1. Tabla principal de contactos
create table if not exists public.guia_contactos (
  id text primary key,
  nombre text not null,
  direccion text not null,
  internos text[] not null default '{}',
  telefonos text[] not null default '{}',
  whatsapp text[] not null default '{}',
  fax text[] not null default '{}',
  emails text[] not null default '{}',
  notas text not null default '',
  keywords text not null default '',
  es_cabecera boolean not null default false,
  verificado boolean not null default true,
  actualizado text not null default to_char(now(), 'YYYY-MM-DD'),
  creado_en timestamptz not null default now(),
  modificado_en timestamptz not null default now()
);

create index if not exists idx_guia_contactos_direccion
  on public.guia_contactos (direccion);

-- 2. Historial de cambios (Auditoría)
create table if not exists public.guia_historial (
  id bigserial primary key,
  accion text not null, -- 'alta' | 'edicion' | 'baja' | 'sistema'
  contacto_id text,
  contacto_nombre text not null,
  detalle text not null default '',
  usuario text not null default 'Administrador',
  creado_en timestamptz not null default now()
);

-- 3. Reportes / sugerencias de corrección enviadas por ciudadanos o funcionarios
create table if not exists public.guia_sugerencias (
  id bigserial primary key,
  contacto_id text,
  contacto_nombre text not null,
  tipo text not null default 'correccion',
  mensaje text not null,
  propuesta text not null default '',
  estado text not null default 'pendiente', -- 'pendiente' | 'resuelto'
  creado_en timestamptz not null default now()
);

-- 4. Row Level Security (RLS)
alter table public.guia_contactos enable row level security;
alter table public.guia_historial enable row level security;
alter table public.guia_sugerencias enable row level security;

-- Limpiar políticas previas si se vuelve a ejecutar este script
drop policy if exists "Lectura publica de guia_contactos" on public.guia_contactos;
drop policy if exists "Escritura guia_contactos" on public.guia_contactos;
drop policy if exists "Admins escriben guia_contactos" on public.guia_contactos;

drop policy if exists "Lectura publica de guia_historial" on public.guia_historial;
drop policy if exists "Escritura guia_historial" on public.guia_historial;
drop policy if exists "Admins leen guia_historial" on public.guia_historial;
drop policy if exists "Admins escriben guia_historial" on public.guia_historial;

drop policy if exists "Insercion publica de guia_sugerencias" on public.guia_sugerencias;
drop policy if exists "Lectura publica de guia_sugerencias" on public.guia_sugerencias;
drop policy if exists "Admins gestionan guia_sugerencias" on public.guia_sugerencias;

-- Contactos: lectura pública para todos; edición solo administradores autenticados
create policy "Lectura publica de guia_contactos"
  on public.guia_contactos for select
  using (true);

create policy "Admins escriben guia_contactos"
  on public.guia_contactos for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

-- Historial: solo administradores autenticados pueden ver y registrar auditoría
create policy "Admins leen guia_historial"
  on public.guia_historial for select
  using (auth.role() = 'authenticated');

create policy "Admins escriben guia_historial"
  on public.guia_historial for insert
  with check (auth.role() = 'authenticated');

-- Sugerencias: cualquiera puede enviar un reporte; solo administradores ven/resuelven/eliminan
create policy "Insercion publica de guia_sugerencias"
  on public.guia_sugerencias for insert
  with check (true);

create policy "Admins gestionan guia_sugerencias"
  on public.guia_sugerencias for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

-- 5. Habilitar Supabase Realtime para cambios en vivo
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'guia_contactos'
  ) then
    alter publication supabase_realtime add table public.guia_contactos;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'guia_sugerencias'
  ) then
    alter publication supabase_realtime add table public.guia_sugerencias;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'guia_historial'
  ) then
    alter publication supabase_realtime add table public.guia_historial;
  end if;
end $$;
