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
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;

/**
 * Mapeo entre columnas snake_case (Postgres / Supabase)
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
    modificado_en: new Date().toISOString(),
  };
}

export function dbRowToAudit(row) {
  return {
    id: String(row.id),
    accion: row.accion,
    contactoId: row.contacto_id,
    contactoNombre: row.contacto_nombre,
    detalle: row.detalle,
    usuario: row.usuario,
    fecha: row.creado_en,
  };
}

export function dbRowToSuggestion(row) {
  return {
    id: String(row.id),
    contactoId: row.contacto_id,
    contactoNombre: row.contacto_nombre,
    tipo: row.tipo,
    mensaje: row.mensaje,
    propuesta: row.propuesta || '',
    estado: row.estado || 'pendiente',
    fecha: row.creado_en,
  };
}

// ---------- Auth ----------
export async function signInAdmin(email, password) {
  if (!supabase) throw new Error('Supabase no está configurado.');
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data.user;
}

export async function signOutAdmin() {
  if (!supabase) return;
  await supabase.auth.signOut();
}

// ---------- Contactos ----------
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

export async function bulkUpsertEntriesInSupabase(entries) {
  if (!supabase) return null;
  const rows = entries.map(entryToDbRow);
  const { error } = await supabase.from('guia_contactos').upsert(rows);
  if (error) throw error;
  return true;
}

export async function deleteEntryInSupabase(id) {
  if (!supabase) return null;
  const { error } = await supabase.from('guia_contactos').delete().eq('id', id);
  if (error) throw error;
  return true;
}

// ---------- Historial ----------
export async function logAuditInSupabase(logItem) {
  if (!supabase) return null;
  const { error } = await supabase.from('guia_historial').insert({
    accion: logItem.accion,
    contacto_id: logItem.contactoId || null,
    contacto_nombre: logItem.contactoNombre,
    detalle: logItem.detalle,
    usuario: logItem.usuario || 'Administrador',
  });
  if (error) console.warn('Audit log sync warning:', error.message);
}

export async function fetchAuditFromSupabase() {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('guia_historial')
    .select('*')
    .order('creado_en', { ascending: false })
    .limit(60);
  if (error) throw error;
  return data.map(dbRowToAudit);
}

// ---------- Sugerencias ----------
export async function fetchSuggestionsFromSupabase() {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('guia_sugerencias')
    .select('*')
    .order('creado_en', { ascending: false })
    .limit(60);
  if (error) throw error;
  return data.map(dbRowToSuggestion);
}

export async function createSuggestionInSupabase(suggestion) {
  if (!supabase) return null;
  const { error } = await supabase.from('guia_sugerencias').insert({
    contacto_id: suggestion.contactoId || null,
    contacto_nombre: suggestion.contactoNombre,
    tipo: suggestion.tipo,
    mensaje: suggestion.mensaje,
    propuesta: suggestion.propuesta || '',
    estado: 'pendiente',
  });
  if (error) throw error;
  return true;
}

export async function updateSuggestionStatusInSupabase(id, estado) {
  if (!supabase) return null;
  const numericId = Number(id);
  const { error } = await supabase
    .from('guia_sugerencias')
    .update({ estado })
    .eq('id', Number.isNaN(numericId) ? id : numericId);
  if (error) throw error;
  return true;
}

export async function deleteSuggestionInSupabase(id) {
  if (!supabase) return null;
  const numericId = Number(id);
  const { error } = await supabase
    .from('guia_sugerencias')
    .delete()
    .eq('id', Number.isNaN(numericId) ? id : numericId);
  if (error) throw error;
  return true;
}

// ---------- Usuarios y Permisos ----------
export function dbRowToUsuario(row) {
  return {
    email: row.email,
    nombre: row.nombre || '',
    rol: row.rol || 'operador',
    activo: row.activo !== false,
    notas: row.notas || '',
    actualizado: row.modificado_en || row.creado_en || new Date().toISOString(),
  };
}

export async function fetchUsuariosFromSupabase() {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('guia_usuarios')
    .select('*')
    .order('rol', { ascending: false })
    .order('email', { ascending: true });
  if (error) throw error;
  return data.map(dbRowToUsuario);
}

export async function upsertUsuarioInSupabase(user) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('guia_usuarios')
    .upsert({
      email: user.email.trim().toLowerCase(),
      nombre: user.nombre?.trim() || '',
      rol: user.rol || 'editor',
      activo: user.activo !== false,
      notas: user.notas?.trim() || '',
      modificado_en: new Date().toISOString(),
    })
    .select()
    .single();
  if (error) throw error;
  return dbRowToUsuario(data);
}

export async function deleteUsuarioInSupabase(email) {
  if (!supabase) return null;
  const { error } = await supabase
    .from('guia_usuarios')
    .delete()
    .eq('email', email.trim().toLowerCase());
  if (error) throw error;
  return true;
}
