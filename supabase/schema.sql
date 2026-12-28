-- =====================================================================
-- Guía Telefónica Institucional — Intendencia Departamental de Rivera
-- Esquema para Supabase (PostgreSQL)
-- Ejecutar en: Supabase Dashboard -> SQL Editor -> New Query -> Run
-- =====================================================================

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

-- Historial de cambios (Auditoría)
create table if not exists public.guia_historial (
  id bigserial primary key,
  accion text not null, -- 'alta' | 'edicion' | 'baja' | 'sistema'
  contacto_id text,
  contacto_nombre text not null,
  detalle text not null default '',
  usuario text not null default 'Gestión Interna',
  creado_en timestamptz not null default now()
);

-- Reportes / sugerencias de corrección enviadas por ciudadanos o funcionarios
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

-- Row Level Security (RLS)
alter table public.guia_contactos enable row level security;
alter table public.guia_historial enable row level security;
alter table public.guia_sugerencias enable row level security;

-- Lectura pública de la guía
create policy "Lectura publica de guia_contactos"
  on public.guia_contactos for select
  using (true);

-- Lectura de historial para gestión
create policy "Lectura publica de guia_historial"
  on public.guia_historial for select
  using (true);

-- Cualquiera puede enviar sugerencias de corrección
create policy "Insercion publica de guia_sugerencias"
  on public.guia_sugerencias for insert
  with check (true);

create policy "Lectura publica de guia_sugerencias"
  on public.guia_sugerencias for select
  using (true);

-- Escritura en contactos e historial (para entorno interno)
-- IMPORTANTE: Cuando actives Supabase Auth, cambia `using (true)` por `auth.role() = 'authenticated'`
create policy "Escritura guia_contactos"
  on public.guia_contactos for all
  using (true)
  with check (true);

create policy "Escritura guia_historial"
  on public.guia_historial for insert
  with check (true);
