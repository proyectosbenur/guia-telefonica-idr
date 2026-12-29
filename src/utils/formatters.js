/**
 * Utilidades de búsqueda, formateo telefónico y locución en español
 * para la Guía Telefónica de la Intendencia Departamental de Rivera.
 */

export function normalizeText(str = '') {
  return String(str)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function cleanDigits(phone = '') {
  return String(phone).replace(/[^\d]/g, '');
}

/**
 * Formatea teléfonos uruguayos de forma legible:
 * - 46222404 -> 462 22404
 * - 091373638 -> 091 373 638
 * - 29080468 -> 2908 0468
 * - 29016040 (802) -> 2901 6040 int. 802
 */
export function formatPhoneDisplay(raw = '') {
  const s = String(raw).trim();
  const extMatch = s.match(/\((\d+)\)/);
  const digits = s.replace(/\(.*?\)/g, '').replace(/[^\d]/g, '');

  let formatted = s;
  if (digits.length === 9 && digits.startsWith('09')) {
    formatted = `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
  } else if (digits.length === 8 && (digits.startsWith('462') || digits.startsWith('465'))) {
    formatted = `${digits.slice(0, 3)} ${digits.slice(3, 5)} ${digits.slice(5)}`;
  } else if (digits.length === 8 && digits.startsWith('2')) {
    formatted = `${digits.slice(0, 4)} ${digits.slice(4)}`;
  }

  return extMatch ? `${formatted} (int. ${extMatch[1]})` : formatted;
}

export function getTelHref(raw = '') {
  const digits = String(raw).replace(/\(.*?\)/g, '').replace(/[^\d]/g, '');
  if (!digits) return '#';
  return `tel:${digits}`;
}

export function getWhatsAppHref(raw = '', officeName = '') {
  let digits = cleanDigits(raw);
  if (!digits) return '#';
  if (digits.startsWith('0')) digits = `598${digits.slice(1)}`;
  else if (!digits.startsWith('598')) digits = `598${digits}`;
  const text = encodeURIComponent(
    `Hola, me comunico con ${officeName} (Intendencia Departamental de Rivera) para realizar una consulta.`
  );
  return `https://wa.me/${digits}?text=${text}`;
}

/**
 * Convierte un número telefónico a lectura clara por pares / bloques en español
 * para que la síntesis de voz sea natural y fácil de anotar.
 */
function speakDigitsClearly(numStr = '') {
  const digits = String(numStr).replace(/[^\d]/g, '');
  if (digits.length <= 4) {
    return digits.split('').join(' ');
  }
  if (digits.length === 9 && digits.startsWith('09')) {
    return `${digits.slice(0, 3).split('').join(' ')}, ${digits
      .slice(3, 6)
      .split('')
      .join(' ')}, ${digits.slice(6).split('').join(' ')}`;
  }
  if (digits.length === 8) {
    return `${digits.slice(0, 3).split('').join(' ')}, ${digits
      .slice(3, 5)
      .split('')
      .join(' ')}, ${digits.slice(5).split('').join(' ')}`;
  }
  return digits.split('').join(' ');
}

export function buildSpeechScript(entry) {
  const parts = [`${entry.nombre}, perteneciente a ${entry.direccion}.`];

  if (entry.internos?.length) {
    const label = entry.internos.length === 1 ? 'Interno' : 'Internos';
    parts.push(`${label}: ${entry.internos.map(speakDigitsClearly).join(', o ')}.`);
  }

  if (entry.telefonos?.length) {
    const label = entry.telefonos.length === 1 ? 'Teléfono directo' : 'Teléfonos directos';
    parts.push(`${label}: ${entry.telefonos.map(speakDigitsClearly).join(', o ')}.`);
  }

  if (entry.whatsapp?.length) {
    parts.push(
      `WhatsApp para mensajes: ${entry.whatsapp.map(speakDigitsClearly).join(', o ')}.`
    );
  }

  if (entry.fax?.length) {
    parts.push(`Fax: ${entry.fax.map(speakDigitsClearly).join(', ')}.`);
  }

  if (entry.emails?.length) {
    const readableEmails = entry.emails.map((e) =>
      e.replace('@', ' arroba ').replaceAll('.', ' punto ')
    );
    parts.push(`Correo electrónico: ${readableEmails.join(', o ')}.`);
  }

  if (entry.notas) {
    parts.push(`Nota: ${entry.notas}.`);
  }

  return parts.join(' ');
}

export function buildShareText(entry) {
  const lines = [
    `*${entry.nombre}*`,
    `_${entry.direccion} — Intendencia Departamental de Rivera_`,
    '',
  ];
  if (entry.internos?.length) lines.push(`Interno(s): ${entry.internos.join(' - ')}`);
  if (entry.telefonos?.length)
    lines.push(`Teléfono(s): ${entry.telefonos.map(formatPhoneDisplay).join(' - ')}`);
  if (entry.whatsapp?.length)
    lines.push(`WhatsApp: ${entry.whatsapp.map(formatPhoneDisplay).join(' - ')}`);
  if (entry.fax?.length) lines.push(`Fax: ${entry.fax.join(' - ')}`);
  if (entry.emails?.length) lines.push(`Correo: ${entry.emails.join(' / ')}`);
  if (entry.notas) lines.push(`Nota: ${entry.notas}`);
  return lines.join('\n');
}

export function entryMatchesQuery(entry, rawQuery) {
  const query = normalizeText(rawQuery);
  if (!query) return true;

  const digitsQuery = query.replace(/[^\d]/g, '');
  const haystack = normalizeText(
    [
      entry.nombre,
      entry.direccion,
      entry.notas,
      entry.keywords,
      ...(entry.internos || []),
      ...(entry.telefonos || []),
      ...(entry.whatsapp || []),
      ...(entry.fax || []),
      ...(entry.emails || []),
    ].join(' ')
  );

  // Coincidencia por tokens (todas las palabras deben estar presentes)
  const tokens = query.split(/\s+/).filter(Boolean);
  const allTokensMatch = tokens.every((tok) => haystack.includes(tok));
  if (allTokensMatch) return true;

  // Coincidencia por número sin espacios
  if (digitsQuery.length >= 2) {
    const allNumbers = [
      ...(entry.internos || []),
      ...(entry.telefonos || []),
      ...(entry.whatsapp || []),
      ...(entry.fax || []),
    ]
      .map(cleanDigits)
      .join(' ');
    if (allNumbers.includes(digitsQuery)) return true;
  }

  return false;
}

export function exportToCSV(entries) {
  const headers = [
    'ID',
    'Área / Oficina',
    'Dirección General',
    'Internos',
    'Teléfonos',
    'WhatsApp',
    'Fax',
    'Correos',
    'Notas',
    'Verificado',
    'Actualizado',
  ];

  const escape = (val) => {
    let s = String(val ?? '');
    if (/^[=+\-@\t\r]/.test(s)) {
      s = `'${s}`;
    }
    return `"${s.replace(/"/g, '""')}"`;
  };

  const rows = entries.map((e) =>
    [
      e.id,
      e.nombre,
      e.direccion,
      (e.internos || []).join(' / '),
      (e.telefonos || []).join(' / '),
      (e.whatsapp || []).join(' / '),
      (e.fax || []).join(' / '),
      (e.emails || []).join(' / '),
      e.notas || '',
      e.verificado ? 'Sí' : 'No',
      e.actualizado || '',
    ]
      .map(escape)
      .join(',')
  );

  // BOM UTF-8 para que Excel abra acentos y eñes correctamente
  const csvContent = '\uFEFF' + [headers.map(escape).join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `guia-telefonica-idr-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportToJSON(entries) {
  const blob = new Blob([JSON.stringify(entries, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `guia-telefonica-idr-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
