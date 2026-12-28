# Guía Telefónica Institucional — Intendencia Departamental de Rivera

Sistema moderno de búsqueda, consulta por voz y autogestión de la **Guía Telefónica y de Correos Electrónicos Institucionales** de la Intendencia Departamental de Rivera (basada en el documento oficial de la *Unidad Sistema Gestión de Calidad - Agosto 2024*, **152 registros verificados**).

## Características principales

- **Búsqueda instantánea inteligente**: sin distinción de tildes ni mayúsculas, por área, interno, teléfono directo, WhatsApp, correo o palabras cotidianas (ej: *"libreta"* → Licencia de Conductores, *"basura"* → Higiene, *"fumigar"* → Vigilancia Sanitaria). Atajo de teclado: `/` o `Ctrl+K`.
- **Audio y voz bidireccional (autogestionable)**:
  - 🎙️ **Búsqueda por voz** (`es-UY` / `es-ES`).
  - 🔊 **Lectura en voz alta** de cada oficina (dicta internos, teléfonos agrupados y correo) con control de velocidad (`0.85x`, `0.95x`, `1.15x`).
- **Filtros avanzados**: por Dirección General (8 secciones oficiales), por tipo de canal (*Con Interno*, *Línea Directa*, *WhatsApp*, *Con Correo*, *Fax*), orden oficial / alfabético / por interno.
- **Vistas múltiples**:
  - **Tarjetas** (público general)
  - **Tabla compacta** (ideal para *Telefonistas*)
  - **Favoritos** (accesos frecuentes guardados localmente)
  - **Modo oscuro** para turnos prolongados
  - **Hoja imprimible PDF** (`@media print`)
- **Autogestión y confiabilidad**:
  - **Modo Gestión** para agregar, editar, verificar o eliminar números.
  - **Reportar cambio / error** para que funcionarios y ciudadanos sugieran correcciones sin alterar datos directamente.
  - **Historial de cambios (Auditoría)**.
  - **Exportar / Importar**: Excel (CSV UTF-8), respaldo JSON y restauración al PDF oficial de Agosto 2024.

## Stack listo para GitHub + Supabase + Vercel

1. **Desarrollo local**
   ```bash
   npm install
   npm run dev
   ```
2. **Conectar Supabase**
   - Crear un proyecto en Supabase.
   - Ejecutar `supabase/schema.sql` en el **SQL Editor**.
   - Configurar en `.env.local` (y en Vercel → Environment Variables):
     - `VITE_SUPABASE_URL`
     - `VITE_SUPABASE_ANON_KEY`
   - *Nota: si todavía no configuraste Supabase, la aplicación funciona al 100% con persistencia local en el navegador.*
3. **Desplegar en Vercel**
   - Importar el repositorio desde GitHub en Vercel.
   - `vercel.json` ya está configurado para Vite React SPA.
   - Agregar las dos variables de entorno de Supabase y hacer Deploy.
