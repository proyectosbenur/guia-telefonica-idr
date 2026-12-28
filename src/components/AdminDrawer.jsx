import { useState, useRef } from 'react';
import {
  X,
  Download,
  Upload,
  RotateCcw,
  Database,
  History,
  Flag,
  Check,
  Trash2,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import { exportToCSV, exportToJSON } from '../utils/formatters';
import { isSupabaseConfigured } from '../lib/supabase';

export function AdminDrawer({
  isOpen,
  onClose,
  entries,
  auditLog,
  suggestions,
  authUser,
  realtimeStatus,
  onOpenLogin,
  onSignOut,
  onResolveSuggestion,
  onEditFromSuggestion,
  onImportEntries,
  onResetOfficial,
}) {
  const [tab, setTab] = useState('datos');
  const fileRef = useRef(null);

  if (!isOpen) return null;

  const pendingSuggestions = suggestions.filter((s) => s.estado === 'pendiente');

  const handleFileImport = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result || '[]'));
        if (Array.isArray(parsed) && parsed.length > 0 && parsed[0].nombre) {
          onImportEntries(parsed);
        } else {
          alert('El archivo JSON no tiene el formato válido de la guía.');
        }
      } catch {
        alert('No se pudo leer el archivo JSON. Verifique el formato.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="drawer-panel">
        <div className="drawer-header">
          <div>
            <h2>Panel de Gestión y Respaldo</h2>
            <p className="modal-subtitle">
              Administre actualizaciones, sugerencias y sincronización de la guía.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Cerrar panel"
          >
            <X size={18} />
          </button>
        </div>

        <div className="drawer-tabs">
          <button
            type="button"
            className={`drawer-tab ${tab === 'datos' ? 'active' : ''}`}
            onClick={() => setTab('datos')}
          >
            <Database size={14} />
            Datos y Nube
          </button>
          <button
            type="button"
            className={`drawer-tab ${tab === 'sugerencias' ? 'active' : ''}`}
            onClick={() => setTab('sugerencias')}
          >
            <Flag size={14} />
            Reportes
            {pendingSuggestions.length > 0 && (
              <span className="badge-count">{pendingSuggestions.length}</span>
            )}
          </button>
          <button
            type="button"
            className={`drawer-tab ${tab === 'historial' ? 'active' : ''}`}
            onClick={() => setTab('historial')}
          >
            <History size={14} />
            Historial
          </button>
        </div>

        <div className="drawer-body">
          {tab === 'datos' && (
            <>
              <div className="panel-box">
                <h4>
                  <ShieldCheck size={16} color={isSupabaseConfigured ? 'var(--idr-green)' : 'var(--idr-amber)'} />
                  Estado de base de datos:{' '}
                  {isSupabaseConfigured
                    ? realtimeStatus === 'SUBSCRIBED'
                      ? 'Supabase En Vivo'
                      : 'Supabase conectado'
                    : 'Modo Local (navegador)'}
                </h4>
                <p>
                  {isSupabaseConfigured
                    ? authUser
                      ? `Sesión activa como ${authUser.email}. Cada cambio se guarda en Supabase y se actualiza en tiempo real para todos los usuarios.`
                      : 'La guía está sincronizada en tiempo real. Inicie sesión como administrador para editar números, aprobar reportes o ver el historial.'
                    : 'La guía funciona al 100% con persistencia local. Cuando agregue VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en Vercel, se activarán el login de administrador y los cambios en tiempo real.'}
                </p>
                {isSupabaseConfigured && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
                    {authUser ? (
                      <button type="button" className="btn btn-sm" onClick={onSignOut}>
                        Cerrar sesión
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => {
                          onClose();
                          onOpenLogin();
                        }}
                      >
                        Iniciar sesión Admin
                      </button>
                    )}
                  </div>
                )}
                {!isSupabaseConfigured && (
                  <p style={{ fontFamily: 'var(--font-mono)', fontSize: '0.74rem', margin: 0 }}>
                    SQL incluido en: <strong>supabase/schema.sql</strong> y <strong>supabase/seed.sql</strong>
                  </p>
                )}
              </div>

              <div className="panel-box">
                <h4>
                  <Download size={16} />
                  Exportar e imprimir guía ({entries.length} registros)
                </h4>
                <p>
                  Descargue la guía completa para Excel (CSV con acentos), respaldo técnico
                  (JSON) o imprima una hoja oficial limpia.
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => exportToCSV(entries)}
                  >
                    <Download size={14} />
                    Excel (CSV)
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => exportToJSON(entries)}
                  >
                    <Download size={14} />
                    Respaldo JSON
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      onClose();
                      setTimeout(() => window.print(), 200);
                    }}
                  >
                    <Printer size={14} />
                    Imprimir PDF
                  </button>
                </div>
              </div>

              <div className="panel-box">
                <h4>
                  <Upload size={16} />
                  Importar respaldo JSON
                </h4>
                <p>
                  Cargue un archivo JSON exportado previamente para actualizar la guía de
                  forma masiva.
                </p>
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json"
                  style={{ display: 'none' }}
                  onChange={handleFileImport}
                />
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => fileRef.current?.click()}
                >
                  <Upload size={14} />
                  Seleccionar archivo JSON
                </button>
              </div>

              <div className="panel-box">
                <h4>
                  <RotateCcw size={16} />
                  Restaurar PDF oficial (Agosto 2024)
                </h4>
                <p>
                  Vuelve a cargar los 152 registros originales extraídos de la guía oficial
                  de la Unidad Sistema Gestión de Calidad.
                </p>
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  onClick={() => {
                    if (
                      window.confirm(
                        '¿Desea restaurar los 152 registros originales del PDF? Esto reemplazará las ediciones locales.'
                      )
                    ) {
                      onResetOfficial();
                    }
                  }}
                >
                  <RotateCcw size={14} />
                  Restaurar datos originales
                </button>
              </div>
            </>
          )}

          {tab === 'sugerencias' && (
            <>
              {suggestions.length === 0 ? (
                <div className="panel-box" style={{ textAlign: 'center', padding: 28 }}>
                  <p style={{ margin: 0 }}>
                    No hay reportes pendientes. Los usuarios pueden enviar correcciones desde
                    el ícono de bandera en cada oficina.
                  </p>
                </div>
              ) : (
                suggestions.map((sug) => (
                  <div key={sug.id} className="suggestion-item">
                    <div className="audit-meta">
                      <span className={`action-tag ${sug.estado === 'pendiente' ? 'sistema' : 'alta'}`}>
                        {sug.tipo} · {sug.estado}
                      </span>
                      <span>{new Date(sug.fecha).toLocaleDateString('es-UY')}</span>
                    </div>
                    <strong style={{ fontSize: '0.9rem' }}>{sug.contactoNombre}</strong>
                    <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                      {sug.mensaje}
                    </div>
                    {sug.propuesta && (
                      <div
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontSize: '0.78rem',
                          padding: '6px 8px',
                          background: 'var(--surface-subtle)',
                          borderRadius: 6,
                        }}
                      >
                        Propuesta: {sug.propuesta}
                      </div>
                    )}
                    {sug.estado === 'pendiente' && (
                      <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                        {sug.contactoId && (
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            onClick={() => onEditFromSuggestion(sug)}
                          >
                            Editar área
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => onResolveSuggestion(sug.id, 'resuelto')}
                        >
                          <Check size={14} />
                          Marcar resuelto
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          onClick={() => onResolveSuggestion(sug.id, 'eliminar')}
                          aria-label="Eliminar reporte"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </>
          )}

          {tab === 'historial' && (
            <>
              {auditLog.length === 0 ? (
                <div className="panel-box" style={{ textAlign: 'center', padding: 28 }}>
                  <p style={{ margin: 0 }}>
                    Aquí aparecerá el registro cronológico de cada alta, edición o baja
                    realizada en la guía.
                  </p>
                </div>
              ) : (
                auditLog.map((item) => (
                  <div key={item.id} className="audit-item">
                    <div className="audit-meta">
                      <span className={`action-tag ${item.accion}`}>{item.accion}</span>
                      <span>
                        {new Date(item.fecha).toLocaleString('es-UY', {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })}
                      </span>
                    </div>
                    <strong style={{ fontSize: '0.88rem' }}>{item.contactoNombre}</strong>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                      {item.detalle}
                    </span>
                  </div>
                ))
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
