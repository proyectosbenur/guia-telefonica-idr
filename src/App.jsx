import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Phone,
  Search,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Copy,
  Check,
  Star,
  Share2,
  Mail,
  MessageCircle,
  Printer,
  LayoutGrid,
  Table2,
  SlidersHorizontal,
  Plus,
  Pencil,
  Flag,
  Moon,
  Sun,
  Settings,
  CheckCircle2,
  X,
  Building2,
  Sparkles,
  Cloud,
  HardDrive,
  Lock,
  LogOut,
} from 'lucide-react';
import { DIRECCIONES, INITIAL_DIRECTORY, QUICK_INTENTS } from './data/directoryData';
import {
  entryMatchesQuery,
  formatPhoneDisplay,
  getTelHref,
  getWhatsAppHref,
  buildShareText,
} from './utils/formatters';
import { useSpeech } from './hooks/useSpeech';
import {
  supabase,
  isSupabaseConfigured,
  dbRowToEntry,
  dbRowToAudit,
  dbRowToSuggestion,
  dbRowToUsuario,
  signOutAdmin,
  fetchDirectoryFromSupabase,
  upsertEntryInSupabase,
  bulkUpsertEntriesInSupabase,
  deleteEntryInSupabase,
  logAuditInSupabase,
  fetchAuditFromSupabase,
  fetchSuggestionsFromSupabase,
  createSuggestionInSupabase,
  updateSuggestionStatusInSupabase,
  deleteSuggestionInSupabase,
  fetchUsuariosFromSupabase,
  upsertUsuarioInSupabase,
  deleteUsuarioInSupabase,
} from './lib/supabase';
import { EntryModal } from './components/EntryModal';
import { AdminDrawer } from './components/AdminDrawer';
import { AuthModal } from './components/AuthModal';

const STORAGE_KEYS = {
  entries: 'idr_guia_entries_v1',
  favorites: 'idr_guia_favs_v1',
  audit: 'idr_guia_audit_v1',
  suggestions: 'idr_guia_suggestions_v1',
  usuarios: 'idr_guia_usuarios_v1',
  theme: 'idr_guia_theme_v1',
};

const DEFAULT_USUARIOS = [
  {
    email: 'benuralvesrodriguez@gmail.com',
    nombre: 'Benur',
    rol: 'superadmin',
    activo: true,
    notas: 'Administrador principal de la guía',
  },
];

const DIR_MAP = Object.fromEntries(DIRECCIONES.map((d) => [d.id, d]));

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [entries, setEntries] = useState(() => readStorage(STORAGE_KEYS.entries, INITIAL_DIRECTORY));
  const [favorites, setFavorites] = useState(() => readStorage(STORAGE_KEYS.favorites, []));
  const [auditLog, setAuditLog] = useState(() => readStorage(STORAGE_KEYS.audit, []));
  const [suggestions, setSuggestions] = useState(() => readStorage(STORAGE_KEYS.suggestions, []));
  const [usuarios, setUsuarios] = useState(() => readStorage(STORAGE_KEYS.usuarios, DEFAULT_USUARIOS));
  const [theme, setTheme] = useState(() => localStorage.getItem(STORAGE_KEYS.theme) || 'light');

  const [query, setQuery] = useState('');
  const [activeDir, setActiveDir] = useState('ALL');
  const [channelFilter, setChannelFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('official');
  const [viewMode, setViewMode] = useState('cards'); // 'cards' | 'table' | 'favs'
  const [adminMode, setAdminMode] = useState(false);

  const [modalState, setModalState] = useState({ open: false, mode: 'add', entry: null });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [copiedKey, setCopiedKey] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [authUser, setAuthUser] = useState(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [realtimeStatus, setRealtimeStatus] = useState('OFFLINE');

  const searchInputRef = useRef(null);
  const toastTimerRef = useRef(null);

  const showToast = useCallback((msg) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(''), 2600);
  }, []);

  const handleVoiceQuery = useCallback(
    (transcript) => {
      setQuery(transcript);
      showToast(`Búsqueda por voz: "${transcript}"`);
    },
    [showToast]
  );

  const speech = useSpeech(handleVoiceQuery);

  // Persistir tema
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(STORAGE_KEYS.theme, theme);
  }, [theme]);

  // Persistir cambios en localStorage como respaldo inmediato
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.entries, JSON.stringify(entries));
  }, [entries]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify(favorites));
  }, [favorites]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.audit, JSON.stringify(auditLog));
  }, [auditLog]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.suggestions, JSON.stringify(suggestions));
  }, [suggestions]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.usuarios, JSON.stringify(usuarios));
  }, [usuarios]);

  // Sesión de Supabase Auth
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const user = data?.session?.user || null;
      setAuthUser(user);
      if (user) setAdminMode(true);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user || null;
      setAuthUser(user);
      if (!user) {
        setAdminMode(false);
      }
    });

    return () => {
      active = false;
      authListener?.subscription?.unsubscribe();
    };
  }, []);

  // Carga inicial desde Supabase + suscripción Realtime en vivo
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    let active = true;
    setSyncing(true);

    fetchDirectoryFromSupabase()
      .then((remoteEntries) => {
        if (!active) return;
        if (remoteEntries && remoteEntries.length > 0) {
          setEntries(remoteEntries);
        }
      })
      .catch((err) => {
        console.warn('No se pudo cargar guía desde Supabase, usando caché local:', err.message);
      })
      .finally(() => {
        if (active) setSyncing(false);
      });

    const channel = supabase
      .channel('guia-idr-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'guia_contactos' },
        (payload) => {
          if (payload.eventType === 'INSERT' && payload.new) {
            const incoming = dbRowToEntry(payload.new);
            setEntries((prev) =>
              prev.some((e) => e.id === incoming.id)
                ? prev.map((e) => (e.id === incoming.id ? incoming : e))
                : [incoming, ...prev]
            );
          } else if (payload.eventType === 'UPDATE' && payload.new) {
            const incoming = dbRowToEntry(payload.new);
            setEntries((prev) => prev.map((e) => (e.id === incoming.id ? incoming : e)));
          } else if (payload.eventType === 'DELETE' && payload.old?.id) {
            setEntries((prev) => prev.filter((e) => e.id !== payload.old.id));
          }
        }
      )
      .subscribe((status) => {
        if (active) setRealtimeStatus(status);
      });

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, []);

  // Cuando inicia sesión un administrador, cargar historial y reportes + escucharlos en vivo
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !authUser) return;
    let active = true;

    Promise.all([
      fetchAuditFromSupabase(),
      fetchSuggestionsFromSupabase(),
      fetchUsuariosFromSupabase().catch(() => null),
    ])
      .then(([remoteAudit, remoteSuggestions, remoteUsuarios]) => {
        if (!active) return;
        if (remoteAudit) setAuditLog(remoteAudit);
        if (remoteSuggestions) setSuggestions(remoteSuggestions);
        if (remoteUsuarios && remoteUsuarios.length > 0) setUsuarios(remoteUsuarios);
      })
      .catch((err) => {
        console.warn('Aviso al cargar panel admin:', err.message);
      });

    const adminChannel = supabase
      .channel('guia-idr-admin-realtime')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'guia_historial' },
        (payload) => {
          if (payload.new) {
            const item = dbRowToAudit(payload.new);
            setAuditLog((prev) =>
              prev.some((x) => x.id === item.id) ? prev : [item, ...prev].slice(0, 60)
            );
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'guia_sugerencias' },
        (payload) => {
          if (payload.eventType === 'INSERT' && payload.new) {
            const item = dbRowToSuggestion(payload.new);
            setSuggestions((prev) =>
              prev.some((s) => s.id === item.id) ? prev : [item, ...prev]
            );
          } else if (payload.eventType === 'UPDATE' && payload.new) {
            const item = dbRowToSuggestion(payload.new);
            setSuggestions((prev) => prev.map((s) => (s.id === item.id ? item : s)));
          } else if (payload.eventType === 'DELETE' && payload.old?.id) {
            const oldId = String(payload.old.id);
            setSuggestions((prev) => prev.filter((s) => s.id !== oldId));
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'guia_usuarios' },
        (payload) => {
          if (payload.eventType === 'INSERT' && payload.new) {
            const item = dbRowToUsuario(payload.new);
            setUsuarios((prev) =>
              prev.some((u) => u.email === item.email)
                ? prev.map((u) => (u.email === item.email ? item : u))
                : [...prev, item]
            );
          } else if (payload.eventType === 'UPDATE' && payload.new) {
            const item = dbRowToUsuario(payload.new);
            setUsuarios((prev) => prev.map((u) => (u.email === item.email ? item : u)));
          } else if (payload.eventType === 'DELETE' && payload.old?.email) {
            setUsuarios((prev) => prev.filter((u) => u.email !== payload.old.email));
          }
        }
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(adminChannel);
    };
  }, [authUser]);

  // Atajo de teclado Ctrl/Cmd + K o "/" para buscar al instante
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Contadores por dirección
  const dirCounts = useMemo(() => {
    const counts = { ALL: entries.length };
    for (const d of DIRECCIONES) counts[d.id] = 0;
    for (const e of entries) {
      counts[e.direccion] = (counts[e.direccion] || 0) + 1;
    }
    return counts;
  }, [entries]);

  // Métricas rápidas
  const stats = useMemo(() => {
    let conInterno = 0;
    let conCorreo = 0;
    let conWhatsapp = 0;
    for (const e of entries) {
      if (e.internos?.length) conInterno++;
      if (e.emails?.length) conCorreo++;
      if (e.whatsapp?.length) conWhatsapp++;
    }
    return { total: entries.length, conInterno, conCorreo, conWhatsapp };
  }, [entries]);

  // Filtrado y ordenamiento instantáneo
  const filteredEntries = useMemo(() => {
    const list = entries.filter((entry) => {
      if (viewMode === 'favs' && !favorites.includes(entry.id)) return false;
      if (activeDir !== 'ALL' && entry.direccion !== activeDir) return false;
      if (channelFilter === 'interno' && !entry.internos?.length) return false;
      if (channelFilter === 'directo' && !entry.telefonos?.length) return false;
      if (channelFilter === 'whatsapp' && !entry.whatsapp?.length) return false;
      if (channelFilter === 'email' && !entry.emails?.length) return false;
      if (channelFilter === 'fax' && !entry.fax?.length) return false;
      return entryMatchesQuery(entry, query);
    });

    if (sortBy === 'az') {
      return [...list].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    }
    if (sortBy === 'ext') {
      return [...list].sort((a, b) => {
        const ax = parseInt(a.internos?.[0] || '99999', 10);
        const bx = parseInt(b.internos?.[0] || '99999', 10);
        return ax - bx;
      });
    }
    return list;
  }, [entries, viewMode, favorites, activeDir, channelFilter, query, sortBy]);

  const pendingSuggestionsCount = useMemo(
    () => suggestions.filter((s) => s.estado === 'pendiente').length,
    [suggestions]
  );

  // Acciones
  const copyText = async (text, key, label = 'Copiado') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      showToast(`${label}: ${text}`);
      setTimeout(() => setCopiedKey(''), 1400);
    } catch {
      showToast('No se pudo copiar automáticamente.');
    }
  };

  const shareContact = (entry) => {
    const text = buildShareText(entry);
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const toggleFavorite = (id) => {
    setFavorites((prev) => {
      const exists = prev.includes(id);
      showToast(exists ? 'Quitado de favoritos' : 'Guardado en favoritos');
      return exists ? prev.filter((x) => x !== id) : [...prev, id];
    });
  };

  const appendAudit = useCallback(
    async (item) => {
      const entry = {
        id: `log-${Date.now()}`,
        fecha: new Date().toISOString(),
        usuario: authUser?.email || 'Gestión Interna',
        ...item,
      };
      setAuditLog((prev) => [entry, ...prev].slice(0, 80));
      if (isSupabaseConfigured && authUser) {
        await logAuditInSupabase(entry);
      }
    },
    [authUser]
  );

  const handleSaveEntry = async (payload, isEdit) => {
    if (isSupabaseConfigured && !authUser) {
      setAuthModalOpen(true);
      showToast('Inicie sesión como administrador para guardar cambios.');
      return;
    }

    setEntries((prev) => {
      if (isEdit) {
        return prev.map((e) => (e.id === payload.id ? payload : e));
      }
      return [payload, ...prev];
    });

    if (isSupabaseConfigured) {
      try {
        await upsertEntryInSupabase(payload);
      } catch (err) {
        console.error(err);
        showToast('Error al guardar en Supabase. Verifique su sesión.');
        return;
      }
    }

    await appendAudit({
      accion: isEdit ? 'edicion' : 'alta',
      contactoId: payload.id,
      contactoNombre: payload.nombre,
      detalle: isEdit
        ? `Actualizado: int. ${payload.internos.join(', ') || '—'} · tel. ${
            payload.telefonos.join(', ') || '—'
          }`
        : `Nueva oficina agregada en ${payload.direccion}`,
    });

    showToast(isEdit ? 'Cambios guardados en tiempo real' : 'Nueva oficina agregada en tiempo real');
  };

  const handleDeleteEntry = async (entry) => {
    if (isSupabaseConfigured && !authUser) {
      setAuthModalOpen(true);
      return;
    }

    setEntries((prev) => prev.filter((e) => e.id !== entry.id));
    setFavorites((prev) => prev.filter((id) => id !== entry.id));

    if (isSupabaseConfigured) {
      try {
        await deleteEntryInSupabase(entry.id);
      } catch (err) {
        console.error(err);
        showToast('Error al eliminar en Supabase.');
        return;
      }
    }

    await appendAudit({
      accion: 'baja',
      contactoId: entry.id,
      contactoNombre: entry.nombre,
      detalle: `Eliminado de ${entry.direccion}`,
    });

    showToast(`Se eliminó "${entry.nombre}"`);
  };

  const handleSubmitSuggestion = async (sug) => {
    if (!isSupabaseConfigured) {
      setSuggestions((prev) => [sug, ...prev]);
    } else {
      try {
        await createSuggestionInSupabase(sug);
        if (authUser) {
          setSuggestions((prev) => [sug, ...prev]);
        }
      } catch (err) {
        console.warn(err);
        showToast('No se pudo enviar el reporte. Intente nuevamente.');
        return;
      }
    }
    showToast('¡Gracias! Su reporte fue enviado a los administradores.');
  };

  const handleResolveSuggestion = async (id, action) => {
    if (action === 'eliminar') {
      setSuggestions((prev) => prev.filter((s) => s.id !== id));
      if (isSupabaseConfigured && authUser) {
        try {
          await deleteSuggestionInSupabase(id);
        } catch (err) {
          console.warn(err);
        }
      }
      return;
    }
    setSuggestions((prev) => prev.map((s) => (s.id === id ? { ...s, estado: action } : s)));
    if (isSupabaseConfigured && authUser) {
      try {
        await updateSuggestionStatusInSupabase(id, action);
      } catch (err) {
        console.warn(err);
      }
    }
    showToast('Reporte marcado como resuelto');
  };

  const handleEditFromSuggestion = (sug) => {
    const found = entries.find((e) => e.id === sug.contactoId);
    if (found) {
      setDrawerOpen(false);
      setAdminMode(true);
      setModalState({ open: true, mode: 'edit', entry: found });
    }
  };

  const handleImportEntries = async (imported) => {
    if (isSupabaseConfigured && !authUser) {
      setAuthModalOpen(true);
      return;
    }
    setEntries(imported);
    if (isSupabaseConfigured) {
      try {
        await bulkUpsertEntriesInSupabase(imported);
      } catch (err) {
        console.error(err);
        showToast('Error al importar en Supabase.');
        return;
      }
    }
    await appendAudit({
      accion: 'sistema',
      contactoNombre: 'Importación masiva',
      detalle: `Se cargaron ${imported.length} registros desde archivo JSON`,
    });
    showToast(`Se importaron ${imported.length} registros correctamente`);
  };

  const handleResetOfficial = async () => {
    if (isSupabaseConfigured && !authUser) {
      setAuthModalOpen(true);
      return;
    }
    setEntries(INITIAL_DIRECTORY);
    if (isSupabaseConfigured) {
      try {
        await bulkUpsertEntriesInSupabase(INITIAL_DIRECTORY);
      } catch (err) {
        console.error(err);
        showToast('Error al restaurar en Supabase.');
        return;
      }
    }
    await appendAudit({
      accion: 'sistema',
      contactoNombre: 'Restauración oficial',
      detalle: 'Se restauraron los 152 registros del PDF Agosto 2024',
    });
    showToast('Guía restaurada a la versión oficial de Agosto 2024');
  };

  const handleToggleAdmin = () => {
    if (isSupabaseConfigured && !authUser) {
      setAuthModalOpen(true);
      return;
    }
    const next = !adminMode;
    setAdminMode(next);
    showToast(
      next
        ? 'Modo Gestión activo: puede editar y agregar números'
        : 'Modo Consulta pública activo'
    );
  };

  const handleSignOut = async () => {
    await signOutAdmin();
    setAuthUser(null);
    setAdminMode(false);
    showToast('Sesión cerrada');
  };

  const handleSaveUsuario = async (usuario) => {
    if (isSupabaseConfigured && !authUser) {
      setAuthModalOpen(true);
      return;
    }
    const normalized = { ...usuario, email: usuario.email.trim().toLowerCase() };
    setUsuarios((prev) => {
      const exists = prev.some((u) => u.email.toLowerCase() === normalized.email);
      return exists
        ? prev.map((u) => (u.email.toLowerCase() === normalized.email ? normalized : u))
        : [normalized, ...prev];
    });
    if (isSupabaseConfigured) {
      try {
        await upsertUsuarioInSupabase(normalized);
      } catch (err) {
        console.warn(err);
        showToast('Guardado local (ejecutá usuarios_permisos.sql en Supabase para sincronizar).');
        return;
      }
    }
    await appendAudit({
      accion: 'sistema',
      contactoNombre: normalized.nombre || normalized.email,
      detalle: `Permiso actualizado: ${normalized.rol} (${normalized.activo ? 'activo' : 'inactivo'})`,
    });
    showToast(`Permisos guardados para ${normalized.email}`);
  };

  const handleDeleteUsuario = async (email) => {
    if (isSupabaseConfigured && !authUser) {
      setAuthModalOpen(true);
      return;
    }
    const clean = email.trim().toLowerCase();
    setUsuarios((prev) => prev.filter((u) => u.email.toLowerCase() !== clean));
    if (isSupabaseConfigured) {
      try {
        await deleteUsuarioInSupabase(clean);
      } catch (err) {
        console.warn(err);
      }
    }
    await appendAudit({
      accion: 'baja',
      contactoNombre: clean,
      detalle: 'Permisos revocados',
    });
    showToast(`Se quitaron los permisos de ${clean}`);
  };

  const resetFilters = () => {
    setQuery('');
    setActiveDir('ALL');
    setChannelFilter('ALL');
    setViewMode('cards');
  };

  const cycleSpeechRate = () => {
    speech.setRate((r) => (r === 0.85 ? 0.95 : r === 0.95 ? 1.15 : 0.85));
  };

  const topResult = query.trim().length >= 2 && filteredEntries.length > 0 ? filteredEntries[0] : null;

  return (
    <div className="app-shell">
      {/* Encabezado institucional */}
      <header className="site-header">
        <div className="container header-inner">
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">
              <Building2 size={20} />
            </div>
            <div className="brand-text">
              <span className="brand-title">Intendencia Departamental de Rivera</span>
              <span className="brand-subtitle">
                Creciendo con equidad · Agraciada 570 · Tel. 4623 1900
              </span>
            </div>
          </div>

          <div className="header-actions">
            <button
              type="button"
              className="btn btn-icon"
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              title={theme === 'light' ? 'Modo oscuro (Telefonistas)' : 'Modo claro'}
              aria-label={theme === 'light' ? 'Activar modo oscuro' : 'Activar modo claro'}
            >
              {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
            </button>

            <button
              type="button"
              className={`btn ${adminMode ? 'btn-active' : ''}`}
              onClick={handleToggleAdmin}
              id="btn-toggle-admin"
            >
              {isSupabaseConfigured && !authUser ? (
                <Lock size={15} />
              ) : (
                <SlidersHorizontal size={15} />
              )}
              <span className="btn-label-desktop">
                {isSupabaseConfigured && !authUser
                  ? 'Ingresar Admin'
                  : adminMode
                    ? 'Gestión activa'
                    : 'Modo Gestión'}
              </span>
            </button>

            {authUser && (
              <button
                type="button"
                className="btn btn-icon"
                onClick={handleSignOut}
                title={`Cerrar sesión (${authUser.email})`}
                aria-label="Cerrar sesión de administrador"
              >
                <LogOut size={15} />
              </button>
            )}

            {adminMode && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setModalState({ open: true, mode: 'add', entry: null })}
                id="btn-add-entry"
              >
                <Plus size={16} />
                <span className="btn-label-desktop">Agregar</span>
              </button>
            )}

            <button
              type="button"
              className="btn"
              onClick={() => setDrawerOpen(true)}
              aria-label="Abrir panel de respaldo y reportes"
              id="btn-open-drawer"
            >
              <Settings size={15} />
              <span className="btn-label-desktop">Panel</span>
              {pendingSuggestionsCount > 0 && (
                <span className="badge-count">{pendingSuggestionsCount}</span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Hero de búsqueda con voz */}
      <section className="hero">
        <div className="container hero-content">
          <h1>Guía Telefónica Inteligente de Rivera</h1>
          <p className="hero-subtitle">
            Encuentre internos, líneas directas, WhatsApp y correos oficiales al instante.
            Busque escribiendo o hablando por voz.
          </p>

          <div className="search-shell">
            <Search size={20} className="search-icon" aria-hidden="true" />
            <label htmlFor="directory-search" className="sr-only">
              Buscar área, oficina, interno, teléfono o correo
            </label>
            <input
              ref={searchInputRef}
              id="directory-search"
              type="text"
              className="search-input"
              placeholder="Ej: Tesorería, 145, alumbrado, libreta de conducir, fumigaciones..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoComplete="off"
            />
            {query && (
              <button
                type="button"
                className="btn btn-ghost btn-icon btn-sm"
                onClick={() => setQuery('')}
                aria-label="Limpiar búsqueda"
              >
                <X size={16} />
              </button>
            )}
            <button
              type="button"
              id="btn-voice-search"
              className={`mic-btn ${speech.listening ? 'listening' : ''}`}
              onClick={speech.toggleListening}
              title={speech.listening ? 'Detener escucha' : 'Buscar por voz'}
              aria-label={speech.listening ? 'Detener micrófono' : 'Buscar por voz'}
            >
              {speech.listening ? <MicOff size={18} /> : <Mic size={18} />}
            </button>
          </div>

          {speech.listening && (
            <div className="voice-error" style={{ background: 'rgba(11,110,125,0.35)', color: '#fff' }}>
              <Mic size={14} />
              Escuchando… diga el nombre del área o trámite que busca.
            </div>
          )}

          {speech.voiceError && (
            <div className="voice-error">
              <span>{speech.voiceError}</span>
              <button
                type="button"
                onClick={() => speech.setVoiceError('')}
                style={{ background: 'none', border: 'none', color: 'inherit', padding: 0 }}
                aria-label="Cerrar aviso"
              >
                <X size={14} />
              </button>
            </div>
          )}

          <div className="quick-intents">
            <span className="quick-label">Más buscados:</span>
            {QUICK_INTENTS.map((item) => (
              <button
                key={item.query}
                type="button"
                className="quick-chip"
                onClick={() => {
                  setActiveDir('ALL');
                  setChannelFilter('ALL');
                  setQuery(item.query);
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Contenido principal */}
      <main className="main-content container">
        {/* Encabezado exclusivo para impresión */}
        <div className="print-header">
          <h2 style={{ margin: 0 }}>
            Intendencia Departamental de Rivera — Guía Telefónica Institucional
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: '9pt', color: '#475569' }}>
            Fuente oficial: Unidad Sistema Gestión de Calidad (Agosto 2024) · Impreso el{' '}
            {new Date().toLocaleDateString('es-UY')} · {filteredEntries.length} registros mostrados
          </p>
        </div>

        {/* Barra de resumen y estado de sincronización */}
        <div className="meta-strip no-print">
          <div className="meta-stats">
            <span>
              <strong>{stats.total}</strong> áreas registradas
            </span>
            <span>
              <strong>{stats.conInterno}</strong> con interno
            </span>
            <span>
              <strong>{stats.conCorreo}</strong> con correo oficial
            </span>
            <span>
              <strong>{stats.conWhatsapp}</strong> con WhatsApp
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className={`source-pill ${isSupabaseConfigured ? 'supabase' : 'local'}`}>
              {isSupabaseConfigured ? <Cloud size={13} /> : <HardDrive size={13} />}
              {syncing
                ? 'Sincronizando…'
                : isSupabaseConfigured
                  ? realtimeStatus === 'SUBSCRIBED'
                    ? 'En vivo · Supabase'
                    : 'Conectado a Supabase'
                  : 'Datos oficiales · Agosto 2024'}
            </span>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => window.print()}
              title="Imprimir lista filtrada"
            >
              <Printer size={14} />
              <span className="btn-label-desktop">Imprimir</span>
            </button>
          </div>
        </div>

        {/* Asistente rápido de lectura en voz cuando hay búsqueda activa */}
        {topResult && (
          <div className="assistant-banner no-print">
            <div className="assistant-info">
              <div className="assistant-icon">
                <Sparkles size={18} />
              </div>
              <div>
                <div className="assistant-title">
                  Mejor coincidencia: {topResult.nombre}
                </div>
                <div className="assistant-desc">
                  {topResult.internos?.length
                    ? `Interno ${topResult.internos.join(' - ')}`
                    : ''}
                  {topResult.internos?.length && topResult.telefonos?.length ? ' · ' : ''}
                  {topResult.telefonos?.length
                    ? `Tel. ${topResult.telefonos.map(formatPhoneDisplay).join(' - ')}`
                    : ''}
                  {topResult.emails?.length ? ` · ${topResult.emails[0]}` : ''}
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => speech.speakEntry(topResult)}
              >
                {speech.speakingId === topResult.id ? (
                  <>
                    <VolumeX size={15} />
                    Detener audio
                  </>
                ) : (
                  <>
                    <Volume2 size={15} />
                    Escuchar datos
                  </>
                )}
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => shareContact(topResult)}
              >
                <Share2 size={14} />
                Enviar por WhatsApp
              </button>
            </div>
          </div>
        )}

        {/* Pestañas de Direcciones Generales */}
        <nav className="direction-tabs no-print" aria-label="Filtrar por Dirección General">
          <button
            type="button"
            className={`dir-tab ${activeDir === 'ALL' ? 'active' : ''}`}
            onClick={() => setActiveDir('ALL')}
          >
            Todas las áreas
            <span className="dir-tab-count">{dirCounts.ALL}</span>
          </button>
          {DIRECCIONES.map((d) => (
            <button
              key={d.id}
              type="button"
              className={`dir-tab ${activeDir === d.id ? 'active' : ''}`}
              onClick={() => setActiveDir(d.id)}
            >
              <span className="dir-dot" style={{ background: d.color }} />
              {d.shortLabel}
              <span className="dir-tab-count">{dirCounts[d.id] || 0}</span>
            </button>
          ))}
        </nav>

        {/* Barra de filtros por canal, orden y vista */}
        <div className="toolbar no-print">
          <div className="filter-group">
            {[
              { id: 'ALL', label: 'Todos' },
              { id: 'interno', label: 'Con Interno' },
              { id: 'directo', label: 'Línea Directa' },
              { id: 'whatsapp', label: 'WhatsApp' },
              { id: 'email', label: 'Con Correo' },
              { id: 'fax', label: 'Fax' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                className={`filter-pill ${channelFilter === f.id ? 'active' : ''}`}
                onClick={() => setChannelFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="toolbar-right">
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              {filteredEntries.length} resultado{filteredEntries.length === 1 ? '' : 's'}
            </span>

            <select
              className="sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Ordenar resultados"
            >
              <option value="official">Orden oficial</option>
              <option value="az">Alfabético (A–Z)</option>
              <option value="ext">Por interno</option>
            </select>

            <div className="view-switch" role="group" aria-label="Modo de visualización">
              <button
                type="button"
                className={`view-btn ${viewMode === 'cards' ? 'active' : ''}`}
                onClick={() => setViewMode('cards')}
                title="Vista tarjetas"
              >
                <LayoutGrid size={14} />
                <span className="btn-label-desktop">Tarjetas</span>
              </button>
              <button
                type="button"
                className={`view-btn ${viewMode === 'table' ? 'active' : ''}`}
                onClick={() => setViewMode('table')}
                title="Vista tabla compacta para telefonistas"
              >
                <Table2 size={14} />
                <span className="btn-label-desktop">Tabla</span>
              </button>
              <button
                type="button"
                className={`view-btn ${viewMode === 'favs' ? 'active' : ''}`}
                onClick={() => setViewMode('favs')}
                title="Ver favoritos"
              >
                <Star size={14} />
                <span className="btn-label-desktop">
                  {favorites.length > 0 ? favorites.length : 'Favs'}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Resultados */}
        {filteredEntries.length === 0 ? (
          <div className="empty-state">
            <Phone size={36} color="var(--text-muted)" />
            <h3>
              {viewMode === 'favs'
                ? 'Aún no tiene contactos favoritos'
                : 'No encontramos oficinas con ese criterio'}
            </h3>
            <p>
              {viewMode === 'favs'
                ? 'Haga clic en la estrella de cualquier oficina para guardarla aquí y acceder más rápido.'
                : 'Pruebe buscando por otra palabra clave, número de interno o limpie los filtros.'}
            </p>
            <button type="button" className="btn btn-primary" onClick={resetFilters}>
              Mostrar todas las oficinas
            </button>
          </div>
        ) : viewMode === 'table' ? (
          <div className="table-wrapper">
            <table className="dir-table">
              <thead>
                <tr>
                  <th>Área / Oficina</th>
                  <th>Dirección</th>
                  <th>Internos</th>
                  <th>Teléfonos / WhatsApp</th>
                  <th>Correo electrónico</th>
                  <th className="no-print" style={{ textAlign: 'right' }}>
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredEntries.map((entry) => {
                  const dirMeta = DIR_MAP[entry.direccion] || DIRECCIONES[0];
                  const isFav = favorites.includes(entry.id);
                  const isSpeaking = speech.speakingId === entry.id;
                  return (
                    <tr key={entry.id} className={isSpeaking ? 'is-speaking' : ''}>
                      <td>
                        <div className="table-name">{entry.nombre}</div>
                        {entry.notas && <div className="table-sub">{entry.notas}</div>}
                      </td>
                      <td>
                        <span
                          className="dir-badge"
                          style={{ background: dirMeta.bg, color: dirMeta.color }}
                        >
                          {dirMeta.shortLabel}
                        </span>
                      </td>
                      <td className="mono-cell">
                        {entry.internos?.length ? (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                            {entry.internos.map((ext) => (
                              <button
                                key={ext}
                                type="button"
                                className="num-chip ext"
                                onClick={() => copyText(ext, `${entry.id}-${ext}`, 'Interno copiado')}
                                title="Copiar interno"
                              >
                                {ext}
                              </button>
                            ))}
                          </div>
                        ) : (
                          <span style={{ color: 'var(--text-muted)' }}>—</span>
                        )}
                      </td>
                      <td className="mono-cell">
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                          {entry.telefonos?.map((tel) => (
                            <a key={tel} href={getTelHref(tel)} className="num-chip">
                              {formatPhoneDisplay(tel)}
                            </a>
                          ))}
                          {entry.whatsapp?.map((wa) => (
                            <a
                              key={wa}
                              href={getWhatsAppHref(wa, entry.nombre)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="num-chip"
                              style={{ color: 'var(--idr-green)' }}
                            >
                              WA {formatPhoneDisplay(wa)}
                            </a>
                          ))}
                          {entry.fax?.map((fx) => (
                            <span key={fx} className="table-sub">
                              Fax: {fx}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td>
                        {entry.emails?.map((em) => (
                          <a key={em} href={`mailto:${em}`} className="email-link">
                            {em}
                          </a>
                        ))}
                      </td>
                      <td className="no-print">
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 2 }}>
                          <button
                            type="button"
                            className={`icon-action ${isSpeaking ? 'speaking' : ''}`}
                            onClick={() => speech.speakEntry(entry)}
                            title="Escuchar datos en audio"
                          >
                            {isSpeaking ? <VolumeX size={15} /> : <Volume2 size={15} />}
                          </button>
                          <button
                            type="button"
                            className={`icon-action ${isFav ? 'fav-active' : ''}`}
                            onClick={() => toggleFavorite(entry.id)}
                            title="Guardar en favoritos"
                          >
                            <Star size={15} fill={isFav ? 'currentColor' : 'none'} />
                          </button>
                          {adminMode ? (
                            <button
                              type="button"
                              className="icon-action"
                              onClick={() =>
                                setModalState({ open: true, mode: 'edit', entry })
                              }
                              title="Editar contacto"
                            >
                              <Pencil size={15} />
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="icon-action"
                              onClick={() =>
                                setModalState({ open: true, mode: 'suggest', entry })
                              }
                              title="Reportar error o cambio"
                            >
                              <Flag size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="cards-grid">
            {filteredEntries.map((entry) => {
              const dirMeta = DIR_MAP[entry.direccion] || DIRECCIONES[0];
              const isFav = favorites.includes(entry.id);
              const isSpeaking = speech.speakingId === entry.id;

              return (
                <article
                  key={entry.id}
                  className={`contact-card ${isSpeaking ? 'is-speaking' : ''}`}
                >
                  <div className="card-top">
                    <span
                      className="dir-badge"
                      style={{ background: dirMeta.bg, color: dirMeta.color }}
                    >
                      <span className="dir-dot" style={{ background: dirMeta.color }} />
                      {dirMeta.shortLabel}
                    </span>

                    <div className="card-top-actions no-print">
                      <button
                        type="button"
                        className={`icon-action ${isSpeaking ? 'speaking' : ''}`}
                        onClick={() => speech.speakEntry(entry)}
                        title={isSpeaking ? 'Detener audio' : 'Escuchar número en voz alta'}
                        aria-label={`Escuchar datos de ${entry.nombre}`}
                      >
                        {isSpeaking ? <VolumeX size={15} /> : <Volume2 size={15} />}
                      </button>
                      <button
                        type="button"
                        className={`icon-action ${isFav ? 'fav-active' : ''}`}
                        onClick={() => toggleFavorite(entry.id)}
                        title={isFav ? 'Quitar de favoritos' : 'Agregar a favoritos'}
                        aria-label="Marcar favorito"
                      >
                        <Star size={15} fill={isFav ? 'currentColor' : 'none'} />
                      </button>
                    </div>
                  </div>

                  <h3 className="card-title">{entry.nombre}</h3>
                  {entry.notas && <p className="card-note">{entry.notas}</p>}

                  <div className="channels-list">
                    {entry.internos?.length > 0 && (
                      <div className="channel-row">
                        <div className="channel-info">
                          <span className="channel-label">Interno</span>
                          <div className="channel-values">
                            {entry.internos.map((ext) => {
                              const k = `${entry.id}-ext-${ext}`;
                              return (
                                <button
                                  key={ext}
                                  type="button"
                                  className="num-chip ext"
                                  onClick={() => copyText(ext, k, 'Interno copiado')}
                                  title="Clic para copiar interno"
                                >
                                  {ext}
                                  {copiedKey === k && <Check size={12} color="var(--idr-green)" />}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="icon-action no-print"
                          onClick={() =>
                            copyText(
                              entry.internos.join(' / '),
                              `${entry.id}-all-ext`,
                              'Internos copiados'
                            )
                          }
                          title="Copiar todos los internos"
                          aria-label="Copiar internos"
                        >
                          <Copy size={14} />
                        </button>
                      </div>
                    )}

                    {entry.telefonos?.length > 0 && (
                      <div className="channel-row">
                        <div className="channel-info">
                          <span className="channel-label">Directo</span>
                          <div className="channel-values">
                            {entry.telefonos.map((tel) => (
                              <a
                                key={tel}
                                href={getTelHref(tel)}
                                className="num-chip"
                                title="Llamar directamente"
                              >
                                <Phone size={13} />
                                {formatPhoneDisplay(tel)}
                              </a>
                            ))}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="icon-action no-print"
                          onClick={() =>
                            copyText(
                              entry.telefonos.map(formatPhoneDisplay).join(' / '),
                              `${entry.id}-tel`,
                              'Teléfono copiado'
                            )
                          }
                          title="Copiar teléfono"
                          aria-label="Copiar teléfono"
                        >
                          <Copy size={14} />
                        </button>
                      </div>
                    )}

                    {entry.whatsapp?.length > 0 && (
                      <div className="channel-row whatsapp">
                        <div className="channel-info">
                          <span className="channel-label">WhatsApp</span>
                          <div className="channel-values">
                            {entry.whatsapp.map((wa) => (
                              <a
                                key={wa}
                                href={getWhatsAppHref(wa, entry.nombre)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="num-chip"
                                style={{ color: 'var(--idr-green)' }}
                                title="Abrir chat en WhatsApp"
                              >
                                <MessageCircle size={13} />
                                {formatPhoneDisplay(wa)}
                              </a>
                            ))}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="icon-action no-print"
                          onClick={() =>
                            copyText(entry.whatsapp.join(' / '), `${entry.id}-wa`, 'WhatsApp copiado')
                          }
                          title="Copiar WhatsApp"
                        >
                          <Copy size={14} />
                        </button>
                      </div>
                    )}

                    {entry.fax?.length > 0 && (
                      <div className="channel-row">
                        <div className="channel-info">
                          <span className="channel-label">Fax</span>
                          <div className="channel-values">
                            {entry.fax.map((fx) => (
                              <span key={fx} className="num-chip">
                                {formatPhoneDisplay(fx)}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {entry.emails?.length > 0 && (
                      <div className="channel-row">
                        <div className="channel-info">
                          <span className="channel-label">Correo</span>
                          <div className="channel-values" style={{ flexDirection: 'column', gap: 2 }}>
                            {entry.emails.map((em) => (
                              <a key={em} href={`mailto:${em}`} className="email-link">
                                <Mail
                                  size={12}
                                  style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }}
                                />
                                {em}
                              </a>
                            ))}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="icon-action no-print"
                          onClick={() =>
                            copyText(entry.emails[0], `${entry.id}-em`, 'Correo copiado')
                          }
                          title="Copiar correo"
                          aria-label="Copiar correo"
                        >
                          <Copy size={14} />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="card-footer no-print">
                    <div className="card-footer-left">
                      {entry.verificado && (
                        <span className="verified-tag" title={`Actualizado: ${entry.actualizado}`}>
                          <CheckCircle2 size={13} />
                          Verificado
                        </span>
                      )}
                    </div>
                    <div className="card-footer-right">
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        onClick={() => shareContact(entry)}
                        title="Compartir ficha por WhatsApp"
                      >
                        <Share2 size={13} />
                        Compartir
                      </button>
                      {adminMode ? (
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => setModalState({ open: true, mode: 'edit', entry })}
                        >
                          <Pencil size={13} />
                          Editar
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="icon-action"
                          onClick={() => setModalState({ open: true, mode: 'suggest', entry })}
                          title="Reportar error o cambio"
                          aria-label="Reportar error"
                        >
                          <Flag size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Pie de página institucional */}
      <footer className="site-footer">
        <div className="container footer-inner">
          <div>
            <strong>Intendencia Departamental de Rivera</strong> — <em>Creciendo con equidad</em> ·
            Lunes a Viernes de 8:15 a 15:00 h · Agraciada 570, Rivera (<strong>4623 1900</strong>) ·
            Mdeo: Cuareim 1533 (<strong>2908 0468</strong>)
          </div>
          <div className="no-print" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => setModalState({ open: true, mode: 'suggest', entry: null })}
            >
              <Flag size={13} />
              Sugerir nuevo número
            </button>
          </div>
        </div>
      </footer>

      {/* Barra flotante de audio */}
      {speech.speakingId && (
        <div className="audio-bar" role="status" aria-live="polite">
          <div className="audio-waves" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <span className="audio-bar-label">Leyendo: {speech.speakingLabel}</span>
          <button
            type="button"
            className="speed-btn"
            onClick={cycleSpeechRate}
            title="Cambiar velocidad de lectura"
          >
            {speech.rate}x
          </button>
          <button
            type="button"
            className="btn btn-sm btn-danger"
            onClick={speech.stopSpeaking}
            style={{ borderRadius: 999, padding: '0 10px' }}
          >
            <VolumeX size={14} />
            Parar
          </button>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <Check size={15} color="#4ade80" />
          {toast}
        </div>
      )}

      {/* Modales y Panel de Gestión */}
      <EntryModal
        isOpen={modalState.open}
        mode={modalState.mode}
        entry={modalState.entry}
        onClose={() => setModalState((s) => ({ ...s, open: false }))}
        onSave={handleSaveEntry}
        onDelete={handleDeleteEntry}
        onSubmitSuggestion={handleSubmitSuggestion}
      />

      <AdminDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        entries={entries}
        auditLog={auditLog}
        suggestions={suggestions}
        usuarios={usuarios}
        authUser={authUser}
        realtimeStatus={realtimeStatus}
        onOpenLogin={() => setAuthModalOpen(true)}
        onSignOut={handleSignOut}
        onSaveUsuario={handleSaveUsuario}
        onDeleteUsuario={handleDeleteUsuario}
        onResolveSuggestion={handleResolveSuggestion}
        onEditFromSuggestion={handleEditFromSuggestion}
        onImportEntries={handleImportEntries}
        onResetOfficial={handleResetOfficial}
      />

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={(user) => {
          setAuthUser(user);
          setAdminMode(true);
          showToast(`Bienvenido, ${user.email}`);
        }}
      />
    </div>
  );
}
