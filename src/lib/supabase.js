import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
  supabaseAnonKey &&
  !supabaseUrl.includes('TU-PROYECTO') &&
  !supabaseAnonKey.includes('TU-ANON-KEY')
);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

/**
 * Mapeo entre nombres de columna snake_case (Postgres / Supabase)
 * y propiedades camelCase en el frontend.
 */
export function dbRowToEntry(row) {
  return {
    id: row.id,
    nombre: row.nombre,
    direccion: row.direccion,
    internos: Array.isArray(row.internos) ? row.internos : [],
    telefonos: Array.isArray(row.telefonos) ? row.telefonos : [],
    whatsapp: Array.isArray(row.whatsapp) ? row.whatsapp : [],
    fax: Array.isArray(row.fax) ? row.fax : [],
    emails: Array.isArray(row.emails) ? row.emails : [],
    notas: row.notas || '',
    keywords: row.keywords || '',
    esCabecera: Boolean(row.es_cabecera),
    verificado: Boolean(row.verificado),
    actualizado: row.actualizado || new Date().toISOString().slice(0, 10),
  };
}

export function entryToDbRow(entry) {
  return {
    id: entry.id,
    nombre: entry.nombre,
    direccion: entry.direccion,
    internos: entry.internos || [],
    telefonos: entry.telefonos || [],
    whatsapp: entry.whatsapp || [],
    fax: entry.fax || [],
    emails: entry.emails || [],
    notas: entry.notas || '',
    keywords: entry.keywords || '',
    es_cabecera: Boolean(entry.esCabecera),
    verificado: Boolean(entry.verificado),
    actualizado: entry.actualizado || new Date().toISOString().slice(0, 10),
  };
}

export async function fetchDirectoryFromSupabase() {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('guia_contactos')
    .select('*')
    .order('direccion', { ascending: true })
    .order('es_cabecera', { ascending: false })
    .order('nombre', { ascending: true });
  if (error) throw error;
  return data.map(dbRowToEntry);
}

export async function upsertEntryInSupabase(entry) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('guia_contactos')
    .upsert(entryToDbRow(entry))
    .select()
    .single();
  if (error) throw error;
  return dbRowToEntry(data);
}

export async function deleteEntryInSupabase(id) {
  if (!supabase) return null;
  const { error } = await supabase.from('guia_contactos').delete().eq('id', id);
  if (error) throw error;
  return true;
}

export async function logAuditInSupabase(logItem) {
  if (!supabase) return null;
  const { error } = await supabase.from('guia_historial').insert({
    accion: logItem.accion,
    contacto_id: logItem.contactoId || null,
    contacto_nombre: logItem.contactoNombre,
    detalle: logItem.detalle,
    usuario: logItem.usuario || 'Gestión Interna',
  });
  if (error) console.warn('Audit log sync warning:', error.message);
}

export async function fetchAuditFromSupabase() {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('guia_historial')
    .select('*')
    .order('creado_en', { ascending: false })
    .limit(50);
  if (error) throw error;
  return data.map((r) => ({
    id: r.id,
    accion: r.accion,
    contactoId: r.contacto_id,
    contactoNombre: r.contacto_nombre,
    detalle: r.detalle,
    usuario: r.usuario,
    fecha: r.creado_en,
  }));
}

export async function createSuggestionInSupabase(suggestion) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('guia_sugerencias')
    .insert({
      contacto_id: suggestion.contactoId || null,
      contacto_nombre: suggestion.contactoNombre,
      tipo: suggestion.tipo,
      mensaje: suggestion.mensaje,
      propuesta: suggestion.propuesta || '',
      estado: 'pendiente',
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}
