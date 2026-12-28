import { useState, useEffect } from 'react';
import { X, Save, Trash2, Flag, CheckCircle2 } from 'lucide-react';
import { DIRECCIONES } from '../data/directoryData';

function parseList(str) {
  return String(str || '')
    .split(/[,;\n/]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function EntryModal({
  isOpen,
  mode, // 'add' | 'edit' | 'suggest'
  entry,
  onClose,
  onSave,
  onDelete,
  onSubmitSuggestion,
}) {
  const [nombre, setNombre] = useState('');
  const [direccion, setDireccion] = useState(DIRECCIONES[0].id);
  const [internosStr, setInternosStr] = useState('');
  const [telefonosStr, setTelefonosStr] = useState('');
  const [whatsappStr, setWhatsappStr] = useState('');
  const [faxStr, setFaxStr] = useState('');
  const [emailsStr, setEmailsStr] = useState('');
  const [notas, setNotas] = useState('');
  const [keywords, setKeywords] = useState('');
  const [esCabecera, setEsCabecera] = useState(false);
  const [verificado, setVerificado] = useState(true);

  // Para sugerencias públicas / internas
  const [sugTipo, setSugTipo] = useState('correccion');
  const [sugMensaje, setSugMensaje] = useState('');
  const [sugPropuesta, setSugPropuesta] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (mode === 'edit' && entry) {
      setNombre(entry.nombre || '');
      setDireccion(entry.direccion || DIRECCIONES[0].id);
      setInternosStr((entry.internos || []).join(', '));
      setTelefonosStr((entry.telefonos || []).join(', '));
      setWhatsappStr((entry.whatsapp || []).join(', '));
      setFaxStr((entry.fax || []).join(', '));
      setEmailsStr((entry.emails || []).join(', '));
      setNotas(entry.notas || '');
      setKeywords(entry.keywords || '');
      setEsCabecera(Boolean(entry.esCabecera));
      setVerificado(Boolean(entry.verificado));
    } else if (mode === 'add') {
      setNombre('');
      setDireccion(DIRECCIONES[0].id);
      setInternosStr('');
      setTelefonosStr('');
      setWhatsappStr('');
      setFaxStr('');
      setEmailsStr('');
      setNotas('');
      setKeywords('');
      setEsCabecera(false);
      setVerificado(true);
    } else if (mode === 'suggest') {
      setSugTipo(entry ? 'correccion' : 'nuevo');
      setSugMensaje('');
      setSugPropuesta('');
    }
  }, [isOpen, mode, entry]);

  if (!isOpen) return null;

  const handleSave = (e) => {
    e.preventDefault();
    if (!nombre.trim()) return;

    const payload = {
      id:
        mode === 'edit' && entry
          ? entry.id
          : `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      nombre: nombre.trim(),
      direccion,
      internos: parseList(internosStr),
      telefonos: parseList(telefonosStr),
      whatsapp: parseList(whatsappStr),
      fax: parseList(faxStr),
      emails: parseList(emailsStr),
      notas: notas.trim(),
      keywords: keywords.trim(),
      esCabecera,
      verificado,
      actualizado: new Date().toISOString().slice(0, 10),
    };

    onSave(payload, mode === 'edit');
    onClose();
  };

  const handleSuggest = (e) => {
    e.preventDefault();
    if (!sugMensaje.trim()) return;
    onSubmitSuggestion({
      id: `sug-${Date.now()}`,
      contactoId: entry?.id || null,
      contactoNombre: entry?.nombre || 'Nueva oficina / área',
      tipo: sugTipo,
      mensaje: sugMensaje.trim(),
      propuesta: sugPropuesta.trim(),
      fecha: new Date().toISOString(),
      estado: 'pendiente',
    });
    onClose();
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <h2>
              {mode === 'add' && 'Agregar nueva oficina o número'}
              {mode === 'edit' && 'Editar contacto institucional'}
              {mode === 'suggest' && 'Reportar cambio o número desactualizado'}
            </h2>
            <p className="modal-subtitle">
              {mode === 'suggest'
                ? entry
                  ? `Área seleccionada: ${entry.nombre}`
                  : 'Ayude a mantener actualizada la guía de la Intendencia.'
                : 'Separe múltiples números o correos con coma (,).'}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Cerrar ventana"
          >
            <X size={18} />
          </button>
        </div>

        {mode === 'suggest' ? (
          <form onSubmit={handleSuggest}>
            <div className="form-grid">
              <div className="form-field full">
                <label htmlFor="sug-tipo">Tipo de aviso</label>
                <select
                  id="sug-tipo"
                  className="form-select"
                  value={sugTipo}
                  onChange={(e) => setSugTipo(e.target.value)}
                >
                  <option value="correccion">Número o correo incorrecto</option>
                  <option value="nuevo">Agregar nuevo interno / línea</option>
                  <option value="baja">Oficina cerrada o trasladada</option>
                  <option value="otro">Otra observación</option>
                </select>
              </div>
              <div className="form-field full">
                <label htmlFor="sug-propuesta">Dato correcto propuesto (opcional)</label>
                <input
                  id="sug-propuesta"
                  className="form-input"
                  type="text"
                  placeholder="Ej: Interno 245 · 462 23456 · correo@rivera.gub.uy"
                  value={sugPropuesta}
                  onChange={(e) => setSugPropuesta(e.target.value)}
                />
              </div>
              <div className="form-field full">
                <label htmlFor="sug-mensaje">Detalle del reporte *</label>
                <textarea
                  id="sug-mensaje"
                  className="form-textarea"
                  rows={3}
                  required
                  placeholder="Describa brevemente qué número no funciona o qué dato debe actualizarse..."
                  value={sugMensaje}
                  onChange={(e) => setSugMensaje(e.target.value)}
                />
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn" onClick={onClose}>
                Cancelar
              </button>
              <button type="submit" className="btn btn-primary">
                <Flag size={15} />
                Enviar sugerencia
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSave}>
            <div className="form-grid">
              <div className="form-field full">
                <label htmlFor="f-nombre">Nombre del área u oficina *</label>
                <input
                  id="f-nombre"
                  className="form-input"
                  type="text"
                  required
                  placeholder="Ej: Tesorería, Alumbrado Público..."
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                />
              </div>

              <div className="form-field full">
                <label htmlFor="f-direccion">Dirección General / Categoría</label>
                <select
                  id="f-direccion"
                  className="form-select"
                  value={direccion}
                  onChange={(e) => setDireccion(e.target.value)}
                >
                  {DIRECCIONES.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label htmlFor="f-internos">Internos</label>
                <input
                  id="f-internos"
                  className="form-input"
                  type="text"
                  placeholder="100, 104, 220"
                  value={internosStr}
                  onChange={(e) => setInternosStr(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label htmlFor="f-telefonos">Teléfonos directos</label>
                <input
                  id="f-telefonos"
                  className="form-input"
                  type="text"
                  placeholder="46222404, 091 243 942"
                  value={telefonosStr}
                  onChange={(e) => setTelefonosStr(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label htmlFor="f-whatsapp">WhatsApp</label>
                <input
                  id="f-whatsapp"
                  className="form-input"
                  type="text"
                  placeholder="091 373 638"
                  value={whatsappStr}
                  onChange={(e) => setWhatsappStr(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label htmlFor="f-fax">Fax</label>
                <input
                  id="f-fax"
                  className="form-input"
                  type="text"
                  placeholder="46229972"
                  value={faxStr}
                  onChange={(e) => setFaxStr(e.target.value)}
                />
              </div>

              <div className="form-field full">
                <label htmlFor="f-emails">Correo(s) electrónico(s)</label>
                <input
                  id="f-emails"
                  className="form-input"
                  type="text"
                  placeholder="area@rivera.gub.uy"
                  value={emailsStr}
                  onChange={(e) => setEmailsStr(e.target.value)}
                />
              </div>

              <div className="form-field full">
                <label htmlFor="f-notas">Notas / ubicación / horario</label>
                <input
                  id="f-notas"
                  className="form-input"
                  type="text"
                  placeholder="Ej: Edificio central 2do piso · Lunes a viernes 8:15 a 15:00"
                  value={notas}
                  onChange={(e) => setNotas(e.target.value)}
                />
              </div>

              <div className="form-field full">
                <label htmlFor="f-keywords">Palabras clave para búsqueda inteligente</label>
                <input
                  id="f-keywords"
                  className="form-input"
                  type="text"
                  placeholder="Ej: libreta conducir carnet licencia examen"
                  value={keywords}
                  onChange={(e) => setKeywords(e.target.value)}
                />
                <span className="form-hint">
                  Ayuda a que los usuarios encuentren el área usando palabras cotidianas.
                </span>
              </div>

              <div className="form-field">
                <label className="form-checkbox">
                  <input
                    type="checkbox"
                    checked={verificado}
                    onChange={(e) => setVerificado(e.target.checked)}
                  />
                  <CheckCircle2 size={15} color="var(--idr-green)" />
                  Dato verificado
                </label>
              </div>

              <div className="form-field">
                <label className="form-checkbox">
                  <input
                    type="checkbox"
                    checked={esCabecera}
                    onChange={(e) => setEsCabecera(e.target.checked)}
                  />
                  Es cabecera / central principal
                </label>
              </div>
            </div>

            <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
              <div>
                {mode === 'edit' && entry && (
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => {
                      if (
                        window.confirm(
                          `¿Seguro que desea eliminar "${entry.nombre}" de la guía?`
                        )
                      ) {
                        onDelete(entry);
                        onClose();
                      }
                    }}
                  >
                    <Trash2 size={15} />
                    Eliminar
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn" onClick={onClose}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">
                  <Save size={15} />
                  {mode === 'edit' ? 'Guardar cambios' : 'Agregar a la guía'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
